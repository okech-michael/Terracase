from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.models.base import Base, RoleName
from app.models.models import BackgroundJob, Notification, Role, User
from app import worker


@pytest.mark.asyncio
async def test_worker_retries_failed_jobs_then_marks_them_failed(monkeypatch):
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
    )
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(worker, "SessionFactory", session_factory)
    monkeypatch.setattr(worker, "RETRY_BASE_DELAY_SECONDS", 60)

    async with session_factory() as db:
        job = BackgroundJob(
            task_type="unsupported_test_task",
            entity_type="test",
            entity_id="test-entity",
            idempotency_key="test-worker-retry",
        )
        db.add(job)
        await db.commit()
        job_id = job.id

    try:
        for expected_attempt in range(1, worker.MAX_JOB_ATTEMPTS):
            assert await worker.process_next_job()
            async with session_factory() as db:
                job = await db.get(BackgroundJob, job_id)
                assert job.status == "queued"
                assert job.attempts == expected_attempt
                assert job.error_message
                assert job.next_attempt_at is not None
                retry_at = job.next_attempt_at
                if retry_at.tzinfo is None:
                    retry_at = retry_at.replace(tzinfo=timezone.utc)
                assert retry_at > datetime.now(timezone.utc)

            assert not await worker.process_next_job()
            async with session_factory() as db:
                job = await db.get(BackgroundJob, job_id)
                job.next_attempt_at = datetime.now(timezone.utc) - timedelta(seconds=1)
                await db.commit()

        assert await worker.process_next_job()
        async with session_factory() as db:
            job = await db.get(BackgroundJob, job_id)
            assert job.status == "failed"
            assert job.attempts == worker.MAX_JOB_ATTEMPTS
            assert "Unsupported background task type" in job.error_message

        assert not await worker.process_next_job()
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_worker_delivers_email_notification_and_updates_delivery_state(monkeypatch):
    engine = create_async_engine(
        "sqlite+aiosqlite:///:memory:",
        poolclass=StaticPool,
    )
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    monkeypatch.setattr(worker, "SessionFactory", session_factory)
    sent = []

    class FakeEmailProvider:
        async def send(self, recipient, subject, body):
            sent.append((recipient, subject, body))
            return True

    monkeypatch.setattr(worker, "get_email_provider", lambda _settings: FakeEmailProvider())
    async with session_factory() as db:
        role = Role(name=RoleName.COMPLAINANT, description="Complainant")
        user = User(
            email="recipient@example.test",
            full_name="Synthetic Recipient",
            password_hash="unused",
            role=role,
        )
        db.add(user)
        await db.flush()
        notification = Notification(
            user_id=user.id,
            title="Synthetic email",
            body="Synthetic notification content",
            channel="email",
            delivery_status="pending",
        )
        job = BackgroundJob(
            task_type="email_notification",
            entity_type="notification",
            entity_id="pending",
            idempotency_key="test-email-delivery",
        )
        db.add_all([role, user, notification, job])
        await db.flush()
        job.entity_id = str(notification.id)
        notification_id = notification.id
        job_id = job.id
        await db.commit()

    try:
        assert await worker.process_next_job()
        async with session_factory() as db:
            notification = await db.get(Notification, notification_id)
            job = await db.get(BackgroundJob, job_id)
            assert notification.delivery_status == "delivered"
            assert notification.delivery_attempts == 1
            assert notification.last_error is None
            assert job.status == "completed"
        assert sent == [
            (
                "recipient@example.test",
                "Synthetic email",
                "Synthetic notification content",
            )
        ]
    finally:
        await engine.dispose()

from __future__ import annotations

import asyncio
import logging
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import UUID

import pyttsx3
from sqlalchemy import or_, select

from app.core.config import get_settings
from app.core.database import SessionFactory, engine
from app.models.models import (
    AudioBriefing,
    BackgroundJob,
    CaseBriefing,
    Document,
    DocumentProcessingJob,
    Notification,
    User,
)
from app.services.email import EmailDeliveryError, get_email_provider
from app.services.documents import extract_document_text
from app.services.storage import LocalDocumentStorage

logger = logging.getLogger("terracase.worker")
settings = get_settings()
storage = LocalDocumentStorage()
MAX_JOB_ATTEMPTS = 3
RETRY_BASE_DELAY_SECONDS = 1


async def process_next_job() -> bool:
    async with SessionFactory() as db:
        async with db.begin():
            job = await db.scalar(
                select(BackgroundJob)
                .where(BackgroundJob.status == "queued")
                .where(
                    or_(
                        BackgroundJob.next_attempt_at.is_(None),
                        BackgroundJob.next_attempt_at <= datetime.now(timezone.utc),
                    )
                )
                .order_by(BackgroundJob.created_at, BackgroundJob.id)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            if not job:
                return False
            job.status = "processing"
            job.attempts += 1
            job_id = job.id
            task_type = job.task_type
            entity_id = job.entity_id
            attempt = job.attempts
            job.next_attempt_at = None

    try:
        if task_type == "document_extract":
            await process_document(UUID(entity_id))
        elif task_type == "tts_briefing":
            await process_audio_briefing(UUID(entity_id))
        elif task_type == "email_notification":
            await process_email_notification(UUID(entity_id))
        else:
            raise ValueError(f"Unsupported background task type: {task_type}")
    except Exception as exc:
        logger.exception("Background job %s (%s) failed", job_id, task_type)
        retry = attempt < MAX_JOB_ATTEMPTS
        retry_at = (
            datetime.now(timezone.utc)
            + timedelta(seconds=min(RETRY_BASE_DELAY_SECONDS * (2 ** (attempt - 1)), 30))
            if retry
            else None
        )
        async with SessionFactory() as db:
            async with db.begin():
                job = await db.get(BackgroundJob, job_id)
                if job:
                    job.status = "queued" if retry else "failed"
                    job.error_message = str(exc)[:500]
                    job.next_attempt_at = retry_at
                if task_type == "document_extract":
                    document_uuid = _parse_uuid(entity_id)
                    processing_job = await db.scalar(
                        select(DocumentProcessingJob).where(
                            DocumentProcessingJob.idempotency_key == f"document:{entity_id}:extract"
                        )
                    )
                    document = (
                        await db.get(Document, document_uuid)
                        if document_uuid
                        else None
                    )
                    if processing_job:
                        processing_job.status = "queued" if retry else "failed"
                        processing_job.error_message = str(exc)[:500]
                    if document:
                        document.processing_status = "queued" if retry else "failed"
                        document.extraction_status = "queued" if retry else "failed"
                elif task_type == "tts_briefing":
                    briefing_uuid = _parse_uuid(entity_id)
                    audio = (
                        await db.scalar(
                            select(AudioBriefing).where(
                                AudioBriefing.briefing_id == briefing_uuid
                            )
                        )
                        if briefing_uuid
                        else None
                    )
                    if audio:
                        audio.status = "queued" if retry else "failed"
                        audio.error_message = str(exc)[:500]
                elif task_type == "email_notification":
                    notification_uuid = _parse_uuid(entity_id)
                    notification = (
                        await db.get(Notification, notification_uuid)
                        if notification_uuid
                        else None
                    )
                    if notification:
                        notification.delivery_status = "pending" if retry else "failed"
                        notification.last_error = str(exc)[:500]
        return True

    async with SessionFactory() as db:
        async with db.begin():
            job = await db.get(BackgroundJob, job_id)
            if job:
                job.status = "completed"
                job.error_message = None
    return True


async def process_document(document_id: UUID) -> None:
    async with SessionFactory() as db:
        async with db.begin():
            document = await db.get(Document, document_id)
            if not document:
                raise ValueError(f"Document {document_id} no longer exists")
            document.processing_status = "processing"
            document.extraction_status = "processing"
            processing_job = await db.scalar(
                select(DocumentProcessingJob).where(
                    DocumentProcessingJob.idempotency_key == f"document:{document_id}:extract"
                )
            )
            if processing_job:
                processing_job.status = "processing"
            storage_key = document.storage_key
            content_type = document.content_type

    extracted_text = await asyncio.to_thread(
        extract_document_text, storage, storage_key, content_type
    )
    async with SessionFactory() as db:
        async with db.begin():
            document = await db.get(Document, document_id)
            if not document:
                raise ValueError(f"Document {document_id} no longer exists")
            document.extracted_text = extracted_text
            document.extracted_at = datetime.now(timezone.utc)
            document.extraction_status = "completed"
            document.processing_status = "completed"
            processing_job = await db.scalar(
                select(DocumentProcessingJob).where(
                    DocumentProcessingJob.idempotency_key == f"document:{document_id}:extract"
                )
            )
            if processing_job:
                processing_job.status = "completed"
                processing_job.error_message = None


async def process_audio_briefing(briefing_id: UUID) -> None:
    if os.name != "nt":
        raise RuntimeError("The local SAPI text-to-speech provider is available only on Windows.")

    async with SessionFactory() as db:
        briefing = await db.get(CaseBriefing, briefing_id)
        audio = await db.scalar(
            select(AudioBriefing).where(AudioBriefing.briefing_id == briefing_id)
        )
        if not briefing or not audio:
            raise ValueError(f"Audio briefing {briefing_id} no longer exists")
        if briefing.status != "approved":
            raise ValueError("Only approved case briefings can be converted to audio.")
        briefing_content = briefing.content
        audio_id = audio.id

    output_path = Path(settings.document_storage_root) / "audio" / f"{audio_id}.wav"
    output_path.parent.mkdir(parents=True, exist_ok=True)
    await asyncio.to_thread(_synthesize_audio, briefing_content, output_path)
    storage_key = output_path.relative_to(Path(settings.document_storage_root)).as_posix()

    async with SessionFactory() as db:
        async with db.begin():
            audio = await db.get(AudioBriefing, audio_id)
            if not audio:
                raise ValueError(f"Audio record {audio_id} no longer exists")
            audio.storage_key = storage_key
            audio.status = "completed"
            audio.error_message = None


async def process_email_notification(notification_id: UUID) -> None:
    async with SessionFactory() as db:
        async with db.begin():
            notification = await db.get(Notification, notification_id)
            if not notification:
                raise ValueError("Email notification no longer exists.")
            if notification.channel != "email":
                raise ValueError("Only email notifications can be delivered.")
            recipient = await db.get(User, notification.user_id)
            if not recipient or not recipient.email:
                raise ValueError("Email notification recipient is unavailable.")
            notification.delivery_status = "processing"
            notification.delivery_attempts += 1
            notification.last_error = None
            address = recipient.email
            subject = notification.title
            body = notification.body

    delivered = await get_email_provider(settings).send(address, subject, body)
    if not delivered:
        raise EmailDeliveryError("The configured provider did not confirm delivery.")

    async with SessionFactory() as db:
        async with db.begin():
            notification = await db.get(Notification, notification_id)
            if not notification:
                raise ValueError("Email notification no longer exists.")
            notification.delivery_status = "delivered"
            notification.last_error = None


def _synthesize_audio(text: str, output_path: Path) -> None:
    engine_instance = pyttsx3.init(driverName="sapi5")
    try:
        engine_instance.save_to_file(text, str(output_path))
        engine_instance.runAndWait()
    finally:
        engine_instance.stop()
    if not output_path.is_file() or output_path.stat().st_size <= 44:
        raise RuntimeError("Windows speech synthesis did not produce an audio file.")


def _parse_uuid(value: str) -> UUID | None:
    try:
        return UUID(value)
    except ValueError:
        return None


async def run_worker() -> None:
    logger.info("TerraCase background worker started")
    try:
        while True:
            if not await process_next_job():
                await asyncio.sleep(2)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(run_worker())

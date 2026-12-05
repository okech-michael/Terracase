from datetime import datetime, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user, record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.models.base import RoleName
from app.models.models import BackgroundJob, Notification, User
from app.services.email import EmailProviderConfigurationError, get_email_provider

router = APIRouter(prefix="/notifications", tags=["Notifications"])
Db = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
settings = get_settings()


@router.get("")
async def list_notifications(db: Db, user: CurrentUser, unread_only: bool = False):
    statement = select(Notification).where(Notification.user_id == user.id).order_by(Notification.created_at.desc()).limit(100)
    if unread_only:
        statement = statement.where(Notification.read_at.is_(None))
    notifications = await db.scalars(statement)
    return [
        {
            "id": str(item.id),
            "title": item.title,
            "body": item.body,
            "channel": item.channel,
            "read_at": item.read_at.isoformat() if item.read_at else None,
            "delivery_status": item.delivery_status,
            "delivery_attempts": item.delivery_attempts,
            "created_at": item.created_at.isoformat(),
        }
        for item in notifications
    ]


@router.patch("/{notification_id}/read")
async def mark_read(notification_id: UUID, db: Db, user: CurrentUser):
    notification = await db.scalar(select(Notification).where(
        Notification.id == notification_id,
        Notification.user_id == user.id,
    ))
    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    if notification.read_at is None:
        notification.read_at = datetime.now(timezone.utc)
        await db.commit()
    return {"id": str(notification.id), "read_at": notification.read_at.isoformat()}


@router.post("/{notification_id}/retry", status_code=status.HTTP_202_ACCEPTED)
async def retry_delivery(
    notification_id: UUID, request: Request, db: Db, user: CurrentUser
):
    if user.role.name != RoleName.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator permissions required")
    notification = await db.get(Notification, notification_id)
    if not notification:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Notification not found")
    if notification.channel != "email":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only email notifications can be retried")
    if notification.delivery_status == "delivered":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Notification was already delivered")
    try:
        get_email_provider(settings)
    except EmailProviderConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    idempotency_key = f"notification:{notification.id}:email"
    job = await db.scalar(
        select(BackgroundJob)
        .where(BackgroundJob.idempotency_key == idempotency_key)
        .with_for_update()
    )
    if job and job.status in {"queued", "processing"}:
        return {
            "id": str(notification.id),
            "delivery_status": notification.delivery_status,
            "replayed": True,
        }
    if job:
        job.status = "queued"
        job.attempts = 0
        job.error_message = None
        job.next_attempt_at = None
    else:
        db.add(
            BackgroundJob(
                task_type="email_notification",
                entity_type="notification",
                entity_id=str(notification.id),
                idempotency_key=idempotency_key,
            )
        )
    notification.delivery_status = "pending"
    notification.last_error = None
    await record_audit(db, "notification_delivery_retried", user.id, request, str(notification.id))
    await db.commit()
    return {"id": str(notification.id), "delivery_status": notification.delivery_status}

import json
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user, record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.models.base import RoleName
from app.models.models import AuditLog, BackgroundJob, ComplaintCategory, User

router = APIRouter(prefix="/admin", tags=["Administration"])
Db = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]
settings = get_settings()


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    description: str | None = Field(default=None, max_length=2000)


def require_admin(user: User) -> None:
    if user.role.name != RoleName.ADMIN:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator permissions required")


@router.get("/runtime")
async def runtime_configuration(user: CurrentUser):
    require_admin(user)
    ai_provider_configured = (
        settings.ai_provider == "openai" and bool(settings.ai_api_key)
    ) or (
        settings.ai_provider == "gemini" and bool(settings.gemini_api_key)
    )
    return {
        "environment": settings.app_env,
        "providers": {
            "ai": settings.ai_provider if ai_provider_configured else "unconfigured",
            "ocr": settings.ocr_provider,
            "tts": settings.tts_provider,
            "email": settings.email_provider,
            "storage": settings.storage_provider,
            "payments": settings.payment_provider,
        },
        "ai_external_processing_approved": settings.ai_external_processing_approved,
        "workers": "PostgreSQL worker; run python -m app.worker separately",
    }


@router.get("/audit-logs")
async def list_audit_logs(
    db: Db, user: CurrentUser, resource_type: str | None = None,
    resource_id: str | None = None, limit: int = 100,
):
    require_admin(user)
    limit = min(max(limit, 1), 500)
    statement = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit)
    if resource_type:
        statement = statement.where(AuditLog.resource_type == resource_type)
    if resource_id:
        statement = statement.where(AuditLog.resource_id == resource_id)
    entries = await db.scalars(statement)
    return [
        {
            "id": str(item.id),
            "actor_id": str(item.actor_id) if item.actor_id else None,
            "action": item.action,
            "resource_type": item.resource_type,
            "resource_id": item.resource_id,
            "request_id": item.request_id,
            "ip_address": item.ip_address,
            "metadata": json.loads(item.metadata_json) if item.metadata_json else None,
            "previous_values": json.loads(item.previous_values) if item.previous_values else None,
            "new_values": json.loads(item.new_values) if item.new_values else None,
            "created_at": item.created_at.isoformat(),
        }
        for item in entries
    ]


@router.get("/jobs")
async def list_jobs(db: Db, user: CurrentUser, status_filter: str | None = None, limit: int = 100):
    require_admin(user)
    limit = min(max(limit, 1), 500)
    statement = select(BackgroundJob).order_by(BackgroundJob.created_at.desc()).limit(limit)
    if status_filter:
        statement = statement.where(BackgroundJob.status == status_filter)
    jobs = await db.scalars(statement)
    return [
        {
            "id": str(item.id), "task_type": item.task_type, "entity_type": item.entity_type,
            "entity_id": item.entity_id, "status": item.status, "attempts": item.attempts,
            "error_message": item.error_message,
            "next_attempt_at": item.next_attempt_at.isoformat() if item.next_attempt_at else None,
            "created_at": item.created_at.isoformat(),
        }
        for item in jobs
    ]


@router.get("/complaint-categories")
async def list_categories(db: Db, user: CurrentUser, active_only: bool = True):
    require_admin(user)
    statement = select(ComplaintCategory).order_by(ComplaintCategory.name)
    if active_only:
        statement = statement.where(ComplaintCategory.active.is_(True))
    categories = await db.scalars(statement)
    return [
        {"id": str(item.id), "name": item.name, "description": item.description, "active": item.active}
        for item in categories
    ]


@router.post("/complaint-categories", status_code=status.HTTP_201_CREATED)
async def create_category(payload: CategoryCreate, request: Request, db: Db, user: CurrentUser):
    require_admin(user)
    name = payload.name.strip()
    existing = await db.scalar(select(ComplaintCategory.id).where(ComplaintCategory.name.ilike(name)))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Complaint category already exists")
    category = ComplaintCategory(name=name, description=payload.description)
    db.add(category)
    await db.flush()
    await record_audit(db, "complaint_category_created", user.id, request, str(category.id))
    await db.commit()
    return {"id": str(category.id), "name": category.name, "active": category.active}


@router.patch("/complaint-categories/{category_id}")
async def update_category(
    category_id: UUID, payload: CategoryCreate, request: Request, db: Db, user: CurrentUser
):
    require_admin(user)
    category = await db.get(ComplaintCategory, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint category not found")
    name = payload.name.strip()
    duplicate = await db.scalar(select(ComplaintCategory.id).where(
        ComplaintCategory.name.ilike(name),
        ComplaintCategory.id != category.id,
    ))
    if duplicate:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Complaint category already exists")
    category.name = name
    category.description = payload.description
    await record_audit(db, "complaint_category_updated", user.id, request, str(category.id))
    await db.commit()
    return {"id": str(category.id), "name": category.name, "description": category.description, "active": category.active}


@router.delete("/complaint-categories/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def deactivate_category(
    category_id: UUID, request: Request, db: Db, user: CurrentUser
):
    require_admin(user)
    category = await db.get(ComplaintCategory, category_id)
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint category not found")
    category.active = False
    await record_audit(db, "complaint_category_deactivated", user.id, request, str(category.id))
    await db.commit()

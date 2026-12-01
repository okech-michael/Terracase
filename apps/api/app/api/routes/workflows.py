from datetime import datetime, timezone
from pathlib import Path
from typing import Annotated
from urllib.parse import quote
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user, record_audit
from app.core.database import get_db
from app.models.base import RoleName
from app.models.models import Case, CaseAssignment, CaseStatus, User, WorkflowRecord
from app.schemas.workflows import CaseAssignmentCreate, WorkflowCreate, WorkflowResponse, WorkflowReview
from app.services.lawly import LawlyConfigurationError, LawlyProviderError, ask_lawly
from app.services.storage import LocalDocumentStorage

router = APIRouter(prefix="/workflows", tags=["Professional workflows"])
storage = LocalDocumentStorage()
ALLOWED_TYPES = {
    "application/pdf",
    "image/jpeg",
    "image/png",
    "text/plain",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
MAX_UPLOAD_SIZE = 10 * 1024 * 1024
ALLOWED_ROLES: dict[str, set[RoleName]] = {
    "hearing_brief": {RoleName.INVESTIGATOR},
    "evidence_import": {RoleName.INVESTIGATOR},
    "mediation": {RoleName.ADR_OFFICER},
    "advocate_response": {RoleName.ADVOCATE},
    "assisted_intake": {RoleName.HUDUMA_STAFF},
    "public_awareness": {RoleName.HUDUMA_STAFF, RoleName.COMPLAINANT},
    "advocate_integrity": {RoleName.COMPLAINANT, RoleName.REGISTRY_OFFICER, RoleName.ADMIN},
    "good_standing": {RoleName.ADVOCATE},
    "tribunal_follow_up": {RoleName.INVESTIGATOR, RoleName.ADMIN},
}
CASE_BOUND_TYPES = {
    "hearing_brief",
    "evidence_import",
    "mediation",
    "advocate_response",
    "tribunal_follow_up",
}


async def _assigned_case(db: AsyncSession, user: User, reference: str) -> Case:
    case = await db.scalar(select(Case).where(Case.reference == reference.strip()))
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
    if user.role.name not in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER}:
        assignment = await db.scalar(
            select(CaseAssignment).where(
                CaseAssignment.case_id == case.id,
                CaseAssignment.user_id == user.id,
                CaseAssignment.role_at_assignment == user.role.name,
                CaseAssignment.active.is_(True),
            )
        )
        if not assignment:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You are not assigned to this case")
    return case


def _response(record: WorkflowRecord) -> WorkflowResponse:
    return WorkflowResponse(
        id=str(record.id),
        workflow_type=record.workflow_type,
        case_reference=record.case_reference,
        title=record.title,
        details=record.details,
        ai_draft=record.ai_draft,
        scheduled_at=record.scheduled_at,
        attachment_name=record.attachment_name,
        status=record.status,
        review_note=record.review_note,
        created_at=record.created_at,
        reviewed_at=record.reviewed_at,
    )


def _require_type_access(workflow_type: str, user: User) -> None:
    if user.role.name not in ALLOWED_ROLES[workflow_type]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="This workflow is not available for your role")


def _can_view(record: WorkflowRecord, user: User) -> bool:
    return record.created_by_id == user.id or user.role.name in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER}


@router.get("", response_model=list[WorkflowResponse])
async def list_workflows(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    statement = select(WorkflowRecord).order_by(WorkflowRecord.created_at.desc())
    if user.role.name not in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER}:
        statement = statement.where(WorkflowRecord.created_by_id == user.id)
    records = (await db.execute(statement)).scalars().all()
    return [_response(record) for record in records]


@router.get("/cases")
async def list_assigned_cases(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    if user.role.name not in {RoleName.INVESTIGATOR, RoleName.ADR_OFFICER, RoleName.ADVOCATE, RoleName.ADMIN}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Assigned cases are not available for your role")
    statement = select(Case)
    if user.role.name != RoleName.ADMIN:
        statement = statement.join(
            CaseAssignment, CaseAssignment.case_id == Case.id
        ).where(
            CaseAssignment.user_id == user.id,
            CaseAssignment.role_at_assignment == user.role.name,
            CaseAssignment.active.is_(True),
        )
    result = await db.execute(statement.order_by(Case.created_at.desc()))
    return [{"id": str(case.id), "reference": case.reference, "status": case.status.value} for case in result.scalars().all()]


@router.post("", response_model=WorkflowResponse, status_code=status.HTTP_201_CREATED)
async def create_workflow(
    payload: WorkflowCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_type_access(payload.workflow_type, user)
    case = None
    if payload.workflow_type in CASE_BOUND_TYPES:
        if not payload.case_reference:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="A case reference is required")
        case = await _assigned_case(db, user, payload.case_reference)
    ai_draft = payload.ai_draft.strip() if payload.ai_draft and payload.ai_draft.strip() else None
    ai_generated = False
    if payload.generate_ai and ai_draft is None:
        prompt = (
            f"Prepare a human-reviewable {payload.workflow_type.replace('_', ' ')} draft for the "
            f"Advocates Complaints Commission. Do not invent facts, make findings, decide liability, "
            f"or send/approve anything. Identify gaps and mark uncertainty. "
            f"Case reference: {payload.case_reference or 'not supplied'}. "
            f"Title: {payload.title}. User-provided notes: {payload.details}. "
            f"Proposed date, if any: {payload.scheduled_at.isoformat() if payload.scheduled_at else 'not set'}."
        )
        try:
            generation, _citations = await ask_lawly(
                user.role.name,
                prompt,
                mode="workflow_draft",
            )
        except LawlyConfigurationError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
        except LawlyProviderError as exc:
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=str(exc),
            ) from exc
        ai_draft = generation.draft or generation.answer
        ai_generated = True

    record = WorkflowRecord(
        created_by_id=user.id,
        workflow_type=payload.workflow_type,
        case_id=case.id if case else None,
        case_reference=case.reference if case else None,
        title=payload.title.strip(),
        details=payload.details.strip(),
        ai_draft=ai_draft,
        scheduled_at=payload.scheduled_at,
        status="pending_review",
    )
    db.add(record)
    await db.flush()
    await record_audit(db, "workflow_record_created", user.id, request, str(record.id))
    if ai_generated:
        await record_audit(db, "lawly_workflow_draft_generated", user.id, request, str(record.id))
    elif ai_draft:
        await record_audit(db, "lawly_workflow_draft_saved", user.id, request, str(record.id))
    await db.commit()
    await db.refresh(record)
    return _response(record)


@router.post("/evidence", response_model=WorkflowResponse, status_code=status.HTTP_201_CREATED)
async def import_evidence(
    request: Request,
    case_reference: Annotated[str, Form(min_length=3, max_length=50)],
    title: Annotated[str, Form(min_length=5, max_length=255)],
    details: Annotated[str, Form(min_length=10, max_length=8000)],
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _require_type_access("evidence_import", user)
    case = await _assigned_case(db, user, case_reference)
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Unsupported document type")
    content = await file.read(MAX_UPLOAD_SIZE + 1)
    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="File exceeds 10 MB")
    if not content:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Evidence file is empty")
    safe_filename = Path(file.filename or "evidence").name.replace("\r", "").replace("\n", "")
    _path, storage_key = storage.save(str(user.id), safe_filename, content)
    record = WorkflowRecord(
        created_by_id=user.id,
        workflow_type="evidence_import",
        case_id=case.id,
        case_reference=case.reference,
        title=title.strip(),
        details=details.strip(),
        attachment_key=storage_key,
        attachment_name=safe_filename,
        attachment_content_type=file.content_type or "application/octet-stream",
        attachment_size=len(content),
        status="pending_review",
    )
    db.add(record)
    await db.flush()
    await record_audit(db, "workflow_evidence_imported", user.id, request, str(record.id))
    await db.commit()
    await db.refresh(record)
    return _response(record)


@router.get("/{workflow_id}/evidence")
async def download_evidence(
    workflow_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    record = await db.get(WorkflowRecord, workflow_id)
    if not record or record.workflow_type != "evidence_import" or not record.attachment_key:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence record not found")
    if not _can_view(record, user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Evidence access denied")
    try:
        content = storage.read(record.attachment_key)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence file unavailable") from exc
    return Response(
        content,
        media_type=record.attachment_content_type,
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quote(record.attachment_name or 'evidence')}"},
    )


@router.post("/{workflow_id}/review", response_model=WorkflowResponse)
async def review_workflow(
    workflow_id: UUID,
    payload: WorkflowReview,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    record = await db.get(WorkflowRecord, workflow_id)
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow record not found")
    if not _can_view(record, user):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Workflow review access denied")
    if record.status != "pending_review":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This workflow record has already been reviewed")
    if payload.decision == "approve" and record.workflow_type == "mediation":
        if not record.scheduled_at:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Set a session date before approving mediation")
        record.status = "scheduled"
    else:
        record.status = "approved" if payload.decision == "approve" else "changes_requested"
    record.review_note = payload.note.strip() if payload.note else None
    record.reviewed_by_id = user.id
    record.reviewed_at = datetime.now(timezone.utc)
    await record_audit(db, f"workflow_{payload.decision}d", user.id, request, str(record.id))
    await db.commit()
    await db.refresh(record)
    return _response(record)

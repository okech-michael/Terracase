from datetime import datetime, timezone
import json
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.routes.auth import get_current_user, record_audit
from app.core.config import get_settings
from app.core.database import get_db
from app.models.base import RoleName
from app.models.models import (
    AuditLog,
    Case,
    CaseActivity,
    CaseAssignment,
    CaseStatus,
    Complaint,
    ComplaintStatus,
    ComplaintAssessment,
    ComplaintAiTriage,
    ComplaintInformationRequest,
    ComplaintStatusHistory,
    Notification,
    Role,
    User,
)
from app.schemas.complaints import CaseResponse, InformationRequestCreate, ReviewRequest
from app.schemas.workflows import CaseAssignmentCreate
from app.services.reference_service import generate_case_reference
from app.services.ai import get_assessment_provider
from app.schemas.lawly import LawlyTriageResponse
from app.services.lawly import (
    LawlyConfigurationError,
    LawlyProviderError,
    PROMPT_VERSION,
    ask_lawly,
    get_lawly_provider_config,
)

router = APIRouter(prefix="/registry", tags=["Registry"])
settings = get_settings()


def require_registry(user: User) -> User:
    if user.role.name not in {RoleName.REGISTRY_OFFICER, RoleName.ADMIN}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Registry permissions required")
    return user


def _triage_response(record: ComplaintAiTriage) -> LawlyTriageResponse:
    stored_result = json.loads(record.result_json or "{}")
    return LawlyTriageResponse(
        id=str(record.id),
        status=record.status,
        provider=record.provider,
        result=stored_result["triage"],
        citations=stored_result.get("citations", []),
        created_at=record.created_at.isoformat(),
        reviewed_at=record.reviewed_at.isoformat() if record.reviewed_at else None,
    )


@router.get("/complaints")
async def list_complaints(
    search: str | None = None,
    status_filter: str | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    statement = select(Complaint).options(
        selectinload(Complaint.case),
        selectinload(Complaint.assessments),
    ).order_by(Complaint.created_at.desc())
    if search:
        term = f"%{search.strip()}%"
        statement = statement.where(Complaint.reference.ilike(term) | Complaint.title.ilike(term) | Complaint.advocate_name.ilike(term))
    if status_filter:
        statement = statement.where(Complaint.status == status_filter)
    result = await db.execute(statement)
    complaints = result.scalars().all()
    return [
        {
            "id": str(item.id),
            "reference": item.reference,
            "title": item.title,
            "category": item.category,
            "advocate_name": item.advocate_name,
            "status": item.status.value,
            "completeness_status": item.completeness_status,
            "created_at": item.created_at.isoformat(),
            "case_reference": item.case.reference if item.case else None,
        }
        for item in complaints
    ]


async def get_complaint_for_registry(complaint_id: str, db: AsyncSession) -> Complaint:
    try:
        complaint_uuid = UUID(str(complaint_id))
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found") from exc
    result = await db.execute(
        select(Complaint).options(
            selectinload(Complaint.complainant),
            selectinload(Complaint.case),
            selectinload(Complaint.documents),
            selectinload(Complaint.assessments),
            selectinload(Complaint.information_requests),
            selectinload(Complaint.responses),
            selectinload(Complaint.status_history),
        ).where(Complaint.id == complaint_uuid)
    )
    complaint = result.scalar_one_or_none()
    if not complaint:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found")
    return complaint


@router.get("/cases")
async def list_cases(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    result = await db.execute(
        select(Case)
        .options(
            selectinload(Case.complaint),
            selectinload(Case.assignments).selectinload(CaseAssignment.user).selectinload(User.role),
        )
        .order_by(Case.created_at.desc())
    )
    return [
        {
            "id": str(case.id),
            "reference": case.reference,
            "title": case.complaint.title,
            "status": case.status.value,
            "assignments": [
                {
                    "user_id": str(assignment.user.id),
                    "name": assignment.user.full_name,
                    "role": assignment.role_at_assignment.value,
                    "active": assignment.active,
                }
                for assignment in case.assignments
            ],
        }
        for case in result.scalars().all()
    ]


@router.get("/assignable-users")
async def list_assignable_users(
    role: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    try:
        target_role = RoleName(role)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid assignment role") from exc
    if target_role not in {RoleName.INVESTIGATOR, RoleName.ADR_OFFICER, RoleName.ADVOCATE}:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="This role cannot be assigned to cases")
    result = await db.execute(
        select(User)
        .join(Role, User.role_id == Role.id)
        .where(Role.name == target_role, User.is_active.is_(True))
        .order_by(User.full_name)
    )
    return [{"id": str(item.id), "name": item.full_name, "role": target_role.value} for item in result.scalars().all()]


@router.post("/cases/{case_id}/assignments")
async def assign_case(
    case_id: UUID,
    payload: CaseAssignmentCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
    assignee = await db.scalar(
        select(User).options(selectinload(User.role)).where(User.id == payload.user_id)
    )
    if not assignee or assignee.role.name.value != payload.role:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Selected user does not have the requested role")
    assignment = await db.scalar(
        select(CaseAssignment).where(
            CaseAssignment.case_id == case.id,
            CaseAssignment.user_id == assignee.id,
        )
    )
    if assignment:
        if assignment.role_at_assignment.value != payload.role:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Existing case assignment has a different role")
        assignment.active = True
    else:
        assignment = CaseAssignment(
            case_id=case.id,
            user_id=assignee.id,
            role_at_assignment=assignee.role.name,
            active=True,
        )
        db.add(assignment)
    if payload.role == RoleName.INVESTIGATOR.value and case.status == CaseStatus.OPEN:
        case.status = CaseStatus.ASSIGNED
    await record_audit(db, "case_assigned", user.id, request, str(case.id))
    await db.commit()
    return {"case_id": str(case.id), "user_id": str(assignee.id), "role": payload.role, "active": True}


@router.post("/complaints/{complaint_id}/assess")
async def assess_registry_complaint(
    complaint_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    provider = get_assessment_provider()
    assessment_data = await provider.assess({
        "title": complaint.title,
        "description": complaint.description,
        "category": complaint.category,
        "advocate_name": complaint.advocate_name,
        "incident_date": complaint.incident_date.isoformat() if complaint.incident_date else None,
        "amount_involved": complaint.amount_involved,
        "document_count": len(complaint.documents),
    })
    assessment = ComplaintAssessment(
        complaint_id=complaint.id,
        status=assessment_data.status,
        completeness_score=assessment_data.completeness_score,
        missing_information=json.dumps(assessment_data.missing_information),
        missing_documents=json.dumps(assessment_data.missing_documents),
        unclear_statements=json.dumps(assessment_data.unclear_statements),
        clarification_questions=json.dumps(assessment_data.clarification_questions),
        extracted_key_information=json.dumps(assessment_data.extracted_key_information),
        explanation=assessment_data.explanation,
        jurisdiction_concern=assessment_data.jurisdiction_concern,
        confidence=assessment_data.confidence,
        provider=provider.name,
    )
    db.add(assessment)
    complaint.completeness_status = assessment_data.status
    await record_audit(db, "complaint_assessment_requested", user.id, request, str(complaint.id))
    await db.commit()
    return {
        "id": str(assessment.id),
        "status": assessment.status,
        "completeness_score": assessment.completeness_score,
        "missing_information": assessment_data.missing_information,
        "missing_documents": assessment_data.missing_documents,
        "unclear_statements": assessment_data.unclear_statements,
        "clarification_questions": assessment_data.clarification_questions,
        "explanation": assessment.explanation,
        "confidence": assessment.confidence,
        "provider": assessment.provider,
    }


@router.get("/complaints/{complaint_id}")
async def registry_complaint_detail(
    complaint_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    latest_triage = await db.scalar(
        select(ComplaintAiTriage)
        .where(ComplaintAiTriage.complaint_id == complaint.id)
        .order_by(ComplaintAiTriage.created_at.desc())
        .limit(1)
    )
    latest_assessment = max(complaint.assessments, key=lambda item: item.created_at, default=None)
    assessment = None
    if latest_assessment:
        assessment = {
            "id": str(latest_assessment.id),
            "status": latest_assessment.status,
            "completeness_score": latest_assessment.completeness_score,
            "missing_information": json.loads(latest_assessment.missing_information),
            "missing_documents": json.loads(latest_assessment.missing_documents),
            "unclear_statements": json.loads(latest_assessment.unclear_statements),
            "clarification_questions": json.loads(latest_assessment.clarification_questions),
            "extracted_key_information": json.loads(latest_assessment.extracted_key_information),
            "explanation": latest_assessment.explanation,
            "jurisdiction_concern": latest_assessment.jurisdiction_concern,
            "confidence": latest_assessment.confidence,
            "provider": latest_assessment.provider,
            "created_at": latest_assessment.created_at.isoformat(),
        }
    return {
        "complaint": {
            "id": str(complaint.id),
            "reference": complaint.reference,
            "title": complaint.title,
            "description": complaint.description,
            "category": complaint.category,
            "status": complaint.status.value,
            "created_at": complaint.created_at.isoformat(),
            "complainant": {"name": complaint.complainant.full_name, "email": complaint.complainant.email},
            "advocate": {
                "name": complaint.advocate_name,
                "law_firm": complaint.advocate_law_firm,
                "reference": complaint.advocate_reference,
                "contact": complaint.advocate_contact,
            },
            "incident_date": complaint.incident_date.isoformat() if complaint.incident_date else None,
            "amount_involved": complaint.amount_involved,
            "claimed_amount": str(complaint.claimed_amount) if complaint.claimed_amount is not None else None,
            "claimed_currency": complaint.claimed_currency,
            "matter_reference": complaint.matter_reference,
            "other_parties": complaint.other_parties,
        },
        "documents": [
            {
                "id": str(document.id),
                "file_name": document.file_name,
                "category": document.category,
                "file_size": document.file_size,
                "processing_status": document.processing_status,
                "extraction_status": document.extraction_status,
                "malware_scan_status": document.malware_scan_status,
                "uploaded_at": document.created_at.isoformat(),
            }
            for document in complaint.documents
        ],
        "assessment": assessment,
        "lawly_triage": _triage_response(latest_triage) if latest_triage else None,
        "information_requests": [
            {
                "id": str(item.id),
                "message": item.message,
                "required_items": json.loads(item.required_items),
                "resolved_at": item.resolved_at.isoformat() if item.resolved_at else None,
                "created_at": item.created_at.isoformat(),
            }
            for item in complaint.information_requests
        ],
        "timeline": [
            {
                "to_status": item.to_status,
                "note": item.note,
                "created_at": item.created_at.isoformat(),
            }
            for item in sorted(complaint.status_history, key=lambda value: value.created_at)
        ],
    }


@router.post(
    "/complaints/{complaint_id}/lawly-triage",
    response_model=LawlyTriageResponse,
)
async def triage_registry_complaint(
    complaint_id: UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> LawlyTriageResponse:
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    intake = json.dumps(
        {
            "title": complaint.title,
            "category": complaint.category,
            "description": complaint.description,
        },
        ensure_ascii=False,
    )
    if len(intake) > 10000:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="This complaint is too long to send for Lawly triage.",
        )
    try:
        generation, citations = await ask_lawly(
            user.role.name,
            f"Review this de-identified complaint intake and prepare a triage checklist: {intake}",
            mode="complaint_triage",
        )
    except LawlyConfigurationError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except LawlyProviderError as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=str(exc),
        ) from exc
    if generation.triage is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Lawly did not return the required triage checklist.",
        )

    lawly_provider, lawly_model = get_lawly_provider_config(settings)
    record = ComplaintAiTriage(
        complaint_id=complaint.id,
        provider=lawly_provider,
        status="pending_review",
        result_json=json.dumps(
            {
                "prompt_version": PROMPT_VERSION,
                "model": lawly_model,
                "triage": generation.triage.model_dump(mode="json"),
                "citations": citations,
            },
            ensure_ascii=False,
        ),
    )
    db.add(record)
    await db.flush()
    await record_audit(db, "complaint_ai_triage_requested", user.id, request, str(complaint.id))
    await db.commit()
    await db.refresh(record)
    return _triage_response(record)


@router.post(
    "/complaints/{complaint_id}/lawly-triage/{triage_id}/review",
    response_model=LawlyTriageResponse,
)
async def review_lawly_triage(
    complaint_id: UUID,
    triage_id: UUID,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> LawlyTriageResponse:
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    record = await db.scalar(
        select(ComplaintAiTriage).where(
            ComplaintAiTriage.id == triage_id,
            ComplaintAiTriage.complaint_id == complaint.id,
        )
    )
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Lawly triage record not found")
    if record.status == "reviewed":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Lawly triage has already been reviewed")
    record.status = "reviewed"
    record.reviewed_by_id = user.id
    record.reviewed_at = datetime.now(timezone.utc)
    await record_audit(db, "complaint_ai_triage_reviewed", user.id, request, str(complaint.id))
    await db.commit()
    await db.refresh(record)
    return _triage_response(record)


@router.post("/complaints/{complaint_id}/request-information")
async def request_information(
    complaint_id: str,
    payload: InformationRequestCreate,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    old_status = complaint.status.value
    information_request = ComplaintInformationRequest(
        complaint_id=complaint.id,
        requested_by_id=user.id,
        message=payload.message.strip(),
        required_items=json.dumps(payload.required_items),
    )
    db.add(information_request)
    complaint.status = ComplaintStatus.AWAITING_INFORMATION
    complaint.completeness_status = "requires_clarification"
    db.add(ComplaintStatusHistory(
        complaint_id=complaint.id,
        actor_id=user.id,
        from_status=old_status,
        to_status="awaiting_information",
        note="Registry officer requested additional information",
    ))
    db.add(Notification(
        user_id=complaint.complainant_id,
        title="Additional information requested",
        body=f"TerraCase requires additional information for complaint {complaint.reference}.",
        channel="in_app",
    ))
    await record_audit(db, "complaint_information_requested", user.id, request, str(complaint.id))
    await db.commit()
    return {"id": str(information_request.id), "status": "awaiting_information"}


@router.post("/complaints/{complaint_id}/review")
async def review_complaint(
    complaint_id: str,
    payload: ReviewRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    allowed = {"registry_review", "out_of_scope", "assessment"}
    if payload.status not in allowed:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid registry status")
    old_status = complaint.status.value
    try:
        complaint.status = ComplaintStatus(payload.status)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid registry status") from exc
    complaint.completeness_status = "registry_reviewed" if payload.status == "registry_review" else payload.status
    db.add(ComplaintStatusHistory(
        complaint_id=complaint.id,
        actor_id=user.id,
        from_status=old_status,
        to_status=payload.status,
        note=payload.note,
    ))
    if payload.status == "out_of_scope":
        complaint.completeness_status = "potentially_out_of_scope"
    await record_audit(db, "complaint_registry_review", user.id, request, str(complaint.id))
    await db.commit()
    return {"status": payload.status}


@router.post("/complaints/{complaint_id}/register-case", response_model=CaseResponse)
async def register_case(
    complaint_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_registry(user)
    complaint = await get_complaint_for_registry(complaint_id, db)
    existing = await db.scalar(select(Case).where(Case.complaint_id == complaint.id))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A case is already registered for this complaint")
    try:
        async with db.begin_nested():
            case = Case(
                reference=generate_case_reference(),
                complaint_id=complaint.id,
                status="open",
                category=complaint.category,
                registered_by_id=user.id,
                registered_at=datetime.now(timezone.utc),
            )
            db.add(case)
            await db.flush()
            complaint.status = ComplaintStatus.CASE_REGISTERED
            complaint.completeness_status = "complete"
            db.add(ComplaintStatusHistory(
                complaint_id=complaint.id,
                actor_id=user.id,
                from_status="registry_review",
                to_status="case_registered",
                note="Formal case registered by registry officer",
            ))
            db.add(CaseActivity(
                case_id=case.id,
                actor_id=user.id,
                activity_type="case_registered",
                description=f"Case registered for complaint {complaint.reference}",
            ))
            db.add(Notification(
                user_id=complaint.complainant_id,
                title="Case registered",
                body=f"Your complaint {complaint.reference} has been registered as case {case.reference}.",
                channel="in_app",
            ))
            await record_audit(db, "case_registered", user.id, request, str(case.id))
        await db.commit()
    except Exception:
        await db.rollback()
        raise
    return CaseResponse(
        id=str(case.id),
        reference=case.reference,
        complaint_id=str(case.complaint_id),
        status=case.status.value if hasattr(case.status, "value") else str(case.status),
        registered_at=case.registered_at,
        created_at=case.created_at,
    )

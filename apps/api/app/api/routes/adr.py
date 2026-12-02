from datetime import datetime, timezone
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.routes.auth import get_current_user, record_audit
from app.core.database import get_db
from app.models.base import RoleName
from app.models.models import (
    ADRReferral,
    ADRSession,
    Case,
    CaseActivity,
    CaseStatus,
    CaseStatusHistory,
    Complaint,
    FinancialObligation,
    Notification,
    SettlementAgreement,
    User,
)
from app.services.case_access import require_case_access

router = APIRouter(prefix="/adr", tags=["Alternative dispute resolution"])
Db = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


class ReferralRequest(BaseModel):
    reason: str = Field(min_length=10, max_length=5000)
    officer_id: UUID | None = None


class SessionRequest(BaseModel):
    scheduled_at: datetime
    location: str | None = Field(default=None, max_length=255)

    @field_validator("scheduled_at")
    @classmethod
    def require_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("scheduled_at must include a timezone")
        return value.astimezone(timezone.utc)


class AgreementRequest(BaseModel):
    amount: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    currency: str = Field(default="KES", min_length=3, max_length=3)
    terms: str = Field(min_length=10, max_length=20000)


class OutcomeRequest(BaseModel):
    outcome: Literal["settled", "unresolved", "withdrawn"]


async def get_referral(db: AsyncSession, referral_id: UUID) -> ADRReferral:
    referral = await db.scalar(
        select(ADRReferral).where(ADRReferral.id == referral_id).with_for_update()
    )
    if not referral:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="ADR referral not found")
    return referral


@router.post("/cases/{case_id}/referrals", status_code=status.HTTP_201_CREATED)
async def refer_case(
    case_id: UUID, payload: ReferralRequest, request: Request, db: Db, user: CurrentUser
):
    if user.role.name not in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER, RoleName.INVESTIGATOR}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Case referral permissions required")
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
    await require_case_access(db, case, user, write=True)
    if case.status not in {CaseStatus.INVESTIGATION, CaseStatus.ADR}:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Only active investigations can be referred to ADR")
    existing = await db.scalar(select(ADRReferral).where(ADRReferral.case_id == case.id))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Case already has an ADR referral")
    officer_id = payload.officer_id
    if officer_id:
        officer = await db.scalar(
            select(User).options(selectinload(User.role)).where(
                User.id == officer_id,
                User.is_active.is_(True),
            )
        )
        if not officer:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="ADR officer is unavailable")
        if officer.role.name not in {RoleName.ADR_OFFICER, RoleName.ADMIN}:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Assigned user must be an ADR officer")
    old_status = case.status
    case.status = CaseStatus.ADR
    referral = ADRReferral(
        case_id=case.id,
        referred_by_id=user.id,
        assigned_officer_id=officer_id,
        eligibility_reason=payload.reason.strip(),
        status="referred",
    )
    db.add(referral)
    db.add(CaseStatusHistory(
        case_id=case.id,
        actor_id=user.id,
        from_status=old_status.value,
        to_status=CaseStatus.ADR.value,
        reason=payload.reason.strip(),
    ))
    db.add(CaseActivity(case_id=case.id, actor_id=user.id, activity_type="adr_referred", description="Case referred to ADR"))
    if officer_id:
        db.add(Notification(
            user_id=officer_id,
            title="ADR referral assigned",
            body=f"Case {case.reference} has been referred to ADR.",
            channel="in_app",
        ))
    await record_audit(db, "case_referred_to_adr", user.id, request, str(case.id))
    await db.commit()
    await db.refresh(referral)
    return {"id": str(referral.id), "case_id": str(case.id), "status": referral.status}


@router.get("/referrals")
async def list_referrals(db: Db, user: CurrentUser):
    if user.role.name not in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER, RoleName.ADR_OFFICER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="ADR permissions required")
    statement = select(ADRReferral).order_by(ADRReferral.created_at.desc())
    if user.role.name == RoleName.ADR_OFFICER:
        statement = statement.where(ADRReferral.assigned_officer_id == user.id)
    referrals = await db.scalars(statement)
    return [
        {"id": str(item.id), "case_id": str(item.case_id), "status": item.status, "outcome": item.outcome,
         "eligibility_reason": item.eligibility_reason, "created_at": item.created_at.isoformat()}
        for item in referrals
    ]


@router.post("/referrals/{referral_id}/sessions", status_code=status.HTTP_201_CREATED)
async def schedule_session(
    referral_id: UUID, payload: SessionRequest, request: Request, db: Db, user: CurrentUser
):
    referral = await get_referral(db, referral_id)
    if user.role.name not in {RoleName.ADMIN, RoleName.ADR_OFFICER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="ADR officer permissions required")
    if user.role.name == RoleName.ADR_OFFICER and referral.assigned_officer_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Referral is not assigned to you")
    if payload.scheduled_at <= datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Session must be scheduled in the future")
    session = ADRSession(referral_id=referral.id, scheduled_at=payload.scheduled_at, location=payload.location)
    referral.status = "in_progress"
    db.add(session)
    await record_audit(db, "adr_session_scheduled", user.id, request, str(referral.id))
    await db.commit()
    return {"id": str(session.id), "referral_id": str(referral.id), "scheduled_at": session.scheduled_at.isoformat()}


@router.post("/referrals/{referral_id}/agreements", status_code=status.HTTP_201_CREATED)
async def propose_agreement(
    referral_id: UUID, payload: AgreementRequest, request: Request, db: Db, user: CurrentUser
):
    referral = await get_referral(db, referral_id)
    if user.role.name not in {RoleName.ADMIN, RoleName.ADR_OFFICER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="ADR officer permissions required")
    if user.role.name == RoleName.ADR_OFFICER and referral.assigned_officer_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Referral is not assigned to you")
    if referral.status == "completed":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A completed ADR referral cannot accept new settlement agreements")
    if not payload.currency.isalpha() or payload.currency != payload.currency.upper():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Currency must be an uppercase ISO code")
    agreement = SettlementAgreement(
        referral_id=referral.id,
        created_by_id=user.id,
        amount=payload.amount,
        currency=payload.currency,
        terms=payload.terms.strip(),
    )
    db.add(agreement)
    await record_audit(db, "settlement_agreement_proposed", user.id, request, str(referral.id))
    await db.commit()
    await db.refresh(agreement)
    return {"id": str(agreement.id), "status": agreement.status, "amount": str(agreement.amount), "currency": agreement.currency}


@router.post("/agreements/{agreement_id}/consent")
async def record_agreement_consent(
    agreement_id: UUID, request: Request, db: Db, user: CurrentUser
):
    agreement = await db.scalar(
        select(SettlementAgreement).where(SettlementAgreement.id == agreement_id).with_for_update()
    )
    if not agreement:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Settlement agreement not found")
    referral = await db.scalar(
        select(ADRReferral).where(ADRReferral.id == agreement.referral_id).with_for_update()
    )
    if referral.status == "completed" and agreement.status != "accepted":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="A completed ADR referral cannot accept this agreement")
    case = await db.scalar(select(Case).where(Case.id == referral.case_id).with_for_update())
    complaint = await db.get(Complaint, case.complaint_id)
    if user.id == complaint.complainant_id:
        agreement.complainant_accepted = True
    else:
        from app.models.models import AdvocateCaseAccess

        advocate_access = await db.scalar(select(AdvocateCaseAccess.id).where(
            AdvocateCaseAccess.case_id == case.id,
            AdvocateCaseAccess.user_id == user.id,
            AdvocateCaseAccess.active.is_(True),
        ))
        if user.role.name != RoleName.ADVOCATE or not advocate_access:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only an involved party may consent")
        agreement.advocate_accepted = True
    if agreement.complainant_accepted and agreement.advocate_accepted and agreement.status != "accepted":
        agreement.status = "accepted"
        referral.status = "completed"
        referral.outcome = "settled"
        referral.completed_at = datetime.now(timezone.utc)
        db.add(FinancialObligation(
            case_id=case.id,
            agreement_id=agreement.id,
            obligation_type="settlement",
            amount=agreement.amount,
            currency=agreement.currency,
            description=f"Settlement agreement for {case.reference}",
        ))
        old_status = case.status
        case.status = CaseStatus.RESOLVED
        db.add(CaseStatusHistory(
            case_id=case.id,
            actor_id=user.id,
            from_status=old_status.value,
            to_status=case.status.value,
            reason="Settlement accepted by both parties",
        ))
        db.add(CaseActivity(
            case_id=case.id,
            actor_id=user.id,
            activity_type="adr_settlement_accepted",
            description="Settlement agreement accepted by both parties",
        ))
    await record_audit(db, "settlement_consent_recorded", user.id, request, str(agreement.id))
    await db.commit()
    return {
        "id": str(agreement.id),
        "complainant_accepted": agreement.complainant_accepted,
        "advocate_accepted": agreement.advocate_accepted,
        "status": agreement.status,
    }


@router.post("/referrals/{referral_id}/outcome")
async def record_outcome(
    referral_id: UUID, payload: OutcomeRequest, request: Request, db: Db, user: CurrentUser
):
    referral = await get_referral(db, referral_id)
    if user.role.name not in {RoleName.ADMIN, RoleName.ADR_OFFICER}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="ADR officer permissions required")
    if user.role.name == RoleName.ADR_OFFICER and referral.assigned_officer_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Referral is not assigned to you")
    outcome = payload.outcome
    if referral.status == "completed":
        if referral.outcome == outcome:
            return {"id": str(referral.id), "status": referral.status, "outcome": referral.outcome, "replayed": True}
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="ADR referral already has a different outcome")
    if outcome == "settled":
        accepted = await db.scalar(select(SettlementAgreement.id).where(
            SettlementAgreement.referral_id == referral.id,
            SettlementAgreement.status == "accepted",
        ))
        if not accepted:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Settlement requires consent from both parties")
    referral.status = "completed"
    referral.outcome = outcome
    referral.completed_at = datetime.now(timezone.utc)
    case = await db.scalar(
        select(Case).where(Case.id == referral.case_id).with_for_update()
    )
    old_status = case.status
    case.status = CaseStatus.RESOLVED if outcome == "settled" else CaseStatus.INVESTIGATION
    if case.status != old_status:
        db.add(CaseStatusHistory(
            case_id=case.id,
            actor_id=user.id,
            from_status=old_status.value,
            to_status=case.status.value,
            reason=f"ADR referral outcome: {outcome}",
        ))
        db.add(CaseActivity(
            case_id=case.id,
            actor_id=user.id,
            activity_type="adr_outcome_recorded",
            description=f"ADR outcome recorded: {outcome}",
        ))
    await record_audit(db, "adr_outcome_recorded", user.id, request, str(referral.id))
    await db.commit()
    return {"id": str(referral.id), "status": referral.status, "outcome": referral.outcome}

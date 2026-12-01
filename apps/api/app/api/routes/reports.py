from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.routes.auth import get_current_user
from app.core.database import get_db
from app.models.base import RoleName
from app.models.models import (
    Case,
    CaseStatus,
    Complaint,
    FinancialTransaction,
    User,
)

router = APIRouter(prefix="/reports", tags=["Analytics and reporting"])
Db = Annotated[AsyncSession, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.get("/overview")
async def overview(db: Db, user: CurrentUser):
    if user.role.name not in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER, RoleName.HUDUMA_STAFF}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Reporting permissions required")
    complaint_counts = await db.execute(
        select(Complaint.status, func.count(Complaint.id)).group_by(Complaint.status)
    )
    case_counts = await db.execute(select(Case.status, func.count(Case.id)).group_by(Case.status))
    recent = await db.scalar(select(func.count(Complaint.id)).where(
        Complaint.created_at >= datetime.now(timezone.utc) - timedelta(days=30)
    ))
    overdue = await db.scalar(select(func.count(Case.id)).where(
        Case.deadline < datetime.now(timezone.utc),
        Case.status.not_in((CaseStatus.RESOLVED, CaseStatus.CLOSED)),
    ))
    money = await db.execute(
        select(FinancialTransaction.currency, FinancialTransaction.status, func.sum(FinancialTransaction.amount))
        .group_by(FinancialTransaction.currency, FinancialTransaction.status)
    )
    return {
        "complaints_by_status": {status.value: count for status, count in complaint_counts},
        "cases_by_status": {status.value: count for status, count in case_counts},
        "complaints_last_30_days": recent or 0,
        "overdue_cases": overdue or 0,
        "transactions_by_currency_and_status": [
            {"currency": currency, "status": state, "amount": str(amount or 0)}
            for currency, state, amount in money
        ],
        "generated_at": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/complaints")
async def complaint_report(db: Db, user: CurrentUser, from_date: datetime | None = None, to_date: datetime | None = None):
    if user.role.name not in {RoleName.ADMIN, RoleName.REGISTRY_OFFICER, RoleName.HUDUMA_STAFF}:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Reporting permissions required")
    if from_date and to_date and from_date > to_date:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="from_date must be before to_date")
    statement = select(Complaint.category, Complaint.status, func.count(Complaint.id)).group_by(
        Complaint.category, Complaint.status
    )
    if from_date:
        statement = statement.where(Complaint.created_at >= from_date)
    if to_date:
        statement = statement.where(Complaint.created_at <= to_date)
    rows = await db.execute(statement)
    return [
        {"category": category, "status": state.value, "count": count}
        for category, state, count in rows
    ]

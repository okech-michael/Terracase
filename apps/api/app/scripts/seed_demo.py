import asyncio
import secrets
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from sqlalchemy import select

from app.core.database import SessionFactory
from app.core.security import hash_password
from app.models.base import RoleName
from app.models.models import (
    ADRReferral,
    ADRSession,
    AdvocateCaseAccess,
    AdvocateResponseRecord,
    Case,
    CaseActivity,
    CaseAssignment,
    CaseAssignmentHistory,
    CaseStatus,
    CaseStatusHistory,
    Complaint,
    ComplaintCategory,
    ComplaintInformationRequest,
    ComplaintStatus,
    ComplaintStatusHistory,
    Document,
    FinancialObligation,
    FinancialTransaction,
    ReconciliationRecord,
    Role,
    SettlementAgreement,
    User,
)
from app.services.storage import LocalDocumentStorage

ACCOUNT_FILE = Path(".demo-accounts.txt")
ACCOUNTS = {
    "demo.admin@example.com": ("TerraCase Demo Admin", RoleName.ADMIN),
    "demo.complainant@example.com": ("Amina Demo Complainant", RoleName.COMPLAINANT),
    "demo.registry@example.com": ("Daniel Demo Registry", RoleName.REGISTRY_OFFICER),
    "demo.investigator@example.com": ("Grace Demo Investigator", RoleName.INVESTIGATOR),
    "demo.advocate@example.com": ("Peter Demo Advocate", RoleName.ADVOCATE),
    "demo.adr@example.com": ("Nia Demo ADR Officer", RoleName.ADR_OFFICER),
    "demo.huduma@example.com": ("Sam Demo Huduma Staff", RoleName.HUDUMA_STAFF),
    "demo.finance@example.com": ("Maya Demo Finance Officer", RoleName.FINANCE_OFFICER),
}


def load_or_create_demo_password() -> str:
    password = None
    if ACCOUNT_FILE.exists():
        for line in ACCOUNT_FILE.read_text(encoding="utf-8").splitlines():
            if line.startswith("Password="):
                password = line.partition("=")[2]
                break
        if not password:
            raise RuntimeError("The local demo account file has no Password entry")
    else:
        password = f"{secrets.token_urlsafe(24)}Aa1!"
    contents = [
        "TerraCase local demo accounts",
        "Use these credentials only on the local development instance.",
        f"Password={password}",
        *(f"{email} ({role.value})" for email, (_, role) in ACCOUNTS.items()),
        "",
    ]
    ACCOUNT_FILE.write_text("\n".join(contents), encoding="utf-8")
    return password


async def get_or_create_user(
    db,
    email: str,
    full_name: str,
    role_name: RoleName,
    password_hash: str,
) -> User:
    role = await db.scalar(select(Role).where(Role.name == role_name))
    if role is None:
        role = Role(name=role_name, description=f"{role_name.value.replace('_', ' ').title()} role")
        db.add(role)
        await db.flush()

    user = await db.scalar(select(User).where(User.email == email))
    if user is None:
        legacy_email = email.replace("@example.com", "@terracase.local")
        if legacy_email != email:
            user = await db.scalar(select(User).where(User.email == legacy_email))
            if user is not None:
                user.email = email
    if user is None:
        user = User(
            email=email,
            full_name=full_name,
            password_hash=password_hash,
            role_id=role.id,
            is_active=True,
        )
        db.add(user)
        await db.flush()
    else:
        if user.role_id != role.id:
            raise RuntimeError(f"Existing demo email has an unexpected role: {email}")
        user.full_name = full_name
        user.password_hash = password_hash
        user.is_active = True
    return user


async def ensure_category(db, name: str, description: str) -> None:
    category = await db.scalar(
        select(ComplaintCategory).where(ComplaintCategory.name == name)
    )
    if category is None:
        db.add(ComplaintCategory(name=name, description=description, active=True))


async def ensure_complaint(
    db,
    *,
    reference: str,
    title: str,
    description: str,
    category: str,
    status: ComplaintStatus,
    complainant: User,
    advocate: User,
    claimed_amount: Decimal | None = None,
) -> Complaint:
    complaint = await db.scalar(
        select(Complaint).where(Complaint.reference == reference)
    )
    if complaint is not None:
        return complaint

    complaint = Complaint(
        reference=reference,
        title=title,
        description=description,
        category=category,
        status=status,
        complainant_id=complainant.id,
        advocate_name=advocate.full_name,
        advocate_law_firm="TerraCase Demonstration Chambers",
        advocate_reference=f"DEMO-{reference}",
        advocate_contact=advocate.email,
        complainant_phone="+254700000000",
        complainant_address="Demonstration address, Nairobi",
        preferred_communication="email",
        incident_date=datetime.now(timezone.utc) - timedelta(days=35),
        claimed_amount=claimed_amount,
        claimed_currency="KES",
        declaration_accepted=True,
        privacy_accepted=True,
        completeness_status="pending",
    )
    db.add(complaint)
    await db.flush()
    db.add(ComplaintStatusHistory(
        complaint_id=complaint.id,
        actor_id=complainant.id,
        from_status=None,
        to_status=status.value,
        note="Demonstration complaint submitted",
    ))
    return complaint


async def ensure_case(
    db,
    complaint: Complaint,
    registry: User,
    status: CaseStatus,
    reference: str,
) -> Case:
    case = await db.scalar(select(Case).where(Case.complaint_id == complaint.id))
    if case is not None:
        return case
    now = datetime.now(timezone.utc)
    case = Case(
        reference=reference,
        complaint_id=complaint.id,
        status=status,
        category=complaint.category,
        priority="normal",
        registered_by_id=registry.id,
        registered_at=now,
    )
    db.add(case)
    await db.flush()
    db.add(CaseStatusHistory(
        case_id=case.id,
        actor_id=registry.id,
        from_status=None,
        to_status=status.value,
        reason="Demonstration case registered",
    ))
    db.add(CaseActivity(
        case_id=case.id,
        actor_id=registry.id,
        activity_type="case_registered",
        description=f"Case {case.reference} registered from a demonstration complaint",
    ))
    complaint.status = ComplaintStatus.CASE_REGISTERED
    complaint.completeness_status = "complete"
    return case


async def seed() -> None:
    password = load_or_create_demo_password()
    encoded_password = hash_password(password)
    async with SessionFactory() as db:
        users = {}
        for email, (full_name, role_name) in ACCOUNTS.items():
            users[role_name] = await get_or_create_user(
                db, email, full_name, role_name, encoded_password
            )

        admin = users[RoleName.ADMIN]
        complainant = users[RoleName.COMPLAINANT]
        registry = users[RoleName.REGISTRY_OFFICER]
        investigator = users[RoleName.INVESTIGATOR]
        advocate = users[RoleName.ADVOCATE]
        adr_officer = users[RoleName.ADR_OFFICER]

        await ensure_category(db, "employment", "Employment-related advocate conduct")
        await ensure_category(db, "fees", "Legal fees and billing disputes")
        await ensure_category(db, "professional_conduct", "Professional conduct concerns")

        submitted = await ensure_complaint(
            db,
            reference="ACC-DEMO-1001",
            title="Delayed return of original property documents",
            description=(
                "After completing the conveyancing matter, I requested return of my "
                "original title documents. I have followed up several times but have "
                "not received the documents or a written update. I am asking the "
                "Commission to review the communication and return process."
            ),
            category="professional_conduct",
            status=ComplaintStatus.SUBMITTED,
            complainant=complainant,
            advocate=advocate,
        )

        awaiting = await ensure_complaint(
            db,
            reference="ACC-DEMO-1002",
            title="Unclear itemisation on a legal fee statement",
            description=(
                "The final statement includes several disbursement entries that I "
                "cannot match to receipts. I asked the firm for an itemised account "
                "and have not received a complete response. I can provide the "
                "engagement letter and payment records."
            ),
            category="fees",
            status=ComplaintStatus.AWAITING_INFORMATION,
            complainant=complainant,
            advocate=advocate,
        )
        awaiting_request = await db.scalar(
            select(ComplaintInformationRequest).where(
                ComplaintInformationRequest.complaint_id == awaiting.id
            )
        )
        if awaiting_request is None:
            db.add(ComplaintInformationRequest(
                complaint_id=awaiting.id,
                requested_by_id=registry.id,
                message="Please provide the final fee statement and the dates you requested an itemised account.",
                required_items='["Final fee statement", "Dates of written follow-ups"]',
            ))

        in_progress = await ensure_complaint(
            db,
            reference="ACC-DEMO-1003",
            title="Communication delays during a civil matter",
            description=(
                "I experienced extended gaps between requests for updates and "
                "responses during a civil matter. I would like the Commission to "
                "review the communication record and the handling of the documents "
                "listed in my engagement letter."
            ),
            category="professional_conduct",
            status=ComplaintStatus.CASE_REGISTERED,
            complainant=complainant,
            advocate=advocate,
        )
        investigation_case = await ensure_case(
            db, in_progress, registry, CaseStatus.INVESTIGATION, "CASE-DEMO-2001"
        )
        assignment = await db.scalar(
            select(CaseAssignment).where(
                CaseAssignment.case_id == investigation_case.id,
                CaseAssignment.user_id == investigator.id,
            )
        )
        if assignment is None:
            db.add(CaseAssignment(
                case_id=investigation_case.id,
                user_id=investigator.id,
                role_at_assignment=RoleName.INVESTIGATOR,
                active=True,
            ))
            db.add(CaseAssignmentHistory(
                case_id=investigation_case.id,
                actor_id=registry.id,
                from_user_id=None,
                to_user_id=investigator.id,
                reason="Demonstration investigator assignment",
            ))
        advocate_access = await db.scalar(
            select(AdvocateCaseAccess).where(
                AdvocateCaseAccess.case_id == investigation_case.id,
                AdvocateCaseAccess.user_id == advocate.id,
            )
        )
        if advocate_access is None:
            db.add(AdvocateCaseAccess(
                case_id=investigation_case.id,
                user_id=advocate.id,
                granted_by_id=registry.id,
                active=True,
            ))
        response = await db.scalar(
            select(AdvocateResponseRecord).where(
                AdvocateResponseRecord.case_id == investigation_case.id
            )
        )
        if response is None:
            db.add(AdvocateResponseRecord(
                case_id=investigation_case.id,
                advocate_id=advocate.id,
                submitted_by_id=advocate.id,
                response_text=(
                    "The advocate acknowledges the request for information and "
                    "will provide the relevant correspondence record for the "
                    "Commission's review."
                ),
                status="submitted",
            ))

        adr_complaint = await ensure_complaint(
            db,
            reference="ACC-DEMO-1004",
            title="Disputed completion of an agreed legal service",
            description=(
                "The parties disagree about the final steps completed under a "
                "written engagement. Both have agreed to explore a facilitated "
                "resolution while preserving their positions."
            ),
            category="employment",
            status=ComplaintStatus.CASE_REGISTERED,
            complainant=complainant,
            advocate=advocate,
            claimed_amount=Decimal("85000.00"),
        )
        adr_case = await ensure_case(
            db, adr_complaint, registry, CaseStatus.ADR, "CASE-DEMO-2002"
        )
        referral = await db.scalar(
            select(ADRReferral).where(ADRReferral.case_id == adr_case.id)
        )
        if referral is None:
            referral = ADRReferral(
                case_id=adr_case.id,
                referred_by_id=registry.id,
                assigned_officer_id=adr_officer.id,
                eligibility_reason="Both parties requested facilitated discussion.",
                status="in_progress",
            )
            db.add(referral)
            await db.flush()
            db.add(ADRSession(
                referral_id=referral.id,
                scheduled_at=datetime.now(timezone.utc) + timedelta(days=3),
                location="Nairobi — local demonstration",
                status="scheduled",
            ))
            db.add(SettlementAgreement(
                referral_id=referral.id,
                created_by_id=adr_officer.id,
                amount=Decimal("85000.00"),
                currency="KES",
                terms=(
                    "The parties will review the itemised account and agree on "
                    "a written payment schedule after the next mediation session."
                ),
                status="proposed",
                complainant_accepted=False,
                advocate_accepted=False,
            ))

        settled_complaint = await ensure_complaint(
            db,
            reference="ACC-DEMO-1005",
            title="Completed settlement with staged payment",
            description=(
                "The parties reached a written settlement after facilitated "
                "discussion. The agreement provides for staged payment and "
                "requires the Commission to record the settlement outcome."
            ),
            category="fees",
            status=ComplaintStatus.CASE_REGISTERED,
            complainant=complainant,
            advocate=advocate,
            claimed_amount=Decimal("125000.00"),
        )
        settled_case = await ensure_case(
            db, settled_complaint, registry, CaseStatus.RESOLVED, "CASE-DEMO-2003"
        )
        settled_referral = await db.scalar(
            select(ADRReferral).where(ADRReferral.case_id == settled_case.id)
        )
        if settled_referral is None:
            settled_referral = ADRReferral(
                case_id=settled_case.id,
                referred_by_id=registry.id,
                assigned_officer_id=adr_officer.id,
                eligibility_reason="Demonstration settlement outcome for finance workflow.",
                status="completed",
                outcome="settled",
                completed_at=datetime.now(timezone.utc),
            )
            db.add(settled_referral)
            await db.flush()
            agreement = SettlementAgreement(
                referral_id=settled_referral.id,
                created_by_id=adr_officer.id,
                amount=Decimal("125000.00"),
                currency="KES",
                terms="Demonstration settlement: staged payment of the agreed amount.",
                status="accepted",
                complainant_accepted=True,
                advocate_accepted=True,
            )
            db.add(agreement)
            await db.flush()
            obligation = FinancialObligation(
                case_id=settled_case.id,
                agreement_id=agreement.id,
                obligation_type="settlement",
                amount=agreement.amount,
                currency=agreement.currency,
                description=f"Settlement agreement for {settled_case.reference}",
            )
            db.add(obligation)
            await db.flush()
            transaction = FinancialTransaction(
                case_id=settled_case.id,
                obligation_id=obligation.id,
                recorded_by_id=admin.id,
                transaction_reference="DEMO-TX-1001",
                amount=Decimal("25000.00"),
                currency="KES",
                transaction_type="payment",
                channel="bank",
                transaction_at=datetime.now(timezone.utc) - timedelta(days=1),
                status="reconciled",
                idempotency_key="demo-seed:transaction:1001",
                notes="Demonstration transaction record; no payment was processed.",
            )
            db.add(transaction)
            await db.flush()
            db.add(ReconciliationRecord(
                transaction_id=transaction.id,
                reconciled_by_id=admin.id,
                status="reconciled",
                external_reference="DEMO-EXT-1001",
                note="Demonstration reconciliation record; no bank was contacted.",
            ))

        document = await db.scalar(
            select(Document).where(
                Document.complaint_id == in_progress.id,
                Document.file_name == "demonstration-correspondence.txt",
            )
        )
        if document is None:
            storage = LocalDocumentStorage()
            content = (
                "TerraCase demonstration evidence\n"
                "Date: 2026-11-10\n"
                "Subject: Request for an update on the civil matter\n"
                "This fictional correspondence is provided for local workflow testing only.\n"
            ).encode("utf-8")
            _, storage_key = storage.save(
                str(in_progress.id), "demonstration-correspondence.txt", content
            )
            document = Document(
                complaint_id=in_progress.id,
                file_name="demonstration-correspondence.txt",
                storage_key=storage_key,
                content_type="text/plain",
                file_size=len(content),
                category="Correspondence",
                processing_status="completed",
                extraction_status="completed",
                malware_scan_status="not_scanned",
                extracted_text=content.decode("utf-8"),
                extracted_at=datetime.now(timezone.utc),
                uploaded_by_id=complainant.id,
            )
            db.add(document)

        await db.commit()
    print(f"Seeded {len(ACCOUNTS)} local demonstration accounts and workflow records.")
    print(f"Account credentials are stored in {ACCOUNT_FILE.resolve()}.")


if __name__ == "__main__":
    asyncio.run(seed())

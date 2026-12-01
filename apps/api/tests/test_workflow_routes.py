from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select

from app.api.routes.auth import get_current_user
from app.api.routes import ai as ai_routes
from app.api.routes import cases as case_routes
from app.api.routes import complaints as complaint_routes
from app.api.routes import registry as registry_routes
from app.api.routes import workflows as workflows_routes
from app.core.database import get_db
from app.main import app
from app.models.base import RoleName
from app.models.models import (
    AuditLog,
    Case,
    CaseAssignment,
    CaseAssignmentHistory,
    CaseStatus,
    Complaint,
    ComplaintCategory,
    ComplaintAiTriage,
    ComplaintStatus,
    Document,
    FinancialObligation,
    SettlementAgreement,
    Role,
    User,
)
from app.schemas.lawly import LawlyTriageResult
from app.services.lawly import LawlyGeneration
from app.services.storage import LocalDocumentStorage


@pytest_asyncio.fixture
async def api_client(db_session):
    current_user: dict[str, User | None] = {"value": None}

    async def override_db():
        yield db_session

    async def override_user():
        return current_user["value"]

    app.dependency_overrides[get_db] = override_db
    app.dependency_overrides[get_current_user] = override_user
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client, lambda user: current_user.__setitem__("value", user)
    app.dependency_overrides.clear()


async def make_user(db_session, role_name: RoleName) -> User:
    role = await db_session.scalar(select(Role).where(Role.name == role_name))
    if role is None:
        role = Role(name=role_name, description=role_name.value)
        db_session.add(role)
        await db_session.flush()
    user = User(
        email=f"{role_name.value}-{uuid4()}@example.test",
        full_name=f"Test {role_name.value}",
        password_hash="not-used",
        role=role,
    )
    db_session.add(user)
    await db_session.flush()
    return user


async def make_case(db_session):
    complainant = await make_user(db_session, RoleName.COMPLAINANT)
    complaint = Complaint(
        reference=f"ACC-{uuid4().hex[:12]}",
        title="Test complaint",
        description="A sufficiently detailed test complaint.",
        category="service",
        status=ComplaintStatus.SUBMITTED,
        complainant_id=complainant.id,
    )
    db_session.add(complaint)
    await db_session.flush()
    case = Case(
        reference=f"CASE-{uuid4().hex[:12]}",
        complaint_id=complaint.id,
        status=CaseStatus.OPEN,
        category=complaint.category,
    )
    db_session.add(case)
    await db_session.flush()
    return case


@pytest.mark.asyncio
async def test_case_assignment_is_exclusive_audited_and_access_scoped(db_session, api_client):
    client, set_user = api_client
    registry = await make_user(db_session, RoleName.REGISTRY_OFFICER)
    first_investigator = await make_user(db_session, RoleName.INVESTIGATOR)
    next_investigator = await make_user(db_session, RoleName.INVESTIGATOR)
    case = await make_case(db_session)
    await db_session.commit()

    set_user(registry)
    url = f"/api/v1/cases/{case.id}/assignments"
    first = await client.post(url, json={"user_id": str(first_investigator.id), "reason": "Initial assignment"})
    assert first.status_code == 201
    assert first.json()["assigned_to_id"] == str(first_investigator.id)

    repeated = await client.post(url, json={"user_id": str(first_investigator.id)})
    assert repeated.status_code == 201
    assert repeated.json()["replayed"] is True

    reassigned = await client.post(url, json={"user_id": str(next_investigator.id), "reason": "Workload change"})
    assert reassigned.status_code == 201

    assignments = list(await db_session.scalars(select(CaseAssignment).where(CaseAssignment.case_id == case.id)))
    assert {item.user_id: item.active for item in assignments} == {
        first_investigator.id: False,
        next_investigator.id: True,
    }
    history = list(await db_session.scalars(
        select(CaseAssignmentHistory).where(CaseAssignmentHistory.case_id == case.id)
    ))
    assert len(history) == 2
    assert history[1].from_user_id == first_investigator.id
    assert history[1].to_user_id == next_investigator.id

    set_user(first_investigator)
    denied = await client.get(f"/api/v1/cases/{case.id}")
    assert denied.status_code == 403

    set_user(next_investigator)
    detail = await client.get(f"/api/v1/cases/{case.id}")
    assert detail.status_code == 200
    assert detail.json()["status"] == "assigned"

    changed = await client.post(
        f"/api/v1/cases/{case.id}/status",
        json={"status": "investigation", "reason": "Investigation started"},
    )
    assert changed.status_code == 200
    bad_transition = await client.post(
        f"/api/v1/cases/{case.id}/status",
        json={"status": "open", "reason": "Invalid backwards transition"},
    )
    assert bad_transition.status_code == 409


@pytest.mark.asyncio
async def test_financial_transaction_is_idempotent_and_obligation_capped(db_session, api_client):
    client, set_user = api_client
    registry = await make_user(db_session, RoleName.REGISTRY_OFFICER)
    case = await make_case(db_session)
    obligation = FinancialObligation(
        case_id=case.id,
        obligation_type="settlement",
        amount=Decimal("100.00"),
        currency="KES",
        description="Test settlement",
    )
    db_session.add(obligation)
    await db_session.commit()
    set_user(registry)

    payload = {
        "case_id": str(case.id),
        "obligation_id": str(obligation.id),
        "transaction_reference": f"TX-{uuid4().hex}",
        "amount": "40.00",
        "currency": "KES",
        "transaction_type": "payment",
        "channel": "bank",
        "transaction_at": "2026-12-01T10:00:00+03:00",
        "idempotency_key": f"request-{uuid4()}",
    }
    first = await client.post("/api/v1/finance/transactions", json=payload)
    assert first.status_code == 201
    replay = await client.post("/api/v1/finance/transactions", json=payload)
    assert replay.status_code == 201
    assert replay.json()["id"] == first.json()["id"]
    assert replay.json()["replayed"] is True

    conflicting = {**payload, "amount": "41.00"}
    rejected_replay = await client.post("/api/v1/finance/transactions", json=conflicting)
    assert rejected_replay.status_code == 409

    overspend = {
        **payload,
        "transaction_reference": f"TX-{uuid4().hex}",
        "amount": "61.00",
        "idempotency_key": f"request-{uuid4()}",
    }
    rejected_overspend = await client.post("/api/v1/finance/transactions", json=overspend)
    assert rejected_overspend.status_code == 409

    no_timezone = {**payload, "transaction_at": datetime.now().replace(tzinfo=None).isoformat()}
    invalid_date = await client.post("/api/v1/finance/transactions", json=no_timezone)
    assert invalid_date.status_code == 422


@pytest.mark.asyncio
async def test_adr_settlement_requires_both_parties_and_creates_obligation(db_session, api_client):
    client, set_user = api_client
    registry = await make_user(db_session, RoleName.REGISTRY_OFFICER)
    investigator = await make_user(db_session, RoleName.INVESTIGATOR)
    adr_officer = await make_user(db_session, RoleName.ADR_OFFICER)
    complainant = await make_user(db_session, RoleName.COMPLAINANT)
    advocate = await make_user(db_session, RoleName.ADVOCATE)
    case = await make_case(db_session)
    complaint = await db_session.get(Complaint, case.complaint_id)
    complaint.complainant_id = complainant.id
    await db_session.commit()

    set_user(registry)
    assignment = await client.post(
        f"/api/v1/cases/{case.id}/assignments",
        json={"user_id": str(investigator.id)},
    )
    assert assignment.status_code == 201

    set_user(investigator)
    started = await client.post(
        f"/api/v1/cases/{case.id}/status",
        json={"status": "investigation", "reason": "Initial investigation"},
    )
    assert started.status_code == 200
    referral_response = await client.post(
        f"/api/v1/adr/cases/{case.id}/referrals",
        json={"reason": "The parties may resolve this matter through mediation.", "officer_id": str(adr_officer.id)},
    )
    assert referral_response.status_code == 201
    referral_id = referral_response.json()["id"]

    set_user(adr_officer)
    session = await client.post(
        f"/api/v1/adr/referrals/{referral_id}/sessions",
        json={"scheduled_at": "2026-12-03T10:00:00+03:00", "location": "Nairobi"},
    )
    assert session.status_code == 201
    agreement_response = await client.post(
        f"/api/v1/adr/referrals/{referral_id}/agreements",
        json={"amount": "1250.00", "currency": "KES", "terms": "Payment in full within thirty days."},
    )
    assert agreement_response.status_code == 201
    agreement_id = agreement_response.json()["id"]

    set_user(complainant)
    first_consent = await client.post(f"/api/v1/adr/agreements/{agreement_id}/consent")
    assert first_consent.status_code == 200
    assert first_consent.json()["status"] == "proposed"

    set_user(registry)
    access = await client.post(
        f"/api/v1/advocate/cases/{case.id}/access",
        json={"advocate_user_id": str(advocate.id)},
    )
    assert access.status_code == 201

    set_user(advocate)
    second_consent = await client.post(f"/api/v1/adr/agreements/{agreement_id}/consent")
    assert second_consent.status_code == 200
    assert second_consent.json()["status"] == "accepted"
    case_detail = await client.get(f"/api/v1/cases/{case.id}")
    assert case_detail.status_code == 200
    assert case_detail.json()["status"] == "resolved"
    assert case_detail.json()["activities"] == []

    accepted = await db_session.get(SettlementAgreement, UUID(agreement_id))
    assert accepted.complainant_accepted is True
    assert accepted.advocate_accepted is True
    obligations = list(await db_session.scalars(
        select(FinancialObligation).where(FinancialObligation.agreement_id == accepted.id)
    ))
    assert len(obligations) == 1


@pytest.mark.asyncio
async def test_complaint_amount_and_active_categories_are_exposed(db_session, api_client):
    client, set_user = api_client
    complainant = await make_user(db_session, RoleName.COMPLAINANT)
    db_session.add(ComplaintCategory(name="employment", description="Employment-related complaints"))
    await db_session.commit()
    set_user(complainant)

    created = await client.post(
        "/api/v1/complaints",
        json={
            "title": "Unpaid contractual amount",
            "description": "The respondent has not paid the amount due under our agreement.",
            "category": "employment",
            "claimed_amount": "1250.50",
            "claimed_currency": "KES",
            "declaration_accepted": True,
            "privacy_accepted": True,
        },
    )
    assert created.status_code == 201
    assert created.json()["claimed_amount"] == "1250.50"
    assert created.json()["claimed_currency"] == "KES"

    categories = await client.get("/api/v1/complaints/categories")
    assert categories.status_code == 200
    assert len(categories.json()) == 1
    assert categories.json()[0]["name"] == "employment"
    assert categories.json()[0]["description"] == "Employment-related complaints"


@pytest.mark.asyncio
async def test_complaint_text_extraction_and_case_evidence_access(
    db_session,
    api_client,
    monkeypatch,
    tmp_path,
):
    client, set_user = api_client
    complainant = await make_user(db_session, RoleName.COMPLAINANT)
    investigator = await make_user(db_session, RoleName.INVESTIGATOR)
    unassigned_investigator = await make_user(db_session, RoleName.INVESTIGATOR)
    case = await make_case(db_session)
    complaint = await db_session.get(Complaint, case.complaint_id)
    complaint.complainant_id = complainant.id

    storage = LocalDocumentStorage(str(tmp_path))
    monkeypatch.setattr(complaint_routes, "storage", storage)
    monkeypatch.setattr(case_routes, "storage", storage)
    _, storage_key = storage.save(str(complaint.id), "evidence.txt", b"\xef\xbb\xbfEvidence text")
    document = Document(
        complaint_id=complaint.id,
        file_name="evidence.txt",
        storage_key=storage_key,
        content_type="text/plain",
        file_size=len(b"\xef\xbb\xbfEvidence text"),
        category="Evidence",
        uploaded_by_id=complainant.id,
    )
    db_session.add(document)
    db_session.add(CaseAssignment(
        case_id=case.id,
        user_id=investigator.id,
        role_at_assignment=RoleName.INVESTIGATOR,
        active=True,
    ))
    await db_session.commit()

    set_user(complainant)
    extracted = await client.post(
        f"/api/v1/complaints/{complaint.id}/documents/{document.id}/extract"
    )
    assert extracted.status_code == 200
    assert extracted.json()["character_count"] == len("Evidence text")
    await db_session.refresh(document)
    assert document.extracted_text == "Evidence text"
    assert document.extraction_status == "completed"

    set_user(investigator)
    documents = await client.get(f"/api/v1/cases/{case.id}/documents")
    assert documents.status_code == 200
    assert documents.json()[0]["id"] == str(document.id)
    download = await client.get(f"/api/v1/cases/{case.id}/documents/{document.id}")
    assert download.status_code == 200
    assert download.content == b"\xef\xbb\xbfEvidence text"

    set_user(unassigned_investigator)
    denied = await client.get(f"/api/v1/cases/{case.id}/documents")
    assert denied.status_code == 403


@pytest.mark.asyncio
async def test_lawly_assistant_is_role_aware_and_audited(db_session, api_client, monkeypatch):
    client, set_user = api_client
    complainant = await make_user(db_session, RoleName.COMPLAINANT)
    await db_session.commit()
    set_user(complainant)

    async def fake_ask(role, question, *, mode):
        assert role == RoleName.COMPLAINANT
        assert question == "How should I organise my complaint?"
        assert mode == "intake_guidance"
        return LawlyGeneration(answer="Organise the dates and supporting information."), []

    monkeypatch.setattr(ai_routes, "ask_lawly", fake_ask)
    response = await client.post(
        "/api/v1/ai/lawly",
        json={"question": "How should I organise my complaint?", "mode": "intake_guidance"},
    )

    assert response.status_code == 200
    assert response.json()["answer"].startswith("Organise")
    assert response.json()["human_review_required"] is True
    audit = await db_session.scalar(
        select(AuditLog).where(AuditLog.action == "lawly_assistance_requested")
    )
    assert audit is not None
    assert audit.actor_id == complainant.id


@pytest.mark.asyncio
async def test_lawly_triage_stays_advisory_and_requires_registry_review(
    db_session,
    api_client,
    monkeypatch,
):
    client, set_user = api_client
    registry = await make_user(db_session, RoleName.REGISTRY_OFFICER)
    case = await make_case(db_session)
    complaint = await db_session.get(Complaint, case.complaint_id)
    complainant = await db_session.get(User, complaint.complainant_id)
    complaint.title = "Payment dispute"
    complaint.description = "The complaint concerns an unpaid amount."
    await db_session.commit()
    set_user(registry)

    async def fake_ask(role, question, *, mode):
        assert role == RoleName.REGISTRY_OFFICER
        assert complainant.email not in question
        assert mode == "complaint_triage"
        return LawlyGeneration(
            answer="Officer review required.",
            articles=["47"],
            triage=LawlyTriageResult(
                summary="Review the supplied account.",
                facts_to_verify=["Relevant dates"],
                missing_information=["Supporting documents"],
                suggested_next_steps=["Request missing information"],
            ),
        ), [{"article": "47", "title": "Fair administrative action", "source_url": "https://example.test/47"}]

    monkeypatch.setattr(registry_routes, "ask_lawly", fake_ask)
    await db_session.refresh(complainant, attribute_names=["role"])
    set_user(complainant)
    denied = await client.post(f"/api/v1/registry/complaints/{complaint.id}/lawly-triage")
    assert denied.status_code == 403
    set_user(registry)
    response = await client.post(f"/api/v1/registry/complaints/{complaint.id}/lawly-triage")

    assert response.status_code == 200
    assert response.json()["status"] == "pending_review"
    assert response.json()["result"]["suggested_next_steps"] == ["Request missing information"]
    await db_session.refresh(complaint)
    assert complaint.status == ComplaintStatus.SUBMITTED
    record = await db_session.get(ComplaintAiTriage, UUID(response.json()["id"]))
    assert record is not None
    assert record.reviewed_by_id is None
    detail = await client.get(f"/api/v1/registry/complaints/{complaint.id}")
    assert detail.status_code == 200
    assert detail.json()["lawly_triage"]["id"] == response.json()["id"]

    reviewed = await client.post(
        f"/api/v1/registry/complaints/{complaint.id}/lawly-triage/{record.id}/review"
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["status"] == "reviewed"
    assert reviewed.json()["reviewed_at"] is not None
    duplicate_review = await client.post(
        f"/api/v1/registry/complaints/{complaint.id}/lawly-triage/{record.id}/review"
    )
    assert duplicate_review.status_code == 409
    await db_session.refresh(complaint)
    assert complaint.status == ComplaintStatus.SUBMITTED


@pytest.mark.asyncio
async def test_workflow_can_save_an_edited_lawly_draft_without_regenerating(
    db_session,
    api_client,
    monkeypatch,
):
    client, set_user = api_client
    staff = await make_user(db_session, RoleName.HUDUMA_STAFF)
    await db_session.commit()
    set_user(staff)

    async def unexpected_provider_call(*_args, **_kwargs):
        pytest.fail("The edited draft should be saved without another provider call")

    monkeypatch.setattr(workflows_routes, "ask_lawly", unexpected_provider_call)
    response = await client.post(
        "/api/v1/workflows",
        json={
            "workflow_type": "assisted_intake",
            "title": "Edited intake checklist",
            "details": "Initial notes supplied by the Huduma officer.",
            "generate_ai": False,
            "ai_draft": "Officer-edited draft for review.",
        },
    )

    assert response.status_code == 201
    assert response.json()["ai_draft"] == "Officer-edited draft for review."

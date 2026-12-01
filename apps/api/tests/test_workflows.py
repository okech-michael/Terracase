import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes.auth import get_current_user
from app.core.database import get_db
from app.main import app
from app.models.base import RoleName
from app.models.models import (
    Case,
    CaseAssignment,
    CaseStatus,
    Complaint,
    ComplaintStatus,
    Role,
    User,
    WorkflowRecord,
)
from sqlalchemy import select


@pytest.mark.asyncio
async def test_workflow_draft_is_saved_and_human_approval_is_a_separate_action(db_session):
    role = Role(name=RoleName.INVESTIGATOR, description="Investigator")
    complainant_role = Role(name=RoleName.COMPLAINANT, description="Complainant")
    user = User(
        email="investigator@example.com",
        full_name="Investigator",
        password_hash="unused",
        role=role,
    )
    complainant = User(
        email="complainant@example.com",
        full_name="Complainant",
        password_hash="unused",
        role=complainant_role,
    )
    db_session.add_all([user, complainant])
    await db_session.flush()
    complaint = Complaint(
        reference="TC-COMP-1",
        title="Client funds complaint",
        description="A sufficiently detailed complaint description for this workflow test.",
        category="Financial",
        status=ComplaintStatus.CASE_REGISTERED,
        complainant_id=complainant.id,
    )
    db_session.add(complaint)
    await db_session.flush()
    case = Case(reference="TC/CASE/2026/0048", complaint_id=complaint.id, status=CaseStatus.OPEN)
    db_session.add(case)
    await db_session.flush()
    db_session.add(
        CaseAssignment(
            case_id=case.id,
            user_id=user.id,
            role_at_assignment=RoleName.INVESTIGATOR,
            active=True,
        )
    )
    await db_session.commit()

    async def override_get_db():
        yield db_session

    async def override_user():
        return user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_user
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            created = await client.post(
                "/api/v1/workflows",
                json={
                    "workflow_type": "hearing_brief",
                    "title": "Hearing preparation brief",
                    "details": "Summarize the issues raised and the evidence still requiring review.",
                    "case_reference": "TC/CASE/2026/0048",
                    "generate_ai": False,
                },
            )
            assert created.status_code == 201
            assert created.json()["status"] == "pending_review"

            approved = await client.post(
                f"/api/v1/workflows/{created.json()['id']}/review",
                json={"decision": "approve", "note": "Reviewed by the assigned officer."},
            )
            assert approved.status_code == 200
            assert approved.json()["status"] == "approved"
            assert approved.json()["review_note"] == "Reviewed by the assigned officer."

        record = await db_session.scalar(select(WorkflowRecord))
        assert record is not None
        assert record.ai_draft is None
        assert record.reviewed_by_id == user.id
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)


@pytest.mark.asyncio
async def test_workflow_type_is_limited_to_the_users_role(db_session):
    role = Role(name=RoleName.INVESTIGATOR, description="Investigator")
    user = User(
        email="investigator@example.com",
        full_name="Investigator",
        password_hash="unused",
        role=role,
    )
    db_session.add(user)
    await db_session.flush()

    async def override_get_db():
        yield db_session

    async def override_user():
        return user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_user
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post(
                "/api/v1/workflows",
                json={
                    "workflow_type": "mediation",
                    "title": "Mediation session",
                    "details": "Find a date that works for both parties.",
                    "generate_ai": False,
                },
            )

        assert response.status_code == 403
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)


@pytest.mark.asyncio
async def test_registry_assignment_makes_a_case_available_to_the_assignee(db_session):
    registry_role = Role(name=RoleName.REGISTRY_OFFICER, description="Registry")
    investigator_role = Role(name=RoleName.INVESTIGATOR, description="Investigator")
    complainant_role = Role(name=RoleName.COMPLAINANT, description="Complainant")
    registry_user = User(email="registry@example.com", full_name="Registry", password_hash="unused", role=registry_role)
    investigator = User(email="assigned@example.com", full_name="Assigned", password_hash="unused", role=investigator_role)
    complainant = User(email="case-owner@example.com", full_name="Owner", password_hash="unused", role=complainant_role)
    db_session.add_all([registry_user, investigator, complainant])
    await db_session.flush()
    complaint = Complaint(
        reference="TC-COMP-2",
        title="Case to assign",
        description="A sufficiently detailed complaint description for the assignment test.",
        category="Professional conduct",
        status=ComplaintStatus.CASE_REGISTERED,
        complainant_id=complainant.id,
    )
    db_session.add(complaint)
    await db_session.flush()
    case = Case(reference="TC/CASE/2026/0099", complaint_id=complaint.id, status=CaseStatus.OPEN)
    db_session.add(case)
    await db_session.commit()
    current_user = registry_user

    async def override_get_db():
        yield db_session

    async def override_user():
        return current_user

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = override_user
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            assigned = await client.post(
                f"/api/v1/registry/cases/{case.id}/assignments",
                json={"user_id": str(investigator.id), "role": "investigator"},
            )
            assert assigned.status_code == 200
            current_user = investigator
            cases = await client.get("/api/v1/workflows/cases")

        assert cases.status_code == 200
        assert cases.json() == [{"id": str(case.id), "reference": case.reference, "status": "assigned"}]
    finally:
        app.dependency_overrides.pop(get_db, None)
        app.dependency_overrides.pop(get_current_user, None)

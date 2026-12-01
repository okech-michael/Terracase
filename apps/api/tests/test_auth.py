import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from jose import jwt
from sqlalchemy import select

from app.api.routes import auth as auth_routes
from app.core.database import get_db
from app.core.config import Settings, get_settings
from app.core.security import (
    create_access_token,
    hash_password,
    token_hash,
    verify_password,
)
from app.models.base import RoleName
from app.main import app
from app.models.models import AuditLog, AuthSession, Role, User


@pytest_asyncio.fixture
async def auth_client(db_session):
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        yield client
    app.dependency_overrides.pop(get_db, None)


@pytest.mark.asyncio
async def test_lawly_assistant_requires_authentication(auth_client):
    response = await auth_client.post(
        "/api/v1/ai/lawly",
        json={"question": "Explain fair administrative action."},
    )

    assert response.status_code == 401


def test_password_policy_helpers():
    password_hash = hash_password("SecurePass123!")
    assert password_hash != "SecurePass123!"
    assert verify_password("SecurePass123!", password_hash)
    assert not verify_password("WrongPass123!", password_hash)


def test_access_token_validation():
    token = create_access_token("test-user", "complainant")
    settings = get_settings()
    payload = jwt.decode(token, settings.jwt_secret_key, algorithms=[settings.jwt_algorithm])
    assert payload["sub"] == "test-user"
    assert payload["role"] == "complainant"


def test_refresh_token_is_not_stored_plaintext():
    token = "secret-refresh-value"
    assert token_hash(token) != token
    assert len(token_hash(token)) == 64


def test_demo_sign_in_is_enabled_by_default_in_local_configuration():
    assert Settings(_env_file=None).demo_auth_enabled


def test_public_role_names():
    assert RoleName.COMPLAINANT.value == "complainant"
    assert "admin" not in {RoleName.COMPLAINANT.value}


@pytest.mark.asyncio
async def test_demo_sign_in_can_be_disabled(auth_client, monkeypatch):
    monkeypatch.setattr(auth_routes.settings, "demo_auth_enabled", False)
    monkeypatch.setattr(auth_routes.settings, "app_env", "development")

    response = await auth_client.post("/api/v1/auth/demo", json={"role": "registry_officer"})

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_demo_sign_in_creates_limited_audited_account(auth_client, db_session, monkeypatch):
    monkeypatch.setattr(auth_routes.settings, "demo_auth_enabled", True)
    monkeypatch.setattr(auth_routes.settings, "app_env", "development")
    db_session.add(Role(name=RoleName.REGISTRY_OFFICER, description="Registry officer"))
    await db_session.commit()

    response = await auth_client.post("/api/v1/auth/demo", json={"role": "registry_officer"})

    assert response.status_code == 200
    assert response.json()["user"]["role"] == "registry_officer"
    assert response.json()["user"]["email"] == "demo.registry@example.com"
    assert not response.cookies.get(auth_routes.settings.auth_cookie_name)
    session = await db_session.scalar(select(AuthSession))
    assert session is None
    audit = await db_session.scalar(select(AuditLog).where(AuditLog.action == "demo_login_success"))
    assert audit is not None

    password_login = await auth_client.post(
        "/api/v1/auth/login",
        json={"email": "demo.registry@example.com", "password": "not-the-demo-password"},
    )
    assert password_login.status_code == 401, password_login.text


@pytest.mark.asyncio
async def test_demo_sign_in_is_rejected_outside_development(auth_client, monkeypatch):
    monkeypatch.setattr(auth_routes.settings, "demo_auth_enabled", True)
    monkeypatch.setattr(auth_routes.settings, "app_env", "production")

    response = await auth_client.post("/api/v1/auth/demo", json={"role": "registry_officer"})

    assert response.status_code == 404


@pytest.mark.asyncio
async def test_demo_sign_in_never_grants_admin_access(auth_client, monkeypatch):
    monkeypatch.setattr(auth_routes.settings, "demo_auth_enabled", True)
    monkeypatch.setattr(auth_routes.settings, "app_env", "development")

    response = await auth_client.post("/api/v1/auth/demo", json={"role": "admin"})

    assert response.status_code == 422


@pytest.mark.asyncio
async def test_admin_can_create_an_account_with_a_selected_role(auth_client, db_session):
    admin_role = Role(name=RoleName.ADMIN, description="Administrator")
    investigator_role = Role(name=RoleName.INVESTIGATOR, description="Investigator")
    admin = User(
        email="admin@example.com",
        full_name="Admin",
        password_hash="unused",
        role=admin_role,
    )
    db_session.add_all([admin_role, investigator_role, admin])
    await db_session.commit()

    async def override_admin():
        return admin

    app.dependency_overrides[auth_routes.get_current_user] = override_admin
    try:
        response = await auth_client.post(
            "/api/v1/auth/users",
            json={
                "name": "New Investigator",
                "email": "new.investigator@example.com",
                "password": "SecurePass123!",
                "role": "investigator",
            },
        )
    finally:
        app.dependency_overrides.pop(auth_routes.get_current_user, None)

    assert response.status_code == 201
    assert response.json()["role"] == "investigator"
    created = await db_session.scalar(select(User).where(User.email == "new.investigator@example.com"))
    assert created is not None
    assert verify_password("SecurePass123!", created.password_hash)


@pytest.mark.asyncio
async def test_public_registration_cannot_claim_demo_identity(auth_client):
    response = await auth_client.post(
        "/api/v1/auth/register",
        json={
            "name": "Demo Registry Officer",
            "email": "demo.registry@example.com",
            "password": "SecurePass123!",
        },
    )

    assert response.status_code == 409

from jose import jwt

from app.core.config import get_settings
from app.core.security import (
    create_access_token,
    hash_password,
    token_hash,
    verify_password,
)
from app.models.models import Role
from app.models.base import RoleName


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


def test_public_role_names():
    assert RoleName.COMPLAINANT.value == "complainant"
    assert "admin" not in {RoleName.COMPLAINANT.value}

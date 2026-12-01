from app.core.security import hash_password, verify_password


def test_password_hash_and_verification():
    password = "Secure-Test-Password-2026"
    password_hash = hash_password(password)

    assert password_hash != password
    assert verify_password(password, password_hash)
    assert not verify_password("incorrect-password", password_hash)

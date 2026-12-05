import pytest

from app.core.config import Settings
from app.services import email
from app.services.email import (
    EmailProviderConfigurationError,
    SMTPEmailProvider,
    get_email_provider,
)


@pytest.mark.asyncio
async def test_smtp_provider_sends_message_with_configured_transport(monkeypatch):
    sent_messages = []
    authenticated = []

    class FakeSMTP:
        def __init__(self, host, port, timeout):
            assert host == "smtp.example.test"
            assert port == 587
            assert timeout == 20

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return None

        def ehlo(self):
            return None

        def starttls(self, context):
            assert context is not None

        def login(self, username, password):
            authenticated.append((username, password))

        def send_message(self, message):
            sent_messages.append(message)
            return {}

    monkeypatch.setattr(email.smtplib, "SMTP", FakeSMTP)
    provider = SMTPEmailProvider(
        Settings(
            _env_file=None,
            email_provider="smtp",
            email_smtp_host="smtp.example.test",
            email_from_address="noreply@example.test",
            email_smtp_username="smtp-user",
            email_smtp_password="test-only-password",
        )
    )

    assert await provider.send("user@example.test", "Test subject", "Test body")
    assert authenticated == [("smtp-user", "test-only-password")]
    assert sent_messages[0]["To"] == "user@example.test"
    assert sent_messages[0]["Subject"] == "Test subject"
    assert sent_messages[0].get_content().strip() == "Test body"


def test_email_provider_rejects_unconfigured_delivery():
    with pytest.raises(EmailProviderConfigurationError, match="EMAIL_PROVIDER=smtp"):
        get_email_provider(Settings(_env_file=None, email_provider="none"))

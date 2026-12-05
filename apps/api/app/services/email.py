import asyncio
from email.message import EmailMessage
import smtplib
import ssl
from typing import Protocol

from app.core.config import Settings, get_settings


class EmailProvider(Protocol):
    async def send(self, recipient: str, subject: str, body: str) -> bool: ...


class EmailProviderConfigurationError(RuntimeError):
    pass


class EmailDeliveryError(RuntimeError):
    pass


class SMTPEmailProvider:
    def __init__(self, settings: Settings) -> None:
        if not settings.email_smtp_host or not settings.email_from_address:
            raise EmailProviderConfigurationError(
                "SMTP host and sender address must be configured."
            )
        if settings.email_smtp_username and not settings.email_smtp_password:
            raise EmailProviderConfigurationError(
                "SMTP password is required when SMTP authentication is enabled."
            )
        self.settings = settings
        self.host = settings.email_smtp_host
        self.sender = settings.email_from_address

    async def send(self, recipient: str, subject: str, body: str) -> bool:
        try:
            await asyncio.to_thread(self._send_sync, recipient, subject, body)
        except (OSError, smtplib.SMTPException) as exc:
            raise EmailDeliveryError("SMTP delivery failed.") from exc
        return True

    def _send_sync(self, recipient: str, subject: str, body: str) -> None:
        message = EmailMessage()
        message["From"] = self.sender
        message["To"] = recipient
        message["Subject"] = subject
        message.set_content(body)

        with smtplib.SMTP(
            self.host,
            self.settings.email_smtp_port,
            timeout=self.settings.email_timeout_seconds,
        ) as server:
            server.ehlo()
            if self.settings.email_smtp_starttls:
                server.starttls(context=ssl.create_default_context())
                server.ehlo()
            if self.settings.email_smtp_username:
                password = self.settings.email_smtp_password
                if password is None:
                    raise EmailProviderConfigurationError(
                        "SMTP password is required when SMTP authentication is enabled."
                    )
                server.login(
                    self.settings.email_smtp_username,
                    password,
                )
            refused = server.send_message(message)
            if refused:
                raise EmailDeliveryError("SMTP server rejected the recipient.")


def get_email_provider(settings: Settings | None = None) -> EmailProvider:
    config = settings or get_settings()
    if config.email_provider.strip().lower() == "smtp":
        return SMTPEmailProvider(config)
    raise EmailProviderConfigurationError(
        "Set EMAIL_PROVIDER=smtp and configure SMTP host and sender address."
    )

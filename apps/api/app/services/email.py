from typing import Protocol


class EmailProvider(Protocol):
    async def send(self, recipient: str, subject: str, body: str) -> bool: ...


class PendingEmailProvider:
    async def send(self, recipient: str, subject: str, body: str) -> bool:
        return False


def get_email_provider() -> EmailProvider:
    return PendingEmailProvider()

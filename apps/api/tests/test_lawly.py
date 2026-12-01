from types import SimpleNamespace

import httpx
import pytest

import app.services.lawly as lawly
from app.models.base import RoleName


@pytest.mark.asyncio
async def test_lawly_requires_configured_provider(monkeypatch):
    monkeypatch.setattr(
        lawly,
        "get_settings",
        lambda: SimpleNamespace(ai_provider="none", ai_api_key=None),
    )

    with pytest.raises(lawly.LawlyConfigurationError):
        await lawly.ask_lawly(RoleName.REGISTRY_OFFICER, "Draft a registration checklist.")


@pytest.mark.asyncio
async def test_lawly_filters_unknown_article_citations(monkeypatch):
    class MockClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, *, headers, json):
            assert url.endswith("/chat/completions")
            return httpx.Response(
                200,
                request=httpx.Request("POST", url),
                json={
                    "choices": [{
                        "message": {
                            "content": (
                                '{"answer":"Follow a fair process.",'
                                '"draft":"Registration checklist",'
                                '"articles":["47","999","47"]}'
                            )
                        }
                    }]
                },
            )

    monkeypatch.setattr(
        lawly,
        "get_settings",
        lambda: SimpleNamespace(ai_provider="openai", ai_api_key="test-key", ai_model=None),
    )
    monkeypatch.setattr(lawly.httpx, "AsyncClient", lambda **_kwargs: MockClient())

    result, citations = await lawly.ask_lawly(
        RoleName.REGISTRY_OFFICER,
        "Draft a registration checklist.",
    )

    assert result.articles == ["47"]
    assert [citation["article"] for citation in citations] == ["47"]


def test_lawly_redacts_common_identifiers():
    text = (
        "My name is Jane Doe. Email jane@example.com, phone 0712345678, "
        "National ID: 12345678. Physical address: 1 Example Road."
    )

    redacted = lawly.redact_sensitive_text(text)

    assert "[REDACTED NAME]" in redacted
    assert "[REDACTED EMAIL]" in redacted
    assert "[REDACTED PHONE]" in redacted
    assert "[REDACTED ID]" in redacted
    assert "[REDACTED ADDRESS]" in redacted
    for identifier in ("Jane Doe", "jane@example.com", "0712345678", "12345678", "Example Road"):
        assert identifier not in redacted


@pytest.mark.asyncio
async def test_lawly_redacts_prompt_before_sending_to_provider(monkeypatch):
    sent_messages = None

    class MockClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, *, headers, json):
            nonlocal sent_messages
            sent_messages = json["messages"]
            return httpx.Response(
                200,
                request=httpx.Request("POST", url),
                json={
                    "choices": [{
                        "message": {
                            "content": (
                                '{"answer":"Officer review is required.",'
                                '"articles":["47"],'
                                '"triage":{"summary":"Review the supplied facts.",'
                                '"facts_to_verify":["incident date"],'
                                '"missing_information":["supporting document"],'
                                '"suggested_next_steps":["Request missing information"]}}'
                            )
                        }
                    }]
                },
            )

    monkeypatch.setattr(
        lawly,
        "get_settings",
        lambda: SimpleNamespace(ai_provider="openai", ai_api_key="test-key", ai_model=None),
    )
    monkeypatch.setattr(lawly.httpx, "AsyncClient", lambda **_kwargs: MockClient())

    generation, _citations = await lawly.ask_lawly(
        RoleName.REGISTRY_OFFICER,
        "My name is Jane Doe, email jane@example.com, phone 0712345678. Please review.",
        mode="complaint_triage",
    )

    assert generation.triage is not None
    assert sent_messages is not None
    sent_content = sent_messages[1]["content"]
    for identifier in ("Jane Doe", "jane@example.com", "0712345678"):
        assert identifier not in sent_content
    assert "[REDACTED NAME]" in sent_content

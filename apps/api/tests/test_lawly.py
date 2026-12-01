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

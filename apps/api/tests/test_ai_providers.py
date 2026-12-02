import json

import httpx
import pytest

from app.core.config import Settings
from app.services.ai import (
    AssessmentProviderError,
    GeminiAssessmentProvider,
    OpenAIAssessmentProvider,
    UnconfiguredAssessmentProvider,
    get_assessment_provider,
)


ASSESSMENT = {
    "status": "requires_clarification",
    "completeness_score": 65,
    "missing_information": ["The date of the final response"],
    "missing_documents": [],
    "unclear_statements": [],
    "clarification_questions": ["When did you receive the final response?"],
    "extracted_key_information": {"issue": "Delayed response"},
    "explanation": "The complaint needs one additional date for review.",
    "jurisdiction_concern": None,
    "confidence": "medium",
}


def settings(**overrides) -> Settings:
    return Settings(
        ai_external_processing_approved=True,
        ai_request_timeout_seconds=1,
        ai_max_retries=0,
        **overrides,
    )


@pytest.mark.asyncio
async def test_openai_assessment_uses_authenticated_json_request_and_validates_output():
    def handle(request: httpx.Request) -> httpx.Response:
        assert request.url == "https://api.openai.com/v1/chat/completions"
        assert request.headers["Authorization"] == "Bearer local-test-key"
        body = json.loads(request.content)
        assert body["model"] == "test-model"
        assert body["response_format"] == {"type": "json_object"}
        assert json.loads(body["messages"][1]["content"])["category"] == "conduct"
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": json.dumps(ASSESSMENT)}}]},
        )

    provider = get_assessment_provider(
        settings(
            ai_provider="openai",
            ai_api_key="local-test-key",
            ai_model="test-model",
        ),
        transport=httpx.MockTransport(handle),
    )

    result = await provider.assess({"category": "conduct", "description": "Test"})

    assert isinstance(provider, OpenAIAssessmentProvider)
    assert result.status == "requires_clarification"
    assert result.completeness_score == 65


@pytest.mark.asyncio
async def test_gemini_assessment_uses_api_key_header_and_validates_output():
    def handle(request: httpx.Request) -> httpx.Response:
        assert request.url == (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            "test-gemini:generateContent"
        )
        assert request.headers["x-goog-api-key"] == "local-test-key"
        body = json.loads(request.content)
        assert body["generationConfig"]["responseMimeType"] == "application/json"
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {"content": {"parts": [{"text": json.dumps(ASSESSMENT)}]}}
                ]
            },
        )

    provider = get_assessment_provider(
        settings(
            ai_provider="gemini",
            gemini_api_key="local-test-key",
            gemini_model="test-gemini",
        ),
        transport=httpx.MockTransport(handle),
    )

    result = await provider.assess({"description": "Test"})

    assert isinstance(provider, GeminiAssessmentProvider)
    assert result.status == "requires_clarification"


@pytest.mark.asyncio
async def test_external_processing_requires_explicit_approval():
    def fail_if_called(request: httpx.Request) -> httpx.Response:
        pytest.fail("A provider request was made without external-processing approval")

    provider = get_assessment_provider(
        Settings(
            ai_provider="openai",
            ai_api_key="local-test-key",
            ai_external_processing_approved=False,
        ),
        transport=httpx.MockTransport(fail_if_called),
    )

    assert isinstance(provider, UnconfiguredAssessmentProvider)
    result = await provider.assess({"description": "Private test complaint"})
    assert result.status == "pending"
    assert "disabled" in result.explanation


@pytest.mark.asyncio
async def test_invalid_provider_output_is_rejected():
    transport = httpx.MockTransport(
        lambda request: httpx.Response(
            200,
            json={"choices": [{"message": {"content": '{"status":"liable"}'}}]},
        )
    )
    provider = OpenAIAssessmentProvider(
        api_key="local-test-key",
        model="test-model",
        timeout=1,
        max_retries=0,
        transport=transport,
    )

    with pytest.raises(AssessmentProviderError, match="failed validation"):
        await provider.assess({"description": "Test"})


@pytest.mark.asyncio
async def test_provider_retries_rate_limit_then_returns_validated_assessment():
    attempts = 0

    def handle(request: httpx.Request) -> httpx.Response:
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            return httpx.Response(429)
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": json.dumps(ASSESSMENT)}}]},
        )

    provider = OpenAIAssessmentProvider(
        api_key="local-test-key",
        model="test-model",
        timeout=1,
        max_retries=1,
        transport=httpx.MockTransport(handle),
    )

    result = await provider.assess({"description": "Test"})

    assert result.status == "requires_clarification"
    assert attempts == 2

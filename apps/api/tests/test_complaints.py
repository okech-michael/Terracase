import httpx
import pytest

import app.services.ai as ai
from app.services.ai import OpenAIAssessmentProvider, get_assessment_provider
from app.services.reference_service import generate_case_reference, generate_complaint_reference


def test_complaint_reference_format():
    reference = generate_complaint_reference()
    assert reference.startswith("ACC-")
    assert len(reference) >= 16


def test_case_reference_format():
    reference = generate_case_reference()
    assert reference.startswith("CASE-")
    assert len(reference) >= 16


@pytest.mark.asyncio
async def test_unconfigured_ai_is_pending():
    provider = get_assessment_provider()
    assessment = await provider.assess({
        "title": "Test",
        "description": "Test complaint",
        "category": "other",
        "advocate_name": None,
        "document_count": 0,
    })
    assert assessment.status == "pending"
    assert assessment.provider if hasattr(assessment, "provider") else True


@pytest.mark.asyncio
async def test_openai_assessment_provider_parses_structured_response(monkeypatch):
    class MockClient:
        async def __aenter__(self):
            return self

        async def __aexit__(self, *_args):
            return None

        async def post(self, url, *, headers, json):
            assert url.endswith("/chat/completions")
            assert headers["Authorization"] == "Bearer test-key"
            assert json["model"] == "gpt-4o-mini"
            request = httpx.Request("POST", url)
            return httpx.Response(
                200,
                request=request,
                json={
                    "choices": [{
                        "message": {
                            "content": (
                                '{"status":"requires_clarification",'
                                '"completeness_score":70,'
                                '"missing_information":["incident date"],'
                                '"missing_documents":[],"unclear_statements":[],'
                                '"clarification_questions":["When did this happen?"],'
                                '"extracted_key_information":{},'
                                '"explanation":"Add the incident date.",'
                                '"jurisdiction_concern":null,"confidence":"medium"}'
                            )
                        }
                    }]
                },
            )

    monkeypatch.setattr(ai.httpx, "AsyncClient", lambda **_kwargs: MockClient())
    provider = OpenAIAssessmentProvider("test-key", "gpt-4o-mini")

    assessment = await provider.assess({"title": "Test"})

    assert assessment.status == "requires_clarification"
    assert assessment.missing_information == ["incident date"]

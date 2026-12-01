import json
from typing import Protocol

import httpx
from pydantic import BaseModel, Field

from app.core.config import get_settings


class StructuredAssessment(BaseModel):
    status: str = Field(pattern=r"^(pending|unavailable|incomplete|complete|requires_clarification|potentially_out_of_scope)$")
    completeness_score: int | None = Field(default=None, ge=0, le=100)
    missing_information: list[str] = Field(default_factory=list)
    missing_documents: list[str] = Field(default_factory=list)
    unclear_statements: list[str] = Field(default_factory=list)
    clarification_questions: list[str] = Field(default_factory=list)
    extracted_key_information: dict = Field(default_factory=dict)
    explanation: str
    jurisdiction_concern: str | None = None
    confidence: str = Field(default="unknown")


class AssessmentProvider(Protocol):
    name: str
    async def assess(self, complaint: dict) -> StructuredAssessment: ...


class UnconfiguredAssessmentProvider:
    name = "unconfigured"

    async def assess(self, complaint: dict) -> StructuredAssessment:
        return StructuredAssessment(
            status="pending",
            completeness_score=None,
            missing_information=[],
            missing_documents=[],
            unclear_statements=[],
            clarification_questions=[],
            extracted_key_information={},
            explanation="Automated assessment is pending configuration of an authorised AI provider.",
            jurisdiction_concern=None,
            confidence="unknown",
        )


class OpenAIAssessmentProvider:
    name = "openai"

    def __init__(self, api_key: str, model: str) -> None:
        self.api_key = api_key
        self.model = model

    async def assess(self, complaint: dict) -> StructuredAssessment:
        async with httpx.AsyncClient(timeout=45) as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={"Authorization": f"Bearer {self.api_key}"},
                json={
                    "model": self.model,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "Review the supplied complaint for completeness and clarity. "
                                "Return only a JSON object matching the requested fields. "
                                "Do not make legal findings, determine credibility, or decide "
                                "the complaint. Recommendations are advisory for human review. "
                                "Use status pending, incomplete, complete, requires_clarification, "
                                "or potentially_out_of_scope. Keep confidence conservative."
                            ),
                        },
                        {
                            "role": "user",
                            "content": (
                                "Return JSON with status, completeness_score (0-100 or null), "
                                "missing_information (array), missing_documents (array), "
                                "unclear_statements (array), clarification_questions (array), "
                                "extracted_key_information (object), explanation (string), "
                                "jurisdiction_concern (string or null), and confidence "
                                "(low, medium, high, or unknown). Complaint data: "
                                f"{json.dumps(complaint, ensure_ascii=False)}"
                            ),
                        },
                    ],
                },
            )
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        return StructuredAssessment.model_validate_json(content)


def get_assessment_provider() -> AssessmentProvider:
    settings = get_settings()
    provider = settings.ai_provider.strip().lower()
    if provider == "none":
        return UnconfiguredAssessmentProvider()
    if provider == "openai":
        if not settings.ai_api_key:
            return UnconfiguredAssessmentProvider()
        return OpenAIAssessmentProvider(
            api_key=settings.ai_api_key,
            model=settings.ai_model or "gpt-4o-mini",
        )
    raise ValueError(f"Unsupported AI provider: {settings.ai_provider}")

from typing import Protocol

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


def get_assessment_provider() -> AssessmentProvider:
    settings = get_settings()
    if getattr(settings, "ai_api_key", None):
        return UnconfiguredAssessmentProvider()
    return UnconfiguredAssessmentProvider()

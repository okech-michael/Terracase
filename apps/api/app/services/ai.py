import asyncio
import json
from typing import Protocol

import httpx
from pydantic import BaseModel, Field, ValidationError

from app.core.config import Settings, get_settings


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


class AssessmentProviderError(Exception):
    pass


class UnconfiguredAssessmentProvider:
    name = "unconfigured"

    def __init__(self, explanation: str = "Automated assessment is not configured.") -> None:
        self.explanation = explanation

    async def assess(self, complaint: dict) -> StructuredAssessment:
        return StructuredAssessment(
            status="pending",
            completeness_score=None,
            missing_information=[],
            missing_documents=[],
            unclear_statements=[],
            clarification_questions=[],
            extracted_key_information={},
            explanation=self.explanation,
            jurisdiction_concern=None,
            confidence="unknown",
        )


class _JsonAssessmentProvider:
    name: str
    endpoint: str

    def __init__(
        self,
        api_key: str,
        model: str,
        timeout: float,
        max_retries: int,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.api_key = api_key
        self.model = model
        self.timeout = timeout
        self.max_retries = max_retries
        self.transport = transport

    def headers(self) -> dict[str, str]:
        raise NotImplementedError

    def request_body(self, complaint: dict) -> dict:
        raise NotImplementedError

    def response_text(self, body: dict) -> str:
        raise NotImplementedError

    async def assess(self, complaint: dict) -> StructuredAssessment:
        try:
            response_body = await self._request(complaint)
            text = self.response_text(response_body)
            return StructuredAssessment.model_validate_json(text)
        except ValidationError as exc:
            raise AssessmentProviderError(
                f"{self.name} returned an assessment that failed validation."
            ) from exc

    async def _request(self, complaint: dict) -> dict:
        request_body = self.request_body(complaint)
        last_error: Exception | None = None

        for attempt in range(self.max_retries + 1):
            try:
                async with httpx.AsyncClient(
                    timeout=self.timeout,
                    transport=self.transport,
                ) as client:
                    response = await client.post(
                        self.endpoint,
                        headers=self.headers(),
                        json=request_body,
                    )
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                last_error = exc
                if attempt < self.max_retries:
                    await asyncio.sleep(0.25 * (2**attempt))
                    continue
                raise AssessmentProviderError(
                    f"{self.name} could not be reached or timed out."
                ) from exc

            if response.status_code in {408, 429, 500, 502, 503, 504}:
                last_error = AssessmentProviderError(
                    f"{self.name} returned a temporary service error."
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(0.25 * (2**attempt))
                    continue
                raise last_error

            if not response.is_success:
                raise AssessmentProviderError(
                    f"{self.name} rejected the assessment request (HTTP {response.status_code})."
                )

            try:
                body = response.json()
            except ValueError as exc:
                raise AssessmentProviderError(
                    f"{self.name} returned an invalid response."
                ) from exc
            if not isinstance(body, dict):
                raise AssessmentProviderError(
                    f"{self.name} returned an invalid response."
                )
            return body

        raise AssessmentProviderError(
            f"{self.name} could not complete the assessment."
        ) from last_error


class OpenAIAssessmentProvider(_JsonAssessmentProvider):
    name = "openai"
    endpoint = "https://api.openai.com/v1/chat/completions"

    def headers(self) -> dict[str, str]:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
        }

    def request_body(self, complaint: dict) -> dict:
        schema = json.dumps(StructuredAssessment.model_json_schema())
        content = json.dumps(complaint, ensure_ascii=False)
        return {
            "model": self.model,
            "response_format": {"type": "json_object"},
            "messages": [
                {
                    "role": "system",
                    "content": (
                        "Assess the supplied complaint for completeness. Return only a "
                        "JSON object conforming to this schema: " + schema
                        + ". Do not decide liability, eligibility, or an institutional "
                        "outcome. Use status pending only when the assessment cannot be "
                        "made. State uncertainty in explanation and keep confidence "
                        "conservative."
                    ),
                },
                {"role": "user", "content": content},
            ],
        }

    def response_text(self, body: dict) -> str:
        try:
            text = body["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise AssessmentProviderError(
                "OpenAI returned no assessment content."
            ) from exc
        if not isinstance(text, str) or not text.strip():
            raise AssessmentProviderError("OpenAI returned no assessment content.")
        return text


class GeminiAssessmentProvider(_JsonAssessmentProvider):
    name = "gemini"

    def __init__(self, api_key: str, model: str, **kwargs) -> None:
        super().__init__(api_key=api_key, model=model, **kwargs)
        self.endpoint = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"{model}:generateContent"
        )

    def headers(self) -> dict[str, str]:
        return {
            "x-goog-api-key": self.api_key,
            "Content-Type": "application/json",
        }

    def request_body(self, complaint: dict) -> dict:
        schema = json.dumps(StructuredAssessment.model_json_schema())
        prompt = (
            "Assess this complaint for completeness and return only a JSON object "
            f"conforming to this schema: {schema}. Do not decide liability, eligibility, "
            "or an institutional outcome. State uncertainty and use conservative "
            "confidence. Complaint: "
            + json.dumps(complaint, ensure_ascii=False)
        )
        return {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json"},
        }

    def response_text(self, body: dict) -> str:
        try:
            text = body["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, TypeError) as exc:
            raise AssessmentProviderError(
                "Gemini returned no assessment content."
            ) from exc
        if not isinstance(text, str) or not text.strip():
            raise AssessmentProviderError("Gemini returned no assessment content.")
        return text


def get_assessment_provider(
    settings: Settings | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> AssessmentProvider:
    config = settings or get_settings()
    if not config.ai_external_processing_approved:
        return UnconfiguredAssessmentProvider(
            "External AI processing is disabled until it is explicitly approved."
        )

    provider = config.ai_provider.strip().lower()
    common = {
        "timeout": config.ai_request_timeout_seconds,
        "max_retries": config.ai_max_retries,
        "transport": transport,
    }
    if provider == "openai" and config.ai_api_key:
        return OpenAIAssessmentProvider(
            api_key=config.ai_api_key,
            model=config.ai_model or "gpt-4o-mini",
            **common,
        )
    if provider in {"gemini", "google"} and config.gemini_api_key:
        return GeminiAssessmentProvider(
            api_key=config.gemini_api_key,
            model=config.gemini_model,
            **common,
        )
    if provider in {"openai", "gemini", "google"}:
        return UnconfiguredAssessmentProvider(
            f"The configured {provider} assessment provider has no API key."
        )
    return UnconfiguredAssessmentProvider(
        "Set AI_PROVIDER to openai or gemini and configure its API key."
    )

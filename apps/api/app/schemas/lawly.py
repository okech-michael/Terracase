from typing import Literal

from pydantic import BaseModel, Field


class LawlyRequest(BaseModel):
    question: str = Field(min_length=8, max_length=10000)
    mode: Literal["chat", "intake_guidance", "workflow_draft"] = "chat"


class LawlyTriageResult(BaseModel):
    summary: str = Field(min_length=1, max_length=3000)
    facts_to_verify: list[str] = Field(default_factory=list, max_length=8)
    missing_information: list[str] = Field(default_factory=list, max_length=8)
    suggested_next_steps: list[str] = Field(default_factory=list, max_length=8)


class LawlyCitation(BaseModel):
    article: str
    title: str
    source_url: str


class LawlyResponse(BaseModel):
    assistant: str = "Lawly"
    answer: str
    draft: str | None = None
    citations: list[LawlyCitation]
    triage: LawlyTriageResult | None = None
    human_review_required: bool = True


class LawlyTriageResponse(BaseModel):
    id: str
    status: Literal["pending_review", "reviewed"]
    provider: str
    result: LawlyTriageResult
    citations: list[LawlyCitation]
    created_at: str
    reviewed_at: str | None

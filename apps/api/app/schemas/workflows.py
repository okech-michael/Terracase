from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


WorkflowType = Literal[
    "hearing_brief",
    "evidence_import",
    "mediation",
    "advocate_response",
    "assisted_intake",
    "public_awareness",
    "advocate_integrity",
    "good_standing",
    "tribunal_follow_up",
]


class WorkflowCreate(BaseModel):
    workflow_type: WorkflowType
    title: str = Field(min_length=5, max_length=255)
    details: str = Field(min_length=10, max_length=8000)
    case_reference: str | None = Field(default=None, max_length=50)
    scheduled_at: datetime | None = None
    generate_ai: bool = True
    ai_draft: str | None = Field(default=None, max_length=8000)


class WorkflowReview(BaseModel):
    decision: Literal["approve", "request_changes"]
    note: str | None = Field(default=None, max_length=2000)


class CaseAssignmentCreate(BaseModel):
    user_id: UUID
    role: Literal["investigator", "adr_officer", "advocate"]


class WorkflowResponse(BaseModel):
    id: str
    workflow_type: str
    case_reference: str | None
    title: str
    details: str
    ai_draft: str | None
    scheduled_at: datetime | None
    attachment_name: str | None
    status: str
    review_note: str | None = None
    created_at: datetime
    reviewed_at: datetime | None

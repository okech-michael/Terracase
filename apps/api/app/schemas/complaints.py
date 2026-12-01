from datetime import datetime
from decimal import Decimal
from pydantic import BaseModel, Field


class ComplaintCreate(BaseModel):
    title: str = Field(min_length=5, max_length=255)
    description: str = Field(min_length=30, max_length=10000)
    category: str = Field(min_length=2, max_length=100)
    advocate_name: str | None = Field(default=None, max_length=255)
    advocate_law_firm: str | None = Field(default=None, max_length=255)
    advocate_reference: str | None = Field(default=None, max_length=255)
    advocate_contact: str | None = Field(default=None, max_length=255)
    complainant_phone: str | None = Field(default=None, max_length=50)
    complainant_address: str | None = Field(default=None, max_length=2000)
    preferred_communication: str | None = Field(default=None, max_length=50)
    incident_date: datetime | None = None
    amount_involved: str | None = Field(default=None, max_length=100)
    claimed_amount: Decimal | None = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    claimed_currency: str = Field(default="KES", pattern=r"^[A-Z]{3}$")
    matter_reference: str | None = Field(default=None, max_length=255)
    other_parties: str | None = Field(default=None, max_length=2000)
    declaration_accepted: bool
    privacy_accepted: bool


class ComplaintResponse(BaseModel):
    id: str
    reference: str
    title: str
    category: str
    status: str
    completeness_status: str
    advocate_name: str | None
    incident_date: datetime | None
    amount_involved: str | None
    claimed_amount: Decimal | None = None
    claimed_currency: str = "KES"
    created_at: datetime
    updated_at: datetime
    case_reference: str | None = None


class ComplaintDetail(ComplaintResponse):
    description: str
    advocate_law_firm: str | None
    advocate_reference: str | None
    advocate_contact: str | None
    complainant_phone: str | None
    complainant_address: str | None
    preferred_communication: str | None
    matter_reference: str | None
    other_parties: str | None


class AssessmentResponse(BaseModel):
    id: str
    status: str
    completeness_score: int | None
    missing_information: list[str]
    missing_documents: list[str]
    unclear_statements: list[str]
    clarification_questions: list[str]
    extracted_key_information: dict
    explanation: str
    jurisdiction_concern: str | None
    confidence: str
    provider: str
    created_at: datetime


class ComplaintDraftAssessment(BaseModel):
    title: str | None = Field(default=None, max_length=255)
    description: str | None = Field(default=None, max_length=10000)
    category: str | None = Field(default=None, max_length=100)
    advocate_name: str | None = Field(default=None, max_length=255)
    incident_date: datetime | None = None
    amount_involved: str | None = Field(default=None, max_length=100)
    matter_reference: str | None = Field(default=None, max_length=255)
    other_parties: str | None = Field(default=None, max_length=2000)


class InformationRequestCreate(BaseModel):
    message: str = Field(min_length=10, max_length=5000)
    required_items: list[str] = Field(default_factory=list, max_length=30)


class ComplaintResponseCreate(BaseModel):
    request_id: str | None = None
    message: str = Field(min_length=10, max_length=5000)


class ReviewRequest(BaseModel):
    status: str
    note: str | None = Field(default=None, max_length=5000)
    jurisdiction_decision: str | None = Field(default=None, max_length=100)


class CaseResponse(BaseModel):
    id: str
    reference: str
    complaint_id: str
    status: str
    registered_at: datetime | None
    created_at: datetime

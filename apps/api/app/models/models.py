import enum
import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, RoleName, TimestampMixin, UUIDMixin


class ComplaintStatus(str, enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    INCOMPLETE = "incomplete"
    ASSESSMENT = "assessment"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    CLOSED = "closed"
    AWAITING_INFORMATION = "awaiting_information"
    REGISTRY_REVIEW = "registry_review"
    CASE_REGISTERED = "case_registered"
    OUT_OF_SCOPE = "out_of_scope"


class CaseStatus(str, enum.Enum):
    OPEN = "open"
    ASSIGNED = "assigned"
    INVESTIGATION = "investigation"
    ADR = "adr"
    RESOLVED = "resolved"
    CLOSED = "closed"


class Role(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "roles"
    name: Mapped[RoleName] = mapped_column(
        Enum(RoleName, name="role_name", values_callable=lambda enum: [item.value for item in enum]),
        unique=True,
        nullable=False,
    )
    description: Mapped[str | None] = mapped_column(String(255))
    users: Mapped[list["User"]] = relationship(back_populates="role")


class User(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "users"
    email: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    role_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("roles.id"), index=True, nullable=False)
    role: Mapped[Role] = relationship(back_populates="users")
    assignments: Mapped[list["CaseAssignment"]] = relationship(back_populates="user")
    __table_args__ = (UniqueConstraint("email", name="users_email_key"),)


class Complaint(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaints"
    reference: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[ComplaintStatus] = mapped_column(
        Enum(ComplaintStatus, name="complaint_status", values_callable=lambda enum: [item.value for item in enum]),
        default=ComplaintStatus.SUBMITTED,
        nullable=False,
    )
    complainant_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    advocate_name: Mapped[str | None] = mapped_column(String(255))
    advocate_law_firm: Mapped[str | None] = mapped_column(String(255))
    advocate_reference: Mapped[str | None] = mapped_column(String(255))
    advocate_contact: Mapped[str | None] = mapped_column(String(255))
    complainant_phone: Mapped[str | None] = mapped_column(String(50))
    complainant_address: Mapped[str | None] = mapped_column(Text)
    preferred_communication: Mapped[str | None] = mapped_column(String(50))
    incident_date: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    amount_involved: Mapped[str | None] = mapped_column(String(100))
    claimed_amount: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    claimed_currency: Mapped[str] = mapped_column(String(3), default="KES", server_default="KES", nullable=False)
    matter_reference: Mapped[str | None] = mapped_column(String(255))
    other_parties: Mapped[str | None] = mapped_column(Text)
    declaration_accepted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    privacy_accepted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    completeness_status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    complainant: Mapped[User] = relationship(foreign_keys=[complainant_id])
    case: Mapped["Case | None"] = relationship(back_populates="complaint", uselist=False)
    documents: Mapped[list["Document"]] = relationship(back_populates="complaint")
    assessments: Mapped[list["ComplaintAssessment"]] = relationship(back_populates="complaint")
    information_requests: Mapped[list["ComplaintInformationRequest"]] = relationship(back_populates="complaint")
    responses: Mapped[list["ComplaintResponse"]] = relationship(back_populates="complaint")
    status_history: Mapped[list["ComplaintStatusHistory"]] = relationship(back_populates="complaint")
    __table_args__ = (
        UniqueConstraint("reference", name="complaints_reference_key"),
        Index("ix_complaints_status_created", "status", "created_at"),
    )


class Case(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "cases"
    reference: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id"), unique=True, nullable=False)
    status: Mapped[CaseStatus] = mapped_column(
        Enum(CaseStatus, name="case_status", values_callable=lambda enum: [item.value for item in enum]),
        default=CaseStatus.OPEN,
        nullable=False,
    )
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    registered_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    registered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    priority: Mapped[str] = mapped_column(String(30), default="normal", server_default="normal", nullable=False)
    category: Mapped[str | None] = mapped_column(String(100))
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    complaint: Mapped[Complaint] = relationship(back_populates="case")
    assignments: Mapped[list["CaseAssignment"]] = relationship(back_populates="case")
    activities: Mapped[list["CaseActivity"]] = relationship(back_populates="case")
    __table_args__ = (
        UniqueConstraint("reference", name="cases_reference_key"),
        Index("ix_cases_status_deadline", "status", "deadline"),
    )


class CaseAssignment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_assignments"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id"), index=True, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    role_at_assignment: Mapped[RoleName] = mapped_column(
        Enum(RoleName, name="role_name", values_callable=lambda enum: [item.value for item in enum]),
        nullable=False,
    )
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    case: Mapped[Case] = relationship(back_populates="assignments")
    user: Mapped[User] = relationship(back_populates="assignments")
    __table_args__ = (UniqueConstraint("case_id", "user_id", name="uq_case_assignment"),)


class Document(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "documents"
    complaint_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("complaints.id"), index=True)
    case_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("cases.id"), index=True)
    file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(String(1024), nullable=False)
    content_type: Mapped[str] = mapped_column(String(127), nullable=False)
    file_size: Mapped[int] = mapped_column(Integer, nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    processing_status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    uploaded_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    version: Mapped[int] = mapped_column(Integer, default=1, server_default="1", nullable=False)
    malware_scan_status: Mapped[str] = mapped_column(String(30), default="pending", server_default="pending", nullable=False)
    extraction_status: Mapped[str] = mapped_column(String(30), default="pending", server_default="pending", nullable=False)
    extracted_text: Mapped[str | None] = mapped_column(Text)
    extracted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    complaint: Mapped[Complaint | None] = relationship(back_populates="documents")


class CaseActivity(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_activities"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id"), index=True, nullable=False)
    actor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    activity_type: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    case: Mapped[Case] = relationship(back_populates="activities")


class Notification(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "notifications"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(String(30), nullable=False)
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    delivery_status: Mapped[str] = mapped_column(String(30), default="delivered", server_default="delivered", nullable=False)
    delivery_attempts: Mapped[int] = mapped_column(Integer, default=0, server_default="0", nullable=False)
    last_error: Mapped[str | None] = mapped_column(String(500))


class AuditLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "audit_logs"
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(100))
    ip_address: Mapped[str | None] = mapped_column(String(45))
    metadata_json: Mapped[str | None] = mapped_column(Text)
    request_id: Mapped[str | None] = mapped_column(String(100), index=True)
    previous_values: Mapped[str | None] = mapped_column(Text)
    new_values: Mapped[str | None] = mapped_column(Text)


class WorkflowRecord(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "workflow_records"
    created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    workflow_type: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    case_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("cases.id"), index=True)
    case_reference: Mapped[str | None] = mapped_column(String(50), index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False)
    ai_draft: Mapped[str | None] = mapped_column(Text)
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    attachment_key: Mapped[str | None] = mapped_column(String(1024))
    attachment_name: Mapped[str | None] = mapped_column(String(255))
    attachment_content_type: Mapped[str | None] = mapped_column(String(127))
    attachment_size: Mapped[int | None] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(30), default="pending_review", nullable=False)
    review_note: Mapped[str | None] = mapped_column(Text)
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class AuthSession(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "auth_sessions"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    replaced_by_hash: Mapped[str | None] = mapped_column(String(64))
    __table_args__ = (
        UniqueConstraint("token_hash", name="auth_sessions_token_hash_key"),
        Index("ix_auth_sessions_token_hash", "token_hash", unique=True),
    )


class PasswordResetToken(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "password_reset_tokens"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint("token_hash", name="password_reset_tokens_token_hash_key"),
        Index("ix_password_reset_tokens_token_hash", "token_hash", unique=True),
    )


class ComplaintAssessment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaint_assessments"
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(40), nullable=False)
    completeness_score: Mapped[int | None] = mapped_column(Integer)
    missing_information: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    missing_documents: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    unclear_statements: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    clarification_questions: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    extracted_key_information: Mapped[str] = mapped_column(Text, default="{}", nullable=False)
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    jurisdiction_concern: Mapped[str | None] = mapped_column(Text)
    confidence: Mapped[str] = mapped_column(String(20), default="unknown", nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    complaint: Mapped[Complaint] = relationship(back_populates="assessments")
    __table_args__ = (Index("ix_complaint_assessment_status", "complaint_id", "status"),)


class ComplaintInformationRequest(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaint_information_requests"
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    requested_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    required_items: Mapped[str] = mapped_column(Text, default="[]", nullable=False)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    complaint: Mapped[Complaint] = relationship(back_populates="information_requests")


class ComplaintResponse(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaint_responses"
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    submitted_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    request_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("complaint_information_requests.id", ondelete="SET NULL"), index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    complaint: Mapped[Complaint] = relationship(back_populates="responses")


class ComplaintStatusHistory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaint_status_history"
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    from_status: Mapped[str | None] = mapped_column(String(40))
    to_status: Mapped[str] = mapped_column(String(40), nullable=False)
    note: Mapped[str | None] = mapped_column(Text)
    complaint: Mapped[Complaint] = relationship(back_populates="status_history")


class CaseAssignmentHistory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_assignment_history"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    actor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    from_user_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    to_user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)


class CaseStatusHistory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_status_history"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    actor_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    from_status: Mapped[str | None] = mapped_column(String(40))
    to_status: Mapped[str] = mapped_column(String(40), nullable=False)
    reason: Mapped[str | None] = mapped_column(Text)


class CaseTask(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_tasks"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    assigned_to_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(30), default="open", nullable=False)
    due_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class InvestigationNote(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "investigation_notes"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    author_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    body: Mapped[str] = mapped_column(Text, nullable=False)
    visibility: Mapped[str] = mapped_column(String(30), default="internal", nullable=False)


class EvidenceObservation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "evidence_observations"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    document_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("documents.id", ondelete="SET NULL"), index=True)
    author_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    observation: Mapped[str] = mapped_column(Text, nullable=False)
    verified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)


class AdvocateCaseAccess(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "advocate_case_access"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    granted_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    __table_args__ = (UniqueConstraint("case_id", "user_id", name="uq_advocate_case_access"),)


class CaseBriefing(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_briefings"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="draft", nullable=False)
    approved_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    approved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    __table_args__ = (UniqueConstraint("case_id", "version", name="uq_case_briefing_version"),)


class AudioBriefing(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "audio_briefings"
    briefing_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("case_briefings.id", ondelete="CASCADE"), index=True, nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    storage_key: Mapped[str | None] = mapped_column(String(1024))
    status: Mapped[str] = mapped_column(String(30), default="pending", nullable=False)
    error_message: Mapped[str | None] = mapped_column(String(500))
    duration_seconds: Mapped[int | None] = mapped_column(Integer)
    __table_args__ = (UniqueConstraint("briefing_id", name="uq_audio_briefing_per_version"),)


class ADRReferral(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "adr_referrals"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), unique=True, nullable=False)
    referred_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    assigned_officer_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[str] = mapped_column(String(30), default="referred", nullable=False)
    eligibility_reason: Mapped[str] = mapped_column(Text, nullable=False)
    outcome: Mapped[str | None] = mapped_column(String(40))
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ADRSession(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "adr_sessions"
    referral_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("adr_referrals.id", ondelete="CASCADE"), index=True, nullable=False)
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    location: Mapped[str | None] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(30), default="scheduled", nullable=False)
    confidential_record: Mapped[str | None] = mapped_column(Text)


class SettlementAgreement(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "settlement_agreements"
    referral_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("adr_referrals.id", ondelete="CASCADE"), index=True, nullable=False)
    created_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="KES", nullable=False)
    terms: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="proposed", nullable=False)
    complainant_accepted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    advocate_accepted: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    __table_args__ = (CheckConstraint("amount >= 0", name="ck_settlement_amount_nonnegative"),)


class FinancialObligation(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "financial_obligations"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    agreement_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("settlement_agreements.id", ondelete="SET NULL"), index=True)
    obligation_type: Mapped[str] = mapped_column(String(30), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="KES", nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="open", nullable=False)
    __table_args__ = (
        CheckConstraint("amount >= 0", name="ck_obligation_amount_nonnegative"),
        UniqueConstraint("agreement_id", name="uq_financial_obligation_agreement"),
    )


class Instalment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "instalments"
    obligation_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("financial_obligations.id", ondelete="CASCADE"), index=True, nullable=False)
    due_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="due", nullable=False)
    __table_args__ = (CheckConstraint("amount > 0", name="ck_instalment_amount_positive"),)


class FinancialTransaction(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "financial_transactions"
    obligation_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("financial_obligations.id", ondelete="SET NULL"), index=True)
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    recorded_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    transaction_reference: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(14, 2), nullable=False)
    currency: Mapped[str] = mapped_column(String(3), default="KES", nullable=False)
    transaction_type: Mapped[str] = mapped_column(String(30), nullable=False)
    channel: Mapped[str] = mapped_column(String(30), nullable=False)
    transaction_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="recorded", nullable=False)
    idempotency_key: Mapped[str | None] = mapped_column(String(120), unique=True)
    notes: Mapped[str | None] = mapped_column(Text)
    __table_args__ = (CheckConstraint("amount > 0", name="ck_transaction_amount_positive"),)


class ComplaintAiTriage(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaint_ai_triage"
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id", ondelete="CASCADE"), index=True, nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    result_json: Mapped[str | None] = mapped_column(Text)
    error_message: Mapped[str | None] = mapped_column(String(500))
    reviewed_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class DocumentProcessingJob(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "document_processing_jobs"
    document_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("documents.id", ondelete="CASCADE"), index=True, nullable=False)
    operation: Mapped[str] = mapped_column(String(30), nullable=False)
    provider: Mapped[str] = mapped_column(String(50), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="queued", nullable=False)
    error_message: Mapped[str | None] = mapped_column(String(500))
    idempotency_key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)


class ReconciliationRecord(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "reconciliation_records"
    transaction_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("financial_transactions.id", ondelete="CASCADE"), index=True, nullable=False)
    reconciled_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    external_reference: Mapped[str | None] = mapped_column(String(120))
    note: Mapped[str | None] = mapped_column(Text)


class AdvocateResponseRecord(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "advocate_responses"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id", ondelete="CASCADE"), index=True, nullable=False)
    advocate_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    submitted_by_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), nullable=False)
    response_text: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="submitted", nullable=False)


class SystemSetting(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "system_settings"
    key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    value: Mapped[str] = mapped_column(Text, nullable=False)
    updated_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"))


class BackgroundJob(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "background_jobs"
    task_type: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    entity_type: Mapped[str] = mapped_column(String(50), nullable=False)
    entity_id: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="queued", nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[str | None] = mapped_column(String(500))
    idempotency_key: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)


class ComplaintCategory(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaint_categories"
    name: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

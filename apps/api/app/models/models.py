import enum
import uuid
from datetime import datetime

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Index, Integer, String, Text, UniqueConstraint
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
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    role_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("roles.id"), index=True, nullable=False)
    role: Mapped[Role] = relationship(back_populates="users")
    assignments: Mapped[list["CaseAssignment"]] = relationship(back_populates="user")


class Complaint(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "complaints"
    reference: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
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
    __table_args__ = (Index("ix_complaints_status_created", "status", "created_at"),)


class Case(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "cases"
    reference: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    complaint_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("complaints.id"), unique=True, nullable=False)
    status: Mapped[CaseStatus] = mapped_column(
        Enum(CaseStatus, name="case_status", values_callable=lambda enum: [item.value for item in enum]),
        default=CaseStatus.OPEN,
        nullable=False,
    )
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    registered_by_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    registered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    complaint: Mapped[Complaint] = relationship(back_populates="case")
    assignments: Mapped[list["CaseAssignment"]] = relationship(back_populates="case")
    activities: Mapped[list["CaseActivity"]] = relationship(back_populates="case")
    __table_args__ = (Index("ix_cases_status_deadline", "status", "deadline"),)


class CaseAssignment(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "case_assignments"
    case_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cases.id"), index=True, nullable=False)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True, nullable=False)
    role_at_assignment: Mapped[RoleName] = mapped_column(
        Enum(RoleName, name="assignment_role", values_callable=lambda enum: [item.value for item in enum]),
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


class AuditLog(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "audit_logs"
    actor_id: Mapped[uuid.UUID | None] = mapped_column(ForeignKey("users.id"), index=True)
    action: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_type: Mapped[str] = mapped_column(String(100), nullable=False)
    resource_id: Mapped[str | None] = mapped_column(String(100))
    ip_address: Mapped[str | None] = mapped_column(String(45))
    metadata_json: Mapped[str | None] = mapped_column(Text)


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
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    revoked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    replaced_by_hash: Mapped[str | None] = mapped_column(String(64))


class PasswordResetToken(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "password_reset_tokens"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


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

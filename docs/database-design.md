# Database design

The current data layer uses SQLAlchemy 2 async models, UUID identifiers, timestamps, relational foreign keys, indexes and Alembic migrations. PostgreSQL is the intended runtime database; SQLite is configured for automated tests. The definitive schema is the models and migrations under `apps/api`, not this overview.

## Entity groups observed in the models

- **Identity:** `Role`, `User`, `AuthSession`, `PasswordResetToken`.
- **Complaint intake:** `Complaint`, `ComplaintCategory`, `ComplaintAssessment`, `ComplaintInformationRequest`, `ComplaintResponse`, `ComplaintStatusHistory`, `Document`.
- **Casework:** `Case`, `CaseAssignment`, `CaseAssignmentHistory`, `CaseStatusHistory`, `CaseActivity`, `CaseTask`.
- **Investigation:** `InvestigationNote`, `EvidenceObservation`, `CaseBriefing`, `AudioBriefing`.
- **Advocate:** `AdvocateCaseAccess`, `AdvocateResponseRecord`.
- **ADR and finance:** `ADRReferral`, `ADRSession`, `SettlementAgreement`, `FinancialObligation`, `Instalment`, `FinancialTransaction`, `ReconciliationRecord`.
- **Operations:** `Notification`, `AuditLog`, `BackgroundJob`, `DocumentProcessingJob`, `ComplaintAiTriage`, `SystemSetting`.

Exact columns, enum values, constraints and migration dependencies should be read from `apps/api/app/models/models.py` and `apps/api/migrations/versions/`.

## Integrity and evolution

Schema changes require an Alembic migration. Do not edit an already-applied migration to alter deployed schema history. Verify upgrades from the supported starting revision and test the backend behavior against PostgreSQL as well as SQLite where database semantics differ.

The audit identifies invariants that are not fully enforced, including one active investigator per case and one accepted settlement obligation per referral. Route-level checks alone may not protect against concurrent requests; add appropriate database constraints/locking and concurrency tests where the approved business rule requires it.

Financial amounts use decimal-compatible values and currency codes; preserve precision and never aggregate unlike currencies. Transactions are manual records in the current implementation, not processor-confirmed payments.

## Data access and privacy

Foreign keys do not provide authorization. Every endpoint and file download must check role and record ownership/assignment. Keep public-safe complaint progress distinct from internal status history and notes. Minimize sensitive fields in logs, notifications and audit metadata.

See [architecture](architecture.md), [API documentation](api-documentation.md) and [security](security.md).

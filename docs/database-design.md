# Database Design

The initial schema contains:

- Role, User
- Complaint
- Case, CaseAssignment
- Document
- CaseActivity
- Notification
- AuditLog

UUID primary keys, foreign keys, uniqueness constraints, indexes, and timestamps are used. Financial, evidence, and semantic search modules should be added only when their workflows are implemented.

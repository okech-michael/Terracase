# TerraCase Architecture

TerraCase uses a two-application monorepo. The Next.js frontend communicates with a versioned FastAPI REST API. PostgreSQL is the primary persistent store. Redis is reserved for caching and future Celery coordination.

Database access uses SQLAlchemy 2 async sessions. Business modules should depend on schemas and services rather than exposing ORM models directly through routes.

Authentication uses Argon2 password verification and signed JWT access tokens. RBAC is enforced by route dependencies based on role claims. Production deployments must use a secret manager or environment-provided secret rather than the default example value.

## Authentication architecture

Public registration creates complainant accounts only. Institutional roles must be assigned through an administrator route or the secure bootstrap command.

Access tokens expire quickly and are sent by the frontend in the Authorization header. Refresh tokens use HttpOnly, SameSite=strict cookies, are stored only as SHA-256 hashes, expire after a configured period, rotate after use, and are revoked on logout or password change.

## Complaint workflow

Complaint records, documents, assessments, information requests, responses, status history and formal cases are separate entities. Complainant endpoints verify record ownership. Registry endpoints require registry-officer or administrator roles.

Document uploads are written to the configured local storage root and referenced by private storage keys. A provider-specific S3 adapter can replace local storage without changing route logic.

AI assessment uses a provider abstraction. With no authorised AI configuration, assessments are persisted as `pending` and clearly identified as unconfigured. AI output is structured through Pydantic and can never independently register or reject a complaint.

Email delivery uses a provider abstraction. With no approved provider configuration, notification delivery remains pending or failed and workflow operations continue.

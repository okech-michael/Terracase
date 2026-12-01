# TerraCase Architecture

TerraCase uses a two-application monorepo. The Next.js frontend communicates with a versioned FastAPI REST API. PostgreSQL is the primary persistent store. Redis is reserved for caching and future Celery coordination.

Database access uses SQLAlchemy 2 async sessions. Business modules should depend on schemas and services rather than exposing ORM models directly through routes.

Authentication uses Argon2 password verification and signed JWT access tokens. RBAC is enforced by route dependencies based on role claims. Production deployments must use a secret manager or environment-provided secret rather than the default example value.

## Authentication architecture

Public registration creates complainant accounts only. Institutional roles must be assigned through an administrator route or the secure bootstrap command.

Access tokens expire quickly and are sent by the frontend in the Authorization header. Refresh tokens use HttpOnly, SameSite=strict cookies, are stored only as SHA-256 hashes, expire after a configured period, rotate after use, and are revoked on logout or password change.

# TerraCase Architecture

TerraCase uses a two-application monorepo. The Next.js frontend communicates with a versioned FastAPI REST API. PostgreSQL is the primary persistent store. Redis is reserved for caching and future Celery coordination.

Database access uses SQLAlchemy 2 async sessions. Business modules should depend on schemas and services rather than exposing ORM models directly through routes.

Authentication uses Argon2 password verification and signed JWT access tokens. RBAC is enforced by route dependencies based on role claims. Production deployments must use a secret manager or environment-provided secret rather than the default example value.

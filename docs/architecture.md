# TerraCase architecture

## System context

TerraCase is a monorepo with a Next.js web application and a versioned FastAPI backend. The browser sends JSON REST requests to `/api/v1`. The API uses async SQLAlchemy sessions for PostgreSQL and stores uploaded documents through a local storage service.

```mermaid
flowchart LR
    Browser[Browser] --> Web[Next.js App Router<br/>role-aware workspaces]
    Web -->|JSON + bearer access token| API[FastAPI<br/>/api/v1]
    Web -->|HttpOnly refresh cookie| API
    API --> Auth[Authentication, RBAC<br/>and route dependencies]
    API --> Services[Domain routes and services]
    Services --> ORM[SQLAlchemy async]
    ORM --> DB[(PostgreSQL)]
    Services --> LocalFiles[Configured local document storage]
    API -. future integration; not operational .-> External[AI, OCR, TTS, email, payments, object storage]
    API -. configured but no consumer .-> Redis[(Redis)]
```

## Repository components

- `apps/web`: Next.js App Router, React, TypeScript, shared API client, auth provider, role-specific route guards and workspace components.
- `apps/api/app/api/routes`: FastAPI endpoint modules for auth, complaints, registry, cases, investigations, ADR, finance, advocates, notifications, reports, administration and health.
- `apps/api/app/core`: configuration, database session, RBAC, security and authentication rate limiting.
- `apps/api/app/models`: SQLAlchemy entities.
- `apps/api/app/schemas`: Pydantic API contracts.
- `apps/api/app/services`: local storage, provider interfaces and shared domain helpers.
- `apps/api/migrations`: Alembic schema history.
- `apps/api/tests`: pytest suite.
- `docs`: technical documentation, roadmap and audit.

## API and persistence

The API is created in `apps/api/app/main.py`; routers share the configured version prefix. Route modules use FastAPI dependencies to load the actor and check role, ownership or assignment where implemented. SQLAlchemy's async engine/session is configured in `app/core/database.py`; migrations are managed with Alembic. PostgreSQL is the intended runtime database, and SQLite is configured for tests.

The project separates ORM entities, Pydantic schemas and route/service logic, but domain logic still resides in route modules and response contracts/pagination are not uniform. OpenAPI bearer security metadata and consistent operation response schemas should be improved.

## Authentication

Public registration creates complainant accounts. Access tokens are signed JWT bearer tokens. Refresh sessions are persisted as hashes, rotated on refresh and delivered in an HttpOnly, SameSite-strict cookie. Passwords use Argon2 hashing. Institutional roles are assigned through privileged account operations or the bootstrap script.

The audit reports unresolved lifecycle issues, including reset-token delivery and logout cookie clearing. See [security](security.md).

## Complaint, case and access model

Complaint intake, documents, assessment records, information requests, complainant responses and status history are separate records. A formal case is associated with a complaint. Cases have assignments, activities/status history, tasks, investigation notes, evidence observations, briefings, ADR referrals and financial records.

Role-based route protection must be combined with object-level ownership and assignment authorization. The current implementation is partial: the audit identifies a complainant-facing internal-note exposure, broad finance authorization and incomplete advocate/ADR data access. Do not treat frontend role guards as authorization.

## Documents and background work

Document bytes are stored under the configured local storage root and referenced by private storage keys. UTF-8 `text/plain` extraction is available. PDF/image OCR, malware scanning, cloud object storage, secure preview and processing retries are not implemented.

Redis is configured and included in Compose, but the API does not connect it to a task broker or worker. Background-job and audio-job records do not imply execution. AI, email, TTS, payment and external storage provider settings are configuration only; adapters and end-to-end integrations are not operational.

## Runtime topology

`docker-compose.yml` currently defines PostgreSQL, Redis and the API. The frontend is started separately using the npm workspace scripts. Compose does not define a web container or an executing worker.

For local commands and environment variables, see [developer setup](developer-setup.md). For persisted entities, see [database design](database-design.md).

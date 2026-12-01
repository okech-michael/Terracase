# TerraCase

TerraCase is an institutional complaint management and investigation platform foundation for TerraSept Solutions.

## Technology

- Next.js 16 App Router, React 19, TypeScript
- FastAPI, Pydantic, SQLAlchemy 2, Alembic
- PostgreSQL 16 and Redis 7
- Docker Compose for local infrastructure
- Argon2 password hashing and JWT role claims

## Workspace

```text
apps/web/       Next.js application
apps/api/       FastAPI application
infrastructure/ Docker and operational scripts
docs/           Architecture and development records
```

## Prerequisites

- Node.js 20 or newer
- Python 3.12 recommended
- PostgreSQL 16 (or Docker with Docker Compose)
- Redis 7

## Quick start

1. Copy `.env.example` to `.env` and replace the development JWT secret.
2. Start infrastructure: `docker compose up -d postgres redis`
3. Configure and run the API:
   ```powershell
   cd apps/api
   python -m venv .venv
   .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   uvicorn app.main:app --reload --port 8000
   ```
4. In another terminal, install and run the web application:
   ```powershell
   npm install
   npm run dev:web
   ```

## API

- Swagger UI: <http://localhost:8000/docs>
- Health: <http://localhost:8000/api/v1/health>
- Frontend health view: <http://localhost:3000/api-health>

## Tests

```powershell
cd apps/api
.venv\Scripts\Activate.ps1
pytest -q
```

## Current status

The backend includes credential authentication and refresh-session rotation; complaint intake and registry review; local document storage and UTF-8 text extraction; case assignment, status history, investigation records, and tasks; ADR referrals and consent; financial obligations, idempotent transactions, and reconciliation; in-app notifications; reports; audit records; and administration endpoints.

Lawly provides authenticated constitutional Q&A, complaint-intake guidance, editable workflow drafts, and registry-only advisory triage when an OpenAI provider and server-side API key are configured. Open it from the workspace sidebar or the Lawly card on each role dashboard. Administrators can check provider configuration in the Administration dashboard. Its prompts are not persisted; common contact and identity patterns are redacted before provider calls, but redaction is not guaranteed. Do not send confidential records to an external provider until the required privacy, transfer, and processor approvals are complete. Lawly never decides a complaint or files/approves drafts.

OCR, text-to-speech, email, payments, object storage, and background-job execution are not operational integrations. PDF/image OCR is unavailable; audio jobs are not executed by a worker. Provider settings alone do not indicate that an integration is ready. No sample institutional records are included.

To enable Lawly locally, set `AI_PROVIDER=openai` and `AI_API_KEY` in the API server's `.env`, then restart the API; keep the key server-side and never expose it through a `NEXT_PUBLIC_` variable. `AI_MODEL` is optional and defaults to `gpt-4o-mini`. Without this configuration, the Lawly page is still available but requests return a clear service-unavailable message.

## Authentication

Authentication endpoints:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/demo` (local development only)
- `GET /api/v1/auth/me`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `POST /api/v1/auth/password/change`
- `POST /api/v1/auth/password/forgot`
- `POST /api/v1/auth/password/reset`
- `GET /api/v1/auth/users`
- `PATCH /api/v1/auth/users/{user_id}`

Refresh sessions use HttpOnly, strict-SameSite cookies. Access tokens are short-lived bearer tokens. Refresh tokens are stored only as SHA-256 hashes and are rotated on use.

Create the first administrator securely with:

```powershell
cd apps/api
.\.venv\Scripts\python.exe -m app.scripts.bootstrap_admin
```

The command prompts for credentials and never accepts or writes a plaintext administrator password in source code or command arguments.

### Local demo access

The sign-in page offers passwordless test workspaces when the web app is running
in development mode. The API also requires `APP_ENV=development` and
`DEMO_AUTH_ENABLED=true`. Demo accounts cannot access administrator functions,
and demo access must not be enabled against production or real-record databases.

## ACC professional workflows

The professional work queue supports hearing briefs, assigned-case evidence
imports, mediation proposals, advocate responses, assisted intake, public
awareness material, advocate-integrity information, good-standing requests, and
tribunal follow-up. Case-bound actions require an assignment. AI-assisted text
is optional, advisory, and remains a draft for human review; it is not filed or
approved automatically.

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
2. Start infrastructure and local inference: `docker compose up -d postgres redis ollama`
   Then download the model once: `docker compose exec ollama ollama pull llama3.2:3b`
3. Configure and run the API:
   ```powershell
   cd apps/api
   python -m venv .venv
   .venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   python -m alembic upgrade head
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

Lawly provides authenticated constitutional Q&A, complaint-intake guidance, editable workflow drafts, and registry-only advisory triage. It can use the local Ollama model or OpenAI; Ollama model files persist in the `ollama_data` Docker volume after the initial download. Docker Compose enables Flash Attention with a quantized KV cache and Lawly uses a 2K context to reduce local inference memory use. Prompts are not persisted by Lawly; common contact and identity patterns are redacted before provider calls, but redaction is not guaranteed. Do not enter confidential records or identifying details. Lawly never decides a complaint or files/approves drafts.

OCR, text-to-speech, email, payments, object storage, and background-job execution are not operational integrations. PDF/image OCR is unavailable; audio jobs are not executed by a worker. Provider settings alone do not indicate that an integration is ready. No sample institutional records are included.

For local Lawly, set `LAWLY_PROVIDER=ollama`, `LAWLY_MODEL=llama3.2:3b`, and `LAWLY_BASE_URL=http://localhost:11434` in the API server's `.env`; keep the Ollama service running and restart the API after changing settings. Docker Compose configures its API container to use `http://ollama:11434`. The initial model pull needs an internet connection; once downloaded, inference runs locally. To use OpenAI instead, set `LAWLY_PROVIDER=openai`, `AI_API_KEY`, and optionally `LAWLY_MODEL` (defaults to `gpt-4o-mini`). Keep API keys server-side and never expose them through a `NEXT_PUBLIC_` variable. Administrators can check the configured Lawly provider in the Administration dashboard; provider configuration does not guarantee the model server is running.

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

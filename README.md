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

## AI assistance

Complaint intake checks and registry triage use the configured AI provider as an
advisory assistant; they do not submit complaints or make registry decisions.
Lawly is a role-aware assistant grounded in curated paraphrases of relevant
articles from the Constitution of Kenya 2010, with links to the
[Kenya Law Reform Commission source](https://klrc.go.ke/index.php/constitution-of-kenya).
It is not a fine-tuned legal model and its guidance is not legal advice. The
example configuration selects OpenAI's `gpt-4o-mini`. Set `AI_API_KEY` in the
root `.env` file to enable AI requests. Submitted prompts and complaint text
sent for assessment are processed by the configured provider, so confirm that
data handling is approved for your deployment before using real case records.
Without a key, the app reports that AI is unconfigured rather than presenting
simulated AI results.

## Tests

```powershell
cd apps/api
.venv\Scripts\Activate.ps1
pytest -q
```

## Current status

The foundation includes the initial project structure, PostgreSQL/Redis configuration, SQLAlchemy models, an Alembic migration, health endpoints, role/JWT foundations, a professional frontend shell, and API integration utilities. OpenAI-backed complaint-draft assessment and registry triage are available when configured.

Several operational workflows, including AI document review and mediation scheduling, remain pending implementation. No sample institutional records are included.

## Authentication

Authentication endpoints:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/demo` (local demo only)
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

### Local passwordless demo access

The sign-in page offers passwordless access to named test workspaces during local development. Demo access is enabled by default for local development, including when running the API outside Docker Compose; set `DEMO_AUTH_ENABLED=false` in the root `.env` to turn it off. The API only allows demo sign-in when `APP_ENV=development`, and the web app shows the role picker in development mode. Demo accounts use reserved `@example.com` addresses, cannot access the administrator role, and use short-lived access tokens without refresh sessions. Do not enable this feature against a production or real-record database.

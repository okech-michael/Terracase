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

The foundation includes the initial project structure, PostgreSQL/Redis configuration, SQLAlchemy models, an Alembic migration, health endpoints, role/JWT foundations, a professional frontend shell, and API integration utilities.

Credential login, complaint workflows, document storage, notifications, and AI integrations are explicitly pending implementation. No sample institutional records are included.

## Authentication

Authentication endpoints:

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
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

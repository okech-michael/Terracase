# Developer setup

This guide covers the current local development setup. It does not describe a production deployment.

## Prerequisites

- Git.
- Node.js supported by the installed Next.js and ESLint packages. ESLint 10 requires Node.js `^20.19`, `^22.13` or `>=24`.
- Python 3.12 recommended for the API.
- Docker Desktop/Engine with Compose, or separately managed PostgreSQL 16 and Redis 7.

## Clone and configure

```bash
git clone https://github.com/okech-michael/Terracase.git
cd Terracase
cp .env.example .env
```

On Windows PowerShell use `Copy-Item .env.example .env`. The example values are for development. Replace the placeholder JWT secret for any non-development use; do not commit `.env` or real credentials.

`NEXT_PUBLIC_API_URL` controls the browser's API origin. The API reads settings through Pydantic Settings and `.env`; the database defaults to PostgreSQL at `localhost:5432`, while tests can use `TEST_DATABASE_URL` with SQLite.

## Start database and cache

```bash
docker compose up -d postgres redis
```

Compose exposes PostgreSQL and Redis on local ports. Its database credentials are not production credentials. Redis is currently configured but no worker consumes jobs.

## Run the API

Windows PowerShell:

```powershell
cd apps/api
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

macOS/Linux:

```bash
cd apps/api
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

The API uses `DATABASE_URL` for migration/runtime connections. `TEST_DATABASE_URL` is used by test configuration. To create the first administrator, run `python -m app.scripts.bootstrap_admin` from `apps/api`; it prompts interactively for credentials.

## Run the web app

From the repository root, in a separate terminal:

```bash
npm install
npm run dev:web
```

The UI is at <http://localhost:3000>. The API is at <http://localhost:8000>; Swagger UI is `/docs`, ReDoc is `/redoc`, and health is `/api/v1/health`.

## Commands

From the repository root:

| Command | Purpose |
|---|---|
| `npm run dev:web` | Start Next.js development server |
| `npm run build:web` | Build frontend for production |
| `npm run lint:web` | ESLint on frontend source |
| `npm run typecheck:web` | TypeScript check |
| `npm test` | Node built-in frontend unit tests |

With the API virtual environment active and current directory `apps/api`:

| Command | Purpose |
|---|---|
| `pytest -q` | Backend tests |
| `alembic upgrade head` | Apply database migrations |
| `alembic check` | Check model/schema drift where supported |

Automated browser end-to-end testing is not currently configured. A local page working does not verify permissions or the complete API lifecycle.

## Environment variables

See [.env.example](../.env.example) for the canonical names and local examples.

| Variable | Purpose |
|---|---|
| `APP_NAME`, `APP_ENV`, `API_V1_PREFIX` | Application identity, mode and API base |
| `DATABASE_URL`, `TEST_DATABASE_URL` | Runtime and test database connections |
| `REDIS_URL` | Future job/cache integration; not currently consumed by a worker |
| `JWT_SECRET_KEY`, `JWT_ALGORITHM` | Access-token signing; use a strong secret outside local development |
| `ACCESS_TOKEN_EXPIRE_MINUTES`, `REFRESH_TOKEN_EXPIRE_DAYS`, `PASSWORD_RESET_EXPIRE_MINUTES` | Token/session expiry configuration |
| `AUTH_COOKIE_NAME`, `AUTH_COOKIE_SECURE` | Refresh cookie settings; production HTTPS requires Secure cookies |
| `APP_CORS_ORIGINS` | Allowed browser origins |
| `NEXT_PUBLIC_API_URL` | Browser-visible backend URL |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` | OpenAI assessment provider and model configuration |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini assessment provider and model configuration |
| `AI_EXTERNAL_PROCESSING_APPROVED` | Explicit opt-in for sending complaint fields to an external AI provider; defaults to `false` |
| `AI_REQUEST_TIMEOUT_SECONDS`, `AI_MAX_RETRIES` | Bounded provider request timeout and retry count |
| `DOCUMENT_STORAGE_ROOT`, `storage_provider`, `ocr_provider`, `tts_provider`, `payment_provider`, `email_provider` | Storage and integration settings; configuration does not prove service readiness |

Put provider credentials in the ignored `apps/api/.env`, not in `.env.example`. Do not enable external processing until institutional approval and privacy review are complete. Use synthetic complaint data in tests; the provider tests mock HTTP and do not call external services.
Do not paste secrets into issues, pull requests, screenshots or logs. `.env.example` contains placeholders and local-only sample credentials; replace them for real environments.

# TerraCase

TerraCase is an AI-assisted complaints management and investigation platform developed by **TerraSept Solutions** for the Advocates Complaints Commission (ACC), Kenya. It is intended to connect complaint intake, registry review, investigation, alternative dispute resolution (ADR), financial record keeping and institutional administration in one role-aware application.

The repository is a development foundation, not a production-ready ACC service. Features described as planned or partial below have not been independently approved as institutional policy. See the [implementation status](#implementation-status), [known security and delivery limitations](#known-limitations) and the detailed [audit report](docs/project-audit-report.md).

## What it is intended to address

The product is designed to help organise complaint submissions and supporting documents, assess completeness, route eligible matters, prepare investigations, coordinate ADR, track related financial records and provide operational reporting. These are product goals, not claims about ACC's current internal processes.

AI is intended as an assistance layer for document processing and officer preparation. An AI-generated summary or extraction must not be treated as verified evidence or an institutional decision. Authorised people remain responsible for review and decisions.

## Complaint lifecycle

The intended workflow is configurable and subject to ACC process and legal review. The diagram shows a high-level target lifecycle; it is not a statement that every path or step is operational.

```mermaid
flowchart TD
    A[Complainant submits complaint] --> B[Documents provided]
    B --> C[Registry checks completeness and eligibility]
    C -->|Information required| D[Request clarification]
    D --> E[Complainant responds and may add evidence]
    E --> C
    C -->|Ready for review| F[Registry review and decision]
    F -->|Eligible and accepted| G[Register formal case]
    G --> H[Assign investigator]
    H --> I[Investigation and authorised advocate response]
    I --> J[Findings and authorised next step]
    J -->|Referred, where appropriate| K[ADR and party consent]
    J -->|Other outcome| L[Resolution and closure]
    K --> L
```

The current API implements parts of intake, registry, case, investigation, ADR and finance workflows. It does not enforce the complete lifecycle; several endpoints and invariants remain incomplete.

## User workspaces

| Workspace | Intended users and purpose | Present implementation |
|---|---|---|
| Complainant | Submit and follow their own complaints, upload evidence and respond to information requests. | Intake, own-complaint listing/detail, document upload and response paths exist. Safe public progress history and information-request detail are incomplete; do not expose internal notes. |
| Registry | Review submissions, assess information, request clarification and register cases. | Queue, detail, review and registration routes/pages exist. Clarification has a UUID-related failure reported by the audit; case-registration prerequisites need backend enforcement. |
| Investigator | Work assigned cases, evidence, tasks, notes and briefings. | Assigned-case, document, task, note, evidence-observation and written briefing routes/pages exist. Interview workflows and structured findings are incomplete; audio execution is unavailable. |
| Advocate | View authorised matters and provide a response. | Case listing, response and access-management routes exist. Complaint details, evidence and requested-document workflows are incomplete. |
| ADR Officer | Coordinate assigned referrals, sessions, agreements, consent and outcomes. | Referral listing and create/consent/outcome operations exist. Session/agreement history endpoints are absent; settlement integrity needs further controls. |
| Finance | Maintain authorised financial records, obligations, instalments and reconciliation. | Manual transaction, obligation, instalment and reconciliation paths exist. There is no payment processor; the audit identifies insufficient record-level finance authorization. |
| Administrator | Manage accounts, categories, audit/job views and runtime status. | User updates, category management, audit, job-record and runtime endpoints exist. Account creation, full permission management and safe last-administrator protection need work. |

Shared frontend routes include notifications, basic reports, authentication and API health. Availability of a page does not mean its workflow is complete or secure.

## AI and document-intelligence status

| Capability | Current implementation status |
|---|---|
| Complaint assessment/triage | An API operation and stored assessment state exist, but the selected provider is unconfigured; this is not an operational AI assessment. |
| Plain-text extraction | Local UTF-8 `text/plain` extraction is implemented. |
| PDF/image OCR | Not implemented. |
| Document classification and malware scanning | Not implemented as operational services. |
| Missing-information detection | Registry information requests can be recorded, but automated AI detection is not operational. |
| Complaint summarization and allegation/response comparison | No operational AI provider or verified capability. |
| Evidence chronology and source-linked AI findings | Not implemented as an operational AI workflow. |
| Written investigator briefing | Deterministic briefing records and approval operations exist; this is not an operational AI-generated finding or verified evidence. |
| Audio briefing/TTS | A request may be queued when configured; there is no executing TTS provider/worker or completed playback workflow. |

Any future AI output must be clearly labeled as unverified assistance, retain source provenance where possible and remain subject to authorized human review. See [workflow boundaries](docs/workflows.md).

## Architecture

```mermaid
flowchart LR
    Browser[Role-aware Next.js web app] -->|JSON REST, bearer access token| API[FastAPI /api/v1]
    Browser -->|HttpOnly refresh cookie| API
    API --> ORM[SQLAlchemy async sessions]
    ORM --> DB[(PostgreSQL)]
    API --> Files[Private local document storage]
    API -. configured only; not operational .-> Providers[AI, OCR, TTS, email, payments, object storage]
    API -. configured only; no worker consumes jobs .-> Redis[(Redis)]
```

The frontend is a Next.js App Router application with React and TypeScript. The backend is FastAPI with Pydantic schemas, async SQLAlchemy, Alembic migrations and PostgreSQL. Local document files are stored using the configured storage root. Docker Compose defines PostgreSQL, Redis and the API; it does not define a web container or an executing worker.

Redis is present in configuration/Compose but is not wired to a task broker or worker. AI, OCR, TTS, email, payment processing and cloud object storage are not operational integrations. UTF-8 plain-text extraction is available; PDF and image OCR is not. See [architecture](docs/architecture.md) and [security](docs/security.md).

## Technology

| Technology | Purpose | Status/configuration |
|---|---|---|
| Next.js 16 App Router, React 19, TypeScript | Web UI | Implemented; see `apps/web/package.json`. |
| FastAPI, Pydantic | REST API and request validation | Implemented; see `apps/api/requirements.txt`. |
| SQLAlchemy 2 async, Alembic | Persistence and schema migrations | Implemented. |
| PostgreSQL 16 | Intended primary database | Defined in Docker Compose. |
| SQLite + aiosqlite | Test database option | Configured for local API tests. |
| Redis 7 | Future cache/job infrastructure | Compose/settings only; no worker integration. |
| Node.js, npm workspaces | Frontend tooling | Root scripts delegate to `apps/web`. |
| Docker Compose | Local PostgreSQL, Redis and API | Web/worker services are not defined. |
| Argon2, signed JWTs | Password hashing and access tokens | Implemented; production hardening remains. |
| Local filesystem | Document storage | Implemented; private object storage/scanning remain outstanding. |

Dependency ranges and installed tool versions can change; consult the manifests rather than assuming exact versions from this table.

## Repository map

```text
apps/
  api/
    app/
      api/routes/       FastAPI route modules
      core/             Settings, database, RBAC, security and rate limiting
      models/           SQLAlchemy models
      schemas/          Pydantic request/response schemas
      scripts/          Operational scripts, including admin bootstrap
      services/          Storage, AI/email abstractions and domain helpers
    migrations/         Alembic environment and versioned migrations
    tests/              Pytest suite
  web/
    src/app/             Next.js routes for auth and role workspaces
    src/components/      Shared auth and workspace UI
    src/lib/             API client and frontend helpers
    tests/               Node test-runner unit tests
docs/                    Architecture, API, database, audit and roadmap
infrastructure/          Docker and operational scripts
.env.example             Local configuration template (development values only)
docker-compose.yml       PostgreSQL, Redis and API services
```

## Prerequisites

- Node.js compatible with the installed Next.js/ESLint versions (ESLint 10 requires Node.js `^20.19`, `^22.13` or `>=24`).
- Python 3.12 is recommended for the API.
- Docker with Docker Compose, or separately managed PostgreSQL 16 and Redis 7.
- Git.

## Local development

### 1. Get the code and configure the environment

```bash
git clone https://github.com/okech-michael/Terracase.git
cd Terracase
cp .env.example .env
```

PowerShell equivalent: `Copy-Item .env.example .env`.

The checked-in example contains development credentials and a placeholder JWT key. Do not use them outside a local development environment. Generate a long random `JWT_SECRET_KEY` for any non-development deployment and configure secrets through the deployment secret manager. The `.env` file is ignored by Git.

### 2. Start local infrastructure

```bash
docker compose up -d postgres redis
```

The Compose PostgreSQL credentials are for local development only. Redis currently has no API worker consumer.

### 3. Install and start the API

From the repository root, create a virtual environment and install the pinned ranges:

**Windows PowerShell**

```powershell
cd apps/api
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

**macOS/Linux**

```bash
cd apps/api
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

Database migrations use `DATABASE_URL`; tests may use `TEST_DATABASE_URL`. Create the first administrator interactively with `python -m app.scripts.bootstrap_admin` from `apps/api`; the script prompts for credentials.

### 4. Install and start the web app

From the repository root:

```bash
npm install
npm run dev:web
```

The frontend expects `NEXT_PUBLIC_API_URL=http://localhost:8000` by default (or set it in `.env`). It runs at <http://localhost:3000>. API docs are at <http://localhost:8000/docs>, ReDoc at <http://localhost:8000/redoc>, and the health endpoint at <http://localhost:8000/api/v1/health>.

More detail: [developer setup](docs/developer-setup.md).

## API overview

The API is rooted at `/api/v1`; generated OpenAPI is available at `/docs` and `/openapi.json`. Main route groups are:

| Group | Prefix | Examples |
|---|---|---|
| Health | `/health` | Liveness and health |
| Authentication | `/auth` | Registration, login, refresh, logout, password and user administration |
| Complaints | `/complaints` | Intake, own records, documents, responses and assessment |
| Registry | `/registry` | Queue, review, information requests and case registration |
| Cases | `/cases` | Case access, assignments, statuses, documents and tasks |
| Investigation | `/cases/{case_id}/investigation` | Notes, evidence observations and written/audio briefing requests |
| ADR | `/adr` | Referrals, sessions, agreements, consent and outcomes |
| Finance | `/finance` | Obligations, instalments, transactions and reconciliation |
| Advocate | `/advocate` | Authorised matters, responses and access management |
| Notifications | `/notifications` | In-app notifications, read state and retry request |
| Reports | `/reports` | Overview and complaint aggregates |
| Administration | `/admin` | Runtime, audit, jobs and complaint categories |

Protected API operations use `Authorization: Bearer <access_token>`. Browser refresh uses an HttpOnly, SameSite-strict cookie. Route-level checks are not a substitute for backend role and record-level authorization. API pagination and response contracts are not uniform. The inventory and known gaps are in [API documentation](docs/api-documentation.md).

## Authentication and roles

Public registration assigns the `complainant` role. Access tokens are short-lived JWTs. Refresh-session tokens are stored as SHA-256 hashes, rotated on refresh and revoked on logout/password change. Institutional roles are administered through protected operations or the bootstrap script.

The application defines complainant, huduma staff, registry officer, investigator, ADR officer, administrator and advocate roles. The backend must enforce both role and record ownership/assignment. Frontend route protection improves navigation but is not a security boundary. Password-reset token delivery is not operational, and the audit identifies a logout cookie-clearing defect and other lifecycle gaps.

## Security and privacy

Complaint, identity, evidence and financial data are sensitive. Access should follow least privilege and be enforced server-side for every record and file request. Do not place internal review notes in public-facing timelines. Do not commit credentials or production data. See [security documentation](docs/security.md) for implemented controls, known risks and required precautions.

**This repository has not been declared production-ready.** The audit identifies high-priority confidentiality, authorization and data-integrity findings; resolve and independently verify them before using real ACC records.

## Tests and quality checks

From the repository root:

```bash
npm test
npm run lint:web
npm run typecheck:web
npm run build:web
```

Backend tests (after installing API dependencies and activating its virtual environment):

```bash
cd apps/api
pytest -q
alembic check
```

Frontend tests use Node's built-in test runner and currently cover a few pure helpers, not authenticated browser workflows or all workspace behavior. Record actual test results in pull requests; do not report commands that were not run as passed.

## Implementation status

The audit in [docs/project-audit-report.md](docs/project-audit-report.md) is a snapshot from 1 December 2026 at frontend commit `56feaa3`. It classifies the platform as **not production-ready** and identifies partial workflows, reproduced issues, security gaps and unimplemented integrations. Subsequent local work may improve frontend presentation and tooling, but does not by itself resolve backend findings.

| Capability | Status based on checked-in code/audit |
|---|---|
| Authentication, sessions and roles | Partial; reset delivery and lifecycle/security gaps remain. |
| Complaint intake, registry and case flows | Partial; validation, state enforcement, safe progress data and clarification need work. |
| Investigation and document handling | Partial; local text extraction exists; OCR, scanning, interviews, full findings and background execution do not. |
| ADR and finance | Partial; endpoint paths exist; history, record-level authorization, settlement invariants and payment integrations need work. |
| Notifications and reports | Partial; in-app records and basic aggregates exist; delivery and broader analytics do not. |
| AI/document intelligence | Not operational; provider selection returns an unconfigured implementation. |
| Frontend | Role-based routes and API-connected pages exist; integration and end-to-end coverage are incomplete. |
| CI/release readiness | Incomplete; CI and reproducible authenticated end-to-end verification are not established in the audit snapshot. |

Check `docs/development-roadmap.md` for priorities and `docs/workflows.md` for intended flows and their current boundaries.

## Known limitations

The audit identifies, among other items:

- Internal registry notes can be exposed through the complainant timeline API.
- Finance authorization is not sufficiently restricted to assigned records.
- Multiple accepted ADR agreements may create conflicting obligations.
- Last active administrator protection can be bypassed by a combined update.
- Registry clarification has a reproduced UUID/string failure in the SQLite probe.
- A complainant response can force an invalid complaint state/history.
- Logout cookie deletion, password-reset delivery/session revocation and production secret validation require work.
- File type validation, malware scanning, OCR, private object storage and processing retries are incomplete.
- AI, email/SMS, TTS, payments and background workers are not operational integrations.
- Audit completeness/immutability, OpenAPI security declarations, pagination, frontend integration tests and CI need improvement.

These are not exhaustive. See the [full audit](docs/project-audit-report.md), including evidence and recommendations. The master technical specification mentioned in earlier project instructions was not present in this checkout, so its sections 3–29 have not been independently reconciled here.

## Contributing

Work on a feature or fix branch and submit a pull request to `main`. The repository has an active `main` ruleset requiring a pull request and code-owner approval, with the owner as its bypass actor. Do not make routine direct pushes to `main`.

Read [CONTRIBUTING.md](CONTRIBUTING.md) and [developer setup](docs/developer-setup.md) before making changes. Suggested functional ownership areas are frontend, backend, AI/document intelligence, database/infrastructure, and integration/quality assurance. They are areas of responsibility, not confirmed individual appointments.

## Documentation

- [Contribution guide](CONTRIBUTING.md)
- [Developer setup](docs/developer-setup.md)
- [Architecture](docs/architecture.md)
- [API documentation](docs/api-documentation.md)
- [Database design](docs/database-design.md)
- [Workflow guide](docs/workflows.md)
- [Security guide](docs/security.md)
- [Development roadmap](docs/development-roadmap.md)
- [Project audit](docs/project-audit-report.md)

For vulnerabilities, do not open a public issue; report them privately to the repository owner.

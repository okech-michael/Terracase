# API Documentation

## Authentication

Public registration always assigns the `complainant` role.

Protected routes require `Authorization: Bearer <access_token>`. Browser clients receive refresh sessions through an HttpOnly cookie.

### Register

`POST /api/v1/auth/register`

```json
{"name":"Full Name","email":"person@example.com","password":"SecurePass123!"}
```

### Login

`POST /api/v1/auth/login`

### Current user

`GET /api/v1/auth/me`

### Refresh

`POST /api/v1/auth/refresh`

Refresh tokens are single-use and are rotated. A revoked or reused session is rejected.

### Logout

`POST /api/v1/auth/logout`

Revokes the active refresh session.

## Role permissions

- Complainant: own profile and own complaint workflow
- Huduma staff: authorised assisted intake
- Registry officer: complaint and case registration
- Investigator: assigned cases and authorised documents
- ADR officer: authorised ADR records and payments
- Admin: user and role administration
- Advocate: authorised response and submission workflow

Administrator-only endpoints:

- `GET /api/v1/auth/users`
- `PATCH /api/v1/auth/users/{user_id}`

## Complaint intake

- `POST /api/v1/complaints`
- `GET /api/v1/complaints/my`
- `GET /api/v1/complaints/categories`
- `GET /api/v1/complaints/{complaint_id}`
- `POST /api/v1/complaints/{complaint_id}/documents`
- `POST /api/v1/complaints/{complaint_id}/documents/{document_id}/extract`
- `GET /api/v1/complaints/{complaint_id}/documents/{document_id}`
- `POST /api/v1/complaints/{complaint_id}/responses`
- `GET /api/v1/complaints/{complaint_id}/timeline`
- `POST /api/v1/complaints/{complaint_id}/assess`
- `GET /api/v1/complaints/{complaint_id}/assessment`

Complainant endpoints require an authenticated account and enforce ownership. Complaint intake supports a fixed-precision claimed amount and a three-letter uppercase currency code. UTF-8 `text/plain` documents can be extracted locally; extraction for other document types returns `503` until an OCR adapter is registered.

## Registry

- `GET /api/v1/registry/complaints`
- `GET /api/v1/registry/complaints/{complaint_id}`
- `POST /api/v1/registry/complaints/{complaint_id}/request-information`
- `POST /api/v1/registry/complaints/{complaint_id}/review`
- `POST /api/v1/registry/complaints/{complaint_id}/register-case`

Registry routes require the registry-officer or administrator role.

## Case management

- `GET /api/v1/cases`
- `GET /api/v1/cases/{case_id}`
- `GET /api/v1/cases/{case_id}/documents`
- `GET /api/v1/cases/{case_id}/documents/{document_id}`
- `POST /api/v1/cases/{case_id}/assignments`
- `POST /api/v1/cases/{case_id}/status`
- `POST /api/v1/cases/{case_id}/tasks`
- `GET /api/v1/cases/{case_id}/tasks`
- `PATCH /api/v1/cases/{case_id}/tasks/{task_id}/complete`

Evidence downloads are limited to registry staff, administrators, and investigators assigned to the case. Advocates and ADR officers do not receive access to case evidence through these endpoints.

## Investigations, ADR, and finance

Investigation notes, evidence observations, written briefings, briefing approval, and audio requests are under `/api/v1/cases/{case_id}/investigation`. Audio generation is queued only when a TTS provider is configured; no worker currently executes queued jobs.

ADR referral/session/agreement/consent/outcome routes are under `/api/v1/adr`. Agreements require complainant and authorized advocate consent before acceptance.

Financial obligations, instalments, transactions, and reconciliation are under `/api/v1/finance`. Transaction creation is idempotent and rejects conflicting key reuse or amounts above the obligation balance.

## Other operational routes

- Advocate portal: `/api/v1/advocate`
- Notifications: `/api/v1/notifications`
- Reports: `/api/v1/reports`
- Administration, audit logs, jobs, categories, and runtime status: `/api/v1/admin`

In-app notification records and read state are persisted. External email, payment, AI, OCR, object-storage, and background-worker integrations are not operational; the runtime status endpoint reports configured providers, not end-to-end integration readiness.

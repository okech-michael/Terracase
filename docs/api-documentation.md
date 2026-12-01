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
- Huduma staff: assisted intake and public-awareness drafts
- Registry officer: complaint review, case registration, assignments, and integrity-information requests
- Investigator: assigned cases, evidence imports, hearing briefs, and tribunal follow-up
- ADR officer: mediation proposals for assigned cases
- Admin: user and role administration
- Advocate: responses and good-standing requests for assigned cases

Administrator-only endpoints:

- `GET /api/v1/auth/users`
- `POST /api/v1/auth/users`
- `PATCH /api/v1/auth/users/{user_id}`

## Complaint intake

- `POST /api/v1/complaints`
- `GET /api/v1/complaints/my`
- `GET /api/v1/complaints/{complaint_id}`
- `POST /api/v1/complaints/{complaint_id}/documents`
- `GET /api/v1/complaints/{complaint_id}/documents/{document_id}`
- `POST /api/v1/complaints/{complaint_id}/responses`
- `GET /api/v1/complaints/{complaint_id}/timeline`
- `POST /api/v1/complaints/{complaint_id}/assess`
- `GET /api/v1/complaints/{complaint_id}/assessment`

Complainant endpoints require an authenticated account and enforce ownership.

## Registry

- `GET /api/v1/registry/complaints`
- `GET /api/v1/registry/complaints/{complaint_id}`
- `POST /api/v1/registry/complaints/{complaint_id}/assess`
- `POST /api/v1/registry/complaints/{complaint_id}/request-information`
- `POST /api/v1/registry/complaints/{complaint_id}/review`
- `POST /api/v1/registry/complaints/{complaint_id}/register-case`
- `GET /api/v1/registry/cases`
- `GET /api/v1/registry/assignable-users?role=investigator`
- `POST /api/v1/registry/cases/{case_id}/assignments`

Registry routes require the registry-officer or administrator role.

## ACC professional workflows

- `GET /api/v1/workflows` — records created by the authenticated user; registry and administrators can review the overall queue
- `GET /api/v1/workflows/cases` — cases assigned to an investigator, ADR officer, or advocate
- `POST /api/v1/workflows` — create a workflow draft or service request, optionally asking Lawly for an editable draft
- `POST /api/v1/workflows/evidence` — import an evidence file for an assigned case (10 MB maximum; PDF, image, DOCX, or text)
- `GET /api/v1/workflows/{workflow_id}/evidence` — download an evidence file subject to access checks
- `POST /api/v1/workflows/{workflow_id}/review` — human approval or request for changes; approving a mediation with a candidate date marks it scheduled

Workflow types cover hearing briefs, evidence, mediation, advocate responses, assisted intake, public awareness, advocate-integrity information, good-standing requests, and tribunal follow-up. Case-bound actions require a real case assignment. AI content is optional, remains a draft, and is never filed, sent, or approved automatically. These workflow records support operational drafts and requests; they do not replace formal statutory submissions or the Commission's legal determinations.

## AI assistance

- `POST /api/v1/ai/lawly` — role-aware constitutional paraphrasing and workflow drafting.

Lawly requires an authenticated user and a configured AI provider. Responses
include official constitutional source links and are advisory; users remain
responsible for decisions and final submissions.

The workflow taxonomy reflects the ACC's published [review and investigation](https://acc.go.ke/review-and-investigation-stage), [IHADR/ADR](https://acc.go.ke/alternative-dispute-resolution), [prosecution](https://acc.go.ke/prosecution-stage), and [mandate](https://acc.go.ke/mandate).

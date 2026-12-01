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

- `POST /api/v1/ai/lawly` — authenticated, role-aware chat, complaint-intake guidance, and workflow drafting. Send `mode` as `chat`, `intake_guidance`, or `workflow_draft`; it defaults to `chat`.
- `POST /api/v1/registry/complaints/{complaint_id}/lawly-triage` — registry/admin-only advisory checklist for facts to verify, missing information, and possible administrative next steps.
- `POST /api/v1/registry/complaints/{complaint_id}/lawly-triage/{triage_id}/review` — record that an authorised registry user reviewed the checklist.

Lawly requires an authenticated user and `AI_PROVIDER=openai` plus the API server's
`AI_API_KEY`; `AI_MODEL` is optional and defaults to `gpt-4o-mini`. Never put the key
in a browser variable or source control. The assistant uses a role-specific set of
Constitution of Kenya article summaries and returns links to the source pages. It is
not a general web search or an authoritative legal opinion.

The application does not persist chat prompts or responses. Common email, Kenyan
phone, labelled identity-number, labelled name, and labelled address patterns are
redacted before Lawly provider requests, but this heuristic redaction is not
guaranteed and must not be treated as anonymisation. Complaint triage sends only
the title, category, and description (not complainant/contact fields or documents),
stores the output with provider/model and prompt-version metadata, and remains
pending until an officer marks it reviewed. That review marker does not change the
complaint's status or disposition. AI output never determines mandate, liability,
credibility, discipline, rejection, or an outcome; an authorised human makes all
decisions. Do not send real confidential records to an external provider before
privacy, cross-border transfer, and processor approvals are complete.

The workflow taxonomy reflects the ACC's published [review and investigation](https://acc.go.ke/review-and-investigation-stage), [IHADR/ADR](https://acc.go.ke/alternative-dispute-resolution), [prosecution](https://acc.go.ke/prosecution-stage), and [mandate](https://acc.go.ke/mandate).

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

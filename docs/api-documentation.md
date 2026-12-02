# API documentation and integration guide

The API is implemented with FastAPI. Its base prefix is `/api/v1`, configured by `API_V1_PREFIX`. During local development, Swagger UI is available at `/docs`, ReDoc at `/redoc`, and the generated OpenAPI document at `/openapi.json`.

The route list below is based on `apps/api/app/api/routes` and should be checked against OpenAPI when endpoints change. The OpenAPI schema does not yet consistently describe bearer security, response models, pagination or all errors. This is an integration inventory, not a claim that every workflow is complete.

## Authentication

Protected calls generally use:

```http
Authorization: Bearer <access_token>
```

Browser clients also send credentials (`credentials: include`) so the HttpOnly refresh cookie can be used. Do not read or store refresh-cookie contents in JavaScript.

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Public complainant registration |
| POST | `/auth/login` | Authenticate and issue access/session credentials |
| GET | `/auth/me` | Current authenticated account |
| POST | `/auth/refresh` | Rotate refresh session |
| POST | `/auth/logout` | Revoke refresh session |
| POST | `/auth/password/change` | Change authenticated user's password |
| POST | `/auth/password/forgot` | Password-reset request (delivery is not operational) |
| POST | `/auth/password/reset` | Consume a valid reset token |
| GET | `/auth/users` | Administrator user listing |
| PATCH | `/auth/users/{user_id}` | Administrator account update |

Public registration assigns the `complainant` role. The secure bootstrap script creates the initial administrator interactively. Password reset is incomplete because no delivery provider hands the raw token to the user.

## Route inventory

### Health and complaints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health`, `/health/live` | Health/liveness |
| POST | `/complaints` | Submit a complaint |
| GET | `/complaints/my` | List caller's complaints |
| GET | `/complaints/categories` | List intake categories |
| GET | `/complaints/{complaint_id}` | Complaint detail, subject to ownership/role |
| POST | `/complaints/{complaint_id}/documents` | Upload a complaint document |
| POST | `/complaints/{complaint_id}/documents/{document_id}/extract` | Request supported local text extraction |
| GET | `/complaints/{complaint_id}/documents/{document_id}` | Authorized document access |
| POST | `/complaints/{complaint_id}/responses` | Submit complainant information response |
| POST | `/complaints/{complaint_id}/assess` | Request assessment (provider currently unconfigured) |
| GET | `/complaints/{complaint_id}/assessment` | Read assessment state |
| GET | `/complaints/{complaint_id}/timeline` | Complaint status history; audit reports an internal-note exposure risk |

Text extraction is implemented only for UTF-8 `text/plain`. Other file types do not receive OCR through this operation.

### Registry and case management

| Method | Path | Purpose |
|---|---|---|
| GET | `/registry/complaints` | Registry queue |
| GET | `/registry/complaints/{complaint_id}` | Registry detail and related records |
| POST | `/registry/complaints/{complaint_id}/request-information` | Request clarification (UUID failure reported by audit) |
| POST | `/registry/complaints/{complaint_id}/review` | Record registry review |
| POST | `/registry/complaints/{complaint_id}/register-case` | Create formal case |
| GET | `/cases`, `/cases/{case_id}` | List authorized cases and read detail |
| GET | `/cases/{case_id}/documents` | List authorized case documents |
| GET | `/cases/{case_id}/documents/{document_id}` | Download an authorized case document |
| POST | `/cases/{case_id}/assignments` | Assign or change case assignment |
| POST | `/cases/{case_id}/status` | Change case state |
| POST | `/cases/{case_id}/tasks` | Create a case task |
| GET | `/cases/{case_id}/tasks` | List case tasks |
| PATCH | `/cases/{case_id}/tasks/{task_id}/complete` | Complete a task |

### Investigation

Routes are nested below `/cases/{case_id}/investigation`:

- `GET/POST /notes`
- `GET/POST /evidence-observations`
- `GET/POST /briefings`
- `POST /briefings/{briefing_id}/approve`
- `POST /briefings/{briefing_id}/audio`

Audio requests may create queued records if configured; no worker executes TTS jobs. Interviews and complete structured findings are not implemented in the audited code.

### Advocate, ADR and finance

| Prefix | Operations |
|---|---|
| `/advocate` | `GET /cases`; `POST /cases/{case_id}/responses`; `GET /cases/{case_id}/responses`; `POST /cases/{case_id}/access`; `DELETE /cases/{case_id}/access/{advocate_user_id}` |
| `/adr` | `POST /cases/{case_id}/referrals`; `GET /referrals`; `POST /referrals/{referral_id}/sessions`; `POST /referrals/{referral_id}/agreements`; `POST /agreements/{agreement_id}/consent`; `POST /referrals/{referral_id}/outcome` |
| `/finance` | `GET /cases/{case_id}/obligations`; `POST /obligations/{obligation_id}/instalments`; `POST /transactions`; `GET /transactions`; `POST /transactions/{transaction_id}/reconcile` |

ADR session/agreement history routes are absent. Finance transaction records are manual records, not payment processing. The audit identifies finance record-level access and multiple accepted agreement integrity risks.

### Notifications, reports and administration

| Prefix | Operations |
|---|---|
| `/notifications` | `GET /`; `PATCH /{notification_id}/read`; `POST /{notification_id}/retry` |
| `/reports` | `GET /overview`; `GET /complaints` |
| `/admin` | `GET /runtime`; `GET /audit-logs`; `GET /jobs`; complaint-category `GET/POST/PATCH/DELETE` operations |

Notification retry currently changes/queues record state; it does not deliver email. Reports are basic aggregates, not complete workload, ADR or financial statements. Runtime provider configuration must not be interpreted as a successful integration check.

## Authorization and data handling

The backend uses role dependencies and some object-level ownership/assignment checks. These are incomplete; see [security findings](security.md). A frontend route, hidden button or typed API client does not grant authorization. Test both authorized access and denied access for each record operation.

Never expose internal registry notes through a public response. Until a safe, explicit public progress contract exists and the backend issue is resolved, do not call the timeline API from complainant-facing UI.

## Request, response and error conventions

The frontend shared API client sends JSON with `Content-Type: application/json`, except multipart uploads, and parses FastAPI `detail` errors. `204` responses have no JSON body. Some endpoints return ad hoc shapes; pagination and status/error conventions are not uniform. Check the route schema and generated OpenAPI before assuming a contract.

API changes should update Pydantic schemas, authorization, tests, frontend types/consumers and this document together. Add bearer security declarations and explicit response models as API hardening work.

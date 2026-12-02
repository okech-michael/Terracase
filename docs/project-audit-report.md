# TerraCase Project Audit Report

**Audit date:** 2026-12-01
**Repository:** `okech-michael/Terracase`
**Audited branch and commit:** `main`, `56feaa32a1ace18cf664745c510360947dd2610f`
**Backend implementation commit:** `507631dafa5126bdd4dd83fd6a70b3d2112c5da3`
**Assessment:** Not production-ready

## Executive summary

TerraCase is a working application foundation with FastAPI, SQLAlchemy, Alembic, PostgreSQL, a Next.js frontend, role-aware routes, and test-covered slices of several business workflows. It is not yet the complete institutional complaint platform described in the master specification.

The largest gaps are not merely provider credentials: several integrations have no executing adapter or worker, key complaint/registry paths fail under the SQLite test setup, authorization is role-wide where the specification requires record-level scope, and there are confidentiality and financial-integrity defects. The frontend now covers many role workspaces and is explicit about known backend limitations, but it does not close the missing backend workflows and has no automated frontend tests.

**No complete product module was verified end-to-end.** The verified items below are working slices, not evidence that the full module is complete. Until the high-priority findings are fixed and validated, the system should be limited to controlled development/testing with non-production data.

## Worktree follow-up

The audit below is a historical snapshot of commit `56feaa32a1ace18cf664745c510360947dd2610f`. Subsequent local, uncommitted work has:

- Removed internal notes from the complainant timeline and exposed only status/timestamp entries.
- Added UUID parsing for registry complaint paths and user administration.
- Exposed owned information-request details to complainants, enforced open-request/current-state checks on responses, and added multi-request selection to the portal.
- Restricted finance endpoints to administrators. This is system-wide administrator access, not case-assignment-level scope.
- Prevented new agreements or unaccepted-agreement consent after an ADR referral is completed.
- Prevented combined demotion/deactivation of the last active administrator; corrected logout cookie deletion; revoked active sessions on password reset.
- Added OpenAI and Gemini adapters behind an explicit external-processing approval flag, disabled by default.

The current worktree passed 24 API tests, 5 frontend tests, frontend lint/typecheck and a production build. Provider tests use mocked HTTP only; no live provider call, production database test or full institutional workflow was performed. These changes have not been committed or deployed, and do not resolve all findings in the historical matrix.

## Scope and method

Reviewed the master backend specification (sections 3–29), repository documentation, FastAPI routes/services/models/migrations/tests, Docker Compose and environment configuration, the committed frontend routes/components, generated OpenAPI, and current GitHub branch settings.

Validation used the repository virtual environment and current `main`:

- Backend automated tests and migration checks.
- Generated OpenAPI inspection.
- A focused SQLite API probe of registry clarification.
- Frontend production build, TypeScript check, test/lint scripts, and public-page browser inspection recorded during the frontend implementation.

No penetration test, independent PostgreSQL lifecycle test, production deployment review, or institutional policy validation was performed. No source changes have been made as part of this audit; this report is the only new file.

## Completeness matrix

“Partial” means some route/data/UI exists, but important required behavior, security, provider execution, or end-to-end verification is absent. “Missing” means no operational implementation was found.

| Master specification area | Status | Evidence and remaining gap |
|---|---|---|
| Complete complaint-to-resolution lifecycle (§3) | Partial | Complaint, registry, case, ADR and finance entities are connected, but clarification has a reproduced 500, external steps are absent, and state transitions do not enforce the full lifecycle. |
| Authentication, sessions and roles (§4) | Partial | Argon2/JWT, refresh-session records, public complainant registration and role checks exist. Password reset cannot deliver a token; logout cookie deletion is lost; reset does not revoke active sessions; several record-level permissions are too broad. See [auth.py](../apps/api/app/api/routes/auth.py#L193). |
| Complaint intake (§5) | Partial | Complaint records, contact/advocate fields, categories, uploads, claimed amount and responses exist. No draft workflow or assisted Huduma endpoint; document UX/listing and clarification details are incomplete; response state handling is unsafe. |
| AI assessment and iterative clarification (§6) | Missing operational integration | An assessment interface exists, but `get_assessment_provider()` always returns `UnconfiguredAssessmentProvider`, even when a key is configured. It produces “pending,” not an assessment. The test verifies this pending behavior. See [ai.py](../apps/api/app/services/ai.py). |
| Document processing and evidence intelligence (§7) | Partial | Local file storage and UTF-8 `text/plain` extraction exist. PDF/image OCR, document classification, signature inspection, malware scanning and processing retries are absent. Scan state is stored, not produced by a scanner. |
| Written and audio briefings (§8) | Partial | Briefing text is assembled deterministically from complaint text and recorded notes. Approval exists. Audio requests can create queued database records, but no TTS adapter, executing worker, playback endpoint or completion flow exists. See [investigations.py](../apps/api/app/api/routes/investigations.py#L132). |
| Registry management (§9) | Partial / failing path | Queue, detail, review and registration routes exist. Clarification requests return HTTP 500 in the SQLite probe. Review notes are saved into status history and then exposed through the complainant timeline. Registration does not require a ready/reviewed complaint state. |
| Case management (§10) | Partial | Assignment, history, case status, tasks and evidence access exist. Assignment exclusivity has no database constraint preventing concurrent active assignments; not all transitions/operations are complete. |
| Investigation management (§11) | Partial | Notes, evidence observations, tasks and briefing routes exist. Interviews, structured findings/recommendations and complete evidence lifecycle are absent; briefing content is not the full specification output. |
| Advocate portal (§12) | Partial | Authorized-case access and response routes exist. Advocate access does not provide complaint details/evidence or requested-document upload/read workflows required by the specification. |
| Complainant portal (§13) | Partial | Own complaints, uploads, responses and notifications are supported. Safe status history, information-request details, document listing, permitted financial views and full progress tracking are missing. |
| ADR (§14) | Partial | Referral, session/agreement creation, consent and outcome routes exist. Session/agreement history endpoints are absent; acceptance can produce multiple obligations for one referral when multiple agreements are accepted. |
| Finance and reconciliation (§15) | Partial | Manual transaction records, idempotency, obligation caps and reconciliation records exist. No payment processor, callbacks, receipts, remittance/refund automation or assignment-scoped access. |
| Notifications (§16) | Partial | In-app notifications and read state persist. Email provider always returns false; retry only resets record state and does not send. No executing delivery/retry worker. |
| Analytics and reporting (§17) | Partial | Overview and complaint category/status counts exist. ADR/workload/performance reports are absent; financial totals are grouped by currency/status without correct net/refund interpretation. Deadlines are not normally managed through the exposed workflow. |
| Administrative management (§18) | Partial | User, category, audit-log, job-record and runtime endpoints exist. System settings and complete permission management are absent; last-admin protection is bypassable by a combined demote/deactivate request. |
| Audit trail (§19) | Partial | Many write routes call `record_audit`. It records basic actor/action/resource/IP/request fields, but does not populate before/after values or metadata; sensitive reads/downloads are not consistently audited and records are not database-enforced append-only. |
| Database architecture and integrity (§20) | Partial | Async SQLAlchemy models, UUIDs, foreign keys, constraints and migrations exist. Important invariants are not enforced under concurrency (active assignment), and ADR obligations are unique per agreement rather than per referral. |
| Redis/background processing (§21) | Missing operational integration | Redis is present in Compose/settings, but no Redis client, task broker or worker is wired into the API. Job tables and queued rows do not execute work. |
| API design and OpenAPI (§22) | Partial | Versioned REST routes exist. Generated schema has 65 paths and 73 operations but no `securitySchemes` and no operation-level security declarations. Many handlers return ad hoc dictionaries; pagination and response contracts are inconsistent. |
| Architecture and code quality (§23) | Partial | Existing FastAPI/SQLAlchemy structure is preserved and services are used for some shared behavior. Domain routes contain substantial business logic and most response schemas are not explicit; lifecycle and transaction behavior need additional tests. |
| Security, privacy and data protection (§24) | Inadequate for production | Identified confidentiality, access-control, session, secret-default, upload-validation and rate-limit gaps are detailed below. |
| Testing requirements (§25) | Partial | Backend suite has 14 tests, but many required auth, privacy, integration, concurrency and provider behaviors are untested. Frontend test command discovers zero tests. |
| Frontend and DevOps coordination (§26) | Partial | Frontend routes are built and use the actual API where available. Authenticated integration was not verified against a running API; no CI workflow was found; branch protection is currently disabled. |
| External service abstractions (§27) | Partial / mostly stubs | AI/email/provider interfaces exist, but configured providers do not execute integrations. Payments, cloud object storage, OCR and TTS adapters are absent. |
| Definition of completion (§29) | Not met | Required operational integrations, background jobs, security controls, complete endpoint inventory and end-to-end tests are not present. |

## Verified working features

These are supported by route inspection and/or tests; none establishes full module completion:

- Password hashing/token helper behavior is covered by authentication/security unit tests. Refresh sessions are persisted as token hashes and rotated in the auth flow; endpoint behavior is not comprehensively tested.
- Complainant-owned complaint listing/detail and category access are implemented. The complaint workflow test verifies claimed amount/category output.
- Local text extraction and assigned-investigator evidence access have a workflow test. This is only `text/plain`; it is not OCR or malware scanning.
- Case assignment, reassignment, assignment history, access scoping and valid/invalid status transitions are covered by `test_case_assignment_is_exclusive_audited_and_access_scoped`. The test does not cover concurrent requests.
- Manual financial transaction idempotency, conflicting key reuse, obligation cap and timezone validation are covered by `test_financial_transaction_is_idempotent_and_obligation_capped`.
- ADR two-party settlement consent and obligation creation are covered by `test_adr_settlement_requires_both_parties_and_creates_obligation`; multiple agreements and concurrent consent cases are not covered.
- In-app notifications are stored per user and can be marked read.
- Current frontend routes compile; public landing-page layout was inspected at desktop and mobile widths. Complainant detail deliberately avoids the unsafe internal timeline endpoint.
- Alembic reports the database at `1f35c8247942 (head)` and `alembic check` reports no new upgrade operations.

## Security and data-integrity findings

| Priority | Finding | Impact and evidence |
|---|---|---|
| **P1 – confidentiality** | Registry review notes are returned to complainants | The registry saves `payload.note` to complaint status history ([registry.py](../apps/api/app/api/routes/registry.py#L211)); the complainant timeline returns each history `note` ([complaints.py](../apps/api/app/api/routes/complaints.py#L438)). This contradicts the frontend’s staff-only warning and can expose internal notes. The UI avoids calling the endpoint, but API-level exposure remains. |
| **P1 – access control** | Finance is role-wide, not case-assignment scoped | `FINANCE_ROLES` admits all ADR officers and registry users to financial listing/reconciliation without checking that the case is assigned to them ([finance.py](../apps/api/app/api/routes/finance.py#L26)). This exposes sensitive financial records beyond the specification’s record-level permissions. |
| **P1 – financial integrity** | Multiple accepted agreements can create multiple obligations for one referral | Consent marks a given agreement accepted and inserts an obligation; there is no completed-referral guard or single-accepted-agreement-per-referral invariant ([adr.py](../apps/api/app/api/routes/adr.py#L188), [models.py](../apps/api/app/models/models.py#L386)). |
| **P1 – administrative control** | Last active administrator can be demoted and deactivated in one update | `update_user` changes role before checking the last-admin condition. The check then sees the new non-admin role and is skipped ([auth.py](../apps/api/app/api/routes/auth.py#L267)). This can remove the last administrator. |
| **P1 – workflow availability** | Registry clarification request fails with HTTP 500 | Reproduced against the SQLite test database by creating a complaint and posting to `/api/v1/registry/complaints/{id}/request-information`. Registry route accepts `complaint_id: str` and compares it to a UUID column ([registry.py](../apps/api/app/api/routes/registry.py#L71), [registry.py](../apps/api/app/api/routes/registry.py#L173)). A prior traceback identified SQLAlchemy UUID binding failing on the string value. PostgreSQL behavior was not independently probed. |
| **P1 – workflow integrity** | Complainant response can force an invalid state/history | The response route does not require an open request/current `awaiting_information` state, sets the complaint to `registry_review` unconditionally, and writes a hard-coded history `from_status` ([complaints.py](../apps/api/app/api/routes/complaints.py#L314)). This can corrupt case-registered or otherwise closed complaint state. |
| **P2 – session handling** | Logout revokes the refresh record but may not clear the browser cookie | The handler calls `response.delete_cookie(...)` and then returns a new `Response`, losing the mutated response headers ([auth.py](../apps/api/app/api/routes/auth.py#L193)). |
| **P2 – account recovery** | Password-reset request creates an unusable token | A raw reset token is created but only its hash is stored; no email is sent and the raw token is neither returned nor otherwise delivered ([auth.py](../apps/api/app/api/routes/auth.py#L226)). Reset also does not revoke existing sessions. |
| **P2 – assignment integrity** | One-active-investigator invariant is not database-enforced | The assignment table is unique on `(case_id, user_id)`, not on one active assignment per case ([models.py](../apps/api/app/models/models.py#L134)). The route locks matching assignment rows but not a common case row, leaving a concurrent insert race. |
| **P2 – deployment security** | Development secrets and cookie defaults are unsafe for production | Settings default to a placeholder JWT secret and `auth_cookie_secure=False` ([config.py](../apps/api/app/core/config.py#L8)); Compose includes development credentials and a placeholder secret. Startup does not reject production use of these values. |
| **P2 – abuse control** | Authentication rate limiter is process-local | Limits are stored in an in-memory dictionary/deque and only cover auth POST/PUT/PATCH requests ([rate_limit.py](../apps/api/app/core/rate_limit.py)). Limits do not coordinate across workers/replicas and retained client keys can accumulate. |
| **P2 – file security** | Upload checks are not equivalent to file validation/scanning | Storage is local ([storage.py](../apps/api/app/services/storage.py)); request MIME values are not proof of file content, and malware/OCR processing is not operational. Files are not protected by an implemented cloud-storage/encryption workflow. |
| **P2 – auditability** | Audit data is incomplete and mutable | `record_audit` fills basic fields but not metadata/before-after state ([auth.py](../apps/api/app/api/routes/auth.py#L48)); downloads and reads are not consistently audited, and no append-only DB control was found. |
| **P2 – CSRF assurance** | Cookie-based endpoints lack an explicit CSRF token | Refresh cookies use `SameSite=Strict`, which is a mitigation, but no explicit CSRF token or origin-validation control was identified for cookie-authenticated operations. Validate this against the deployment domain and threat model. |

## API and frontend integration issues

- OpenAPI generation reports **65 paths / 73 operations, 0 security schemes, 0 secured operations**. Tools and frontend consumers cannot infer bearer requirements from the schema.
- The UUID/string mismatch in registry routes causes a reproduced 500 on a core clarification path. Several other routes also use string annotations for UUID identifiers; normalize these to UUID types and test invalid IDs.
- Complainant APIs do not expose safe status history, information-request text/listing, or a document list. The frontend reports these limitations rather than displaying internal registry notes.
- Registry pre-registration document routes expose metadata but not a document-download action; the frontend says so.
- ADR session and agreement creation routes lack read/list routes. The ADR UI can only display records created during its current page session.
- Advocate access supports authorized case records/responses but does not expose complaint text/evidence or the complete requested-document workflow.
- `/api/v1/reports/overview` is a basic aggregate. Its transaction grouping sums by status/currency without netting refunds or separating transaction types; it is not a settlement or balance report.
- `POST /api/v1/notifications/{id}/retry` returns a pending status but does not deliver through the email provider.
- Password-reset API response claims instructions will be sent although no delivery/token handoff exists. The current frontend now explicitly says reset delivery is unavailable.
- Frontend has role-specific routes and records backend limitations, but authenticated workflows could not be exercised against an available local API. Its test script uses `node --test` and discovers **zero tests**.
- The frontend lint script is `next lint`; with the installed Next.js 16 CLI it fails because `lint` is treated as a project directory.

## Operational and documentation audit

- Docker Compose starts PostgreSQL, Redis and the API, but no web container or worker. Redis is configured but not consumed by an execution service.
- `.github` contains `CODEOWNERS` but no Actions workflow was found. GitHub’s branch settings page currently shows the classic protection rule was deleted and no ruleset is listed; direct commits to `main` are not gated by required checks/reviews.
- `docs/development-roadmap.md` still lists registration, complaint lifecycle and case assignment as future work despite their current implementation. API/architecture docs correctly disclose several provider limitations but overstate some permission/integration details and should be reconciled with the actual routes.
- The audit used repository code and current test environment; deployment secrets, hosting configuration, backups, retention policy, monitoring, incident response and formal privacy/legal controls were not independently verified.

## Automated and manual validation

| Check | Result |
|---|---|
| Backend `pytest -q` using `apps/api/.venv` | **14 passed**, 56 deprecation warnings (Starlette/httpx and pytest-asyncio event-loop policy warnings). |
| Alembic current revision | `1f35c8247942 (head)`. |
| `alembic check` | **No new upgrade operations detected.** |
| OpenAPI generation | **65 paths / 73 operations; 0 security schemes / 0 secured operations.** |
| Registry clarification SQLite probe | **HTTP 500**, reproduced. PostgreSQL path not independently tested. |
| Frontend production build and TypeScript | **Passed** at commit `56feaa3`; all configured App Router routes were generated. |
| Frontend `npm test` | **0 tests discovered.** |
| Frontend `npm run lint` | **Failed:** configured `next lint` command is incompatible with installed Next.js 16 CLI. |
| Browser check | Public landing page inspected at desktop/mobile widths; no horizontal overflow. Authenticated API workflows not validated because the local API was unavailable during that browser check. |

## Recommended remediation order

1. **Contain confidentiality and access risks:** stop returning internal status-history notes to complainants; create a dedicated public-safe progress response. Add assignment/case-level authorization to finance and ADR access paths.
2. **Restore lifecycle integrity:** fix UUID route types; add state guards for clarification responses and case registration; enforce valid transitions centrally and persist correct `from_status` values.
3. **Protect financial and administrative invariants:** enforce one accepted settlement per referral and one active investigator per case at the database level; make last-admin checks atomic and evaluate proposed role/active state together.
4. **Fix auth lifecycle:** return the mutated logout response, implement secure reset-token delivery and session revocation, validate production secrets/cookie flags at startup, and explicitly assess CSRF protections.
5. **Complete audit and file controls:** populate audit metadata/before-after values, cover sensitive downloads/reads, protect audit immutability, validate file signatures and connect malware scanning; move from local storage to a tested private object-store adapter.
6. **Implement real integrations and workers:** add provider adapters with contract tests, Redis-backed jobs, retry/dead-letter behavior and operational worker monitoring. Do not report queued records as completed work.
7. **Stabilize API contracts:** add response/request schemas, pagination, documented bearer security and consistent error/UUID behavior; update frontend API types from the generated contract.
8. **Close test and delivery gaps:** add endpoint tests for real JWT auth, ownership/role denial, reset/logout, registry lifecycle, concurrency, notification retries, and provider failures; add frontend tests and replace the invalid lint script. Add CI checks and re-enable branch protection before production.
9. **Reconcile documentation and institutional policy:** update the roadmap and API docs, document unresolved ACC policy decisions without inventing them, then conduct a PostgreSQL-backed end-to-end rehearsal and independent security/privacy review.

## Final assessment

TerraCase has a useful foundation and several test-supported workflow primitives, but the master specification’s definition of completion is not met. The API currently has a reproduced failure in registry clarification, a complainant-facing internal-note exposure, broad finance permissions, and settlement/admin integrity gaps. AI, external notifications, OCR, TTS, payment processing, cloud storage and background execution are not operational.

**Do not represent this repository as a production-ready complaint-management system until the P1 findings are resolved, the lifecycle is verified on PostgreSQL, and the missing integrations and deployment controls are either implemented or formally removed from the launch scope.**

## Follow-up on feature branch (2 December 2026)

The original findings and results above are a snapshot of the audited source revision and are retained for traceability. On the `feature/frontend-documentation` working branch, frontend/tooling follow-up now includes:

- Five Node built-in unit tests discovered and passing for the existing complaint-step validation and role-access helpers.
- The frontend test script now selects `tests/*.test.mjs`.
- The Next.js 16 lint command now uses ESLint directly. ESLint reports clean on the current frontend source.
- TypeScript checking passes.
- The production Next.js build passes and generates the checked-in App Router page set.
- The finance screen no longer presents inappropriate cross-currency/status totals and is restricted in the UI to administrators pending backend record-level authorization. This is a containment measure, not a backend security fix.
- The investigator dashboard presents the count of cases with deadlines rather than computing an unstable overdue count during render.
- Documentation now links the architecture, setup, workflow, security, API and contribution guides and states the known integration boundaries.

Backend pytest was rerun from `apps/api`: **14 passed, 56 deprecation warnings**. No PostgreSQL-backed end-to-end test was run as part of this follow-up. The confidentiality, finance authorization, ADR integrity, admin protection, registry clarification, response state, reset/logout, file-security, auditability, provider and worker findings above remain open unless separately fixed and verified on a later revision.

The GitHub repository was subsequently configured with an active ruleset on `main` that requires pull requests and code-owner approval, prevents updates/deletion/force pushes except through the owner bypass actor, and scopes the bypass to `okech-michael`. This does not constitute CI or automated test enforcement.

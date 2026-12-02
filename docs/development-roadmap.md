# Development roadmap

This roadmap is based on the checked-in API/frontend routes, dependency files, tests and the audit snapshot dated 1 December 2026. A route or screen is not considered complete until its behavior, authorization, error cases and integrations are verified. No ACC master specification was present in the checkout; confirm requirements and institutional policy with the product owner before treating this roadmap as authoritative acceptance criteria.

## P0 — Security and confidentiality

- Stop exposing internal registry/investigation notes in complainant-facing APIs; define an explicit public-safe status contract and negative tests.
- Enforce case/assignment-level authorization on finance and all ADR/advocate/document operations.
- Correct last-active-administrator enforcement atomically.
- Validate file content and size server-side; establish malware scanning and private storage controls.
- Require non-placeholder secrets, production-safe cookie flags and documented secret management.
- Fix logout cookie clearing, reset token delivery and reset-time session revocation.
- Review CSRF/origin protection, data retention and privacy controls with the deployment threat model.
- Complete audit logging of sensitive reads/downloads and changes; define tamper resistance.

## P0 — Workflow and data integrity

- Fix UUID parameter typing in registry clarification and test SQLite/PostgreSQL behavior.
- Enforce valid complaint response, registry review, case-registration and case-status transitions in the backend.
- Prevent multiple accepted agreements/obligations per referral where required by approved policy.
- Enforce the one-active-investigator invariant under concurrent updates.
- Verify notification retry and queued-work semantics; do not report pending records as delivered.

## P1 — Frontend completion

- Complete safe public complaint progress and information-request detail after backend contracts are available.
- Complete registry document access and pre-registration review interactions.
- Add advocate complaint/evidence and requested-document workflows after access policy and endpoints are defined.
- Add ADR session/agreement history and consent visibility.
- Expand reports and notification relationships when the API exposes safe, paginated contracts.
- Improve form, upload, loading, empty and API failure handling across all seven workspaces.
- Add browser-level authenticated tests for critical flows; Node helper tests alone do not verify UI/API behavior.

## P1 — Backend completion

- Add versioned, explicit request/response schemas, pagination, documented bearer security and stable error shapes.
- Add assisted Huduma intake, interviews, structured findings/recommendations and complete role-specific workflows as approved.
- Complete safe complaint document listing and information-request/response contracts.
- Build finance/ADR reports with correct currency, refunds and access boundaries.
- Add endpoint, negative-authorization, concurrency and PostgreSQL integration tests.

## P1 — AI and external integrations

- Implement approved, replaceable AI provider adapters with provenance, privacy review, error handling and evaluation.
- Add OCR and document classification with malware scanning and retry/dead-letter controls.
- Add TTS only after provider, worker, playback and accessibility requirements are approved.
- Integrate email/SMS delivery and secure password-reset token delivery.
- Add payment processor/callback handling only if approved; distinguish manual financial records from actual payments.
- Add private object storage if deployment requirements call for it.

## P1 — Testing, CI and release readiness

- Establish CI for backend tests, frontend tests, lint, type-check, build, migrations and security checks.
- Add authenticated end-to-end scenarios for each role and cross-role workflows.
- Verify PostgreSQL migrations and lifecycle behavior; SQLite probes do not establish PostgreSQL behavior.
- Add deployment hardening, monitoring, backups/restore tests, incident response and operational runbooks.
- Reconcile the full master specification and secure owner review before release.

## Current validation baseline

The audit snapshot reports 14 backend tests passing, Alembic at its reported head, and a frontend build/TypeScript pass at commit `56feaa3`; it also reports zero frontend tests discovered, a failing Next.js 16 lint script, no CI workflow and no authenticated end-to-end validation. Subsequent local work adds five helper tests, an ESLint CLI configuration/script and frontend changes, but these results must be re-run against the exact delivered revision.

Refer to [project audit](project-audit-report.md) for evidence and prioritization. Update this roadmap when an item is implemented and verified; retain unresolved findings until the fix and tests are confirmed.

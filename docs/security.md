# Security and privacy

## Data sensitivity

TerraCase is intended to handle complaints, identity/contact information, legal matter details, evidence, investigation records and financial data. Treat real records as sensitive. This repository does not establish that a deployment has completed legal, privacy, retention, hosting, incident-response or institutional approval.

Do not use production or identifiable complaint data in local development, tests, screenshots, AI prompts or public issues. Use synthetic data approved for testing.

## Existing controls observed in code

- Public self-registration assigns the complainant role; institutional roles require administration/bootstrap.
- Passwords use Argon2 hashing.
- Protected API operations use role dependencies and bearer access tokens.
- Refresh-session tokens are persisted as hashes and rotated; refresh uses an HttpOnly, SameSite-strict cookie.
- Complaint ownership and some case assignment checks are applied in API routes/services.
- Document storage uses private local storage keys rather than exposing filesystem paths.
- Some write operations persist audit records.
- Frontend workspace routes use role-aware navigation and route guards.

These controls are partial. Frontend guards are UX controls only; the backend must independently authorize every operation and record.

## Follow-up changes in the current worktree

The following changes have been tested locally but are not necessarily deployed:

- The complainant timeline now returns status and timestamp only; staff notes are omitted.
- Registry complaint path IDs and user-update IDs are parsed as UUIDs.
- Complaint information requests are returned only to the owning complainant, and responses must target an open request while the complaint is awaiting information.
- Finance endpoints are restricted to administrators; this is a system-wide admin role, not case-assignment-level authorization.
- Completed ADR referrals reject new settlement agreements and consent for unaccepted agreements.
- Combined demotion/deactivation of the last active administrator is rejected.
- Logout returns the cookie-deletion header, and password reset revokes active sessions.
- OpenAI and Gemini adapters are implemented behind `AI_EXTERNAL_PROCESSING_APPROVED=false` by default. Tests use mocked HTTP only; no live provider call was made.

The reset-token delivery limitation, production-secret validation, distributed rate limiting, file-content scanning, background workers, audit completeness and explicit CSRF/origin protection remain unresolved.

## Audit findings requiring remediation

The 1 December 2026 audit reports the following risks in the reviewed source snapshot; consult the follow-up section above for changes made afterward:

1. **Confidentiality:** registry review notes can be exposed through the complainant timeline endpoint.
2. **Authorization:** finance listing and reconciliation access is broader than case-level assignment.
3. **Financial integrity:** multiple accepted ADR agreements may create multiple obligations for a referral.
4. **Administrative integrity:** a combined account role/deactivation update can bypass the last-active-administrator check.
5. **Workflow integrity:** clarification has a reproduced UUID/string error; complainant responses can write an invalid status/history transition.
6. **Authentication lifecycle:** logout may not clear the cookie; reset tokens are not delivered and resets do not revoke all sessions.
7. **Production configuration:** placeholder JWT secrets and insecure cookie defaults are not rejected at startup.
8. **Abuse controls:** rate limiting is process-local and limited in scope.
9. **File security:** MIME checks are not content validation; malware scanning, OCR, cloud storage protections and full processing lifecycle are absent.
10. **Auditability:** before/after details, sensitive reads/downloads and append-only enforcement are incomplete.
11. **Cookie request protection:** explicit CSRF/origin validation was not identified; review the deployment threat model.
12. **API schema:** the audit found no OpenAPI bearer security scheme/operation declarations.

Consult [the audit report](project-audit-report.md) for code evidence and validation details. Findings refer to its audited snapshot; verify them against the exact deployed revision before relying on a fix or control.

## Integration and AI safety

The OpenAI and Gemini adapters are not proof of institutional approval or production readiness. External processing is disabled unless `AI_EXTERNAL_PROCESSING_APPROVED=true`; only synthetic complaint data has been used in mocked tests. Do not send real case material to an external provider until ACC approval, data-protection review, access controls and retention terms are in place. OCR, TTS, email/SMS delivery, payment processing, private cloud object storage and background workers are not operational.

Clearly label AI drafts and extracted data, preserve source references where possible, and require authorized human review. AI must not make final institutional decisions.

## Contributor rules

- Never commit `.env`, passwords, keys, tokens, private keys, real case data or identifying logs.
- Use least privilege; do not broaden access to work around an API denial.
- Keep internal notes and evidence separate from complainant-facing information.
- Validate file size/type/content server-side and store files outside public web roots.
- Avoid logging tokens, complaint content, uploaded document text or unnecessary personal data.
- Add authorization and negative tests alongside protected functionality.
- Report suspected vulnerabilities privately to the repository owner; do not publish exploit details or personal data in an issue.

## Production readiness

Do not deploy with example credentials, default secrets, insecure cookie settings, or without approved hosting, backups, retention, monitoring, recovery, access reviews and incident response. Complete the P1 security and data-integrity items and independent security/privacy review before real ACC records are used.

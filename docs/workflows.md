# Workflows and role boundaries

This describes the product's intended high-level workflow and the API/UI slices currently present. It is not a substitute for the ACC master specification, institutional policy, legal review or production acceptance. The referenced master specification (sections 3–29) was not included in this repository checkout.

## High-level complaint lifecycle

```mermaid
flowchart TD
    A[Complainant submission] --> B[Supporting documents]
    B --> C[Registry completeness and eligibility review]
    C -->|More information needed| D[Information request]
    D --> E[Complainant response and additional evidence]
    E --> C
    C -->|Ready for registry decision| F[Review]
    F -->|Registered| G[Formal case]
    G --> H[Investigator assignment]
    H --> I[Investigation, tasks, evidence and advocate response]
    I --> J[Officer-reviewed findings and next step]
    J -->|When referred and appropriate| K[ADR, proposals and party consent]
    J -->|Other applicable route| L[Resolution/closure]
    K --> L
```

The arrows represent intended process, not proof that all backend transition rules are enforced. The audit found gaps in clarification, registration prerequisites and response state integrity.

## Role responsibilities and boundaries

| Role | Intended operations | Important boundary |
|---|---|---|
| Complainant | Create a complaint; view own complaint; upload documents; respond to requests; view safe progress and notifications. | Must not receive internal registry/investigation notes, staff deliberations, other parties' restricted information or unapproved timeline history. Current API's timeline has an audited note-exposure finding. |
| Huduma staff | Potential assisted intake and assigned reporting functions. | A dedicated assisted-intake workflow is not present in the audited API. |
| Registry officer | Review queue, assess submissions, request information, record review and register formal cases. | Backend should require valid state and resolved prerequisites; clarification route needs verification/fix. |
| Investigator | Access assigned cases, authorized case files, tasks, notes, observations and briefings. | Assignment and document authorization must be enforced per case; interview and complete findings workflows are not implemented. |
| Advocate | View authorized matters and submit responses. | Access must be explicitly granted per matter; broader complaint/evidence and requested-document workflows are incomplete. |
| ADR officer | Access assigned referrals, schedule sessions, propose agreements, record outcomes. | Party consent must remain explicit and verifiable. Do not claim acceptance from proposal creation; history endpoints and some integrity controls are missing. |
| Finance | Maintain permitted obligations, instalments, transactions and reconciliation. | No payment is processed by the current manual-record flow. Finance case-level authorization is an audited gap. |
| Administrator | Manage supported accounts/categories and inspect audit/job/runtime information. | Backend must enforce administrator invariants and restrict sensitive administrative changes. |

## Current route groups

API routes are under `/api/v1`:

- `/complaints`: complainant intake, own records, documents, responses and assessment.
- `/registry`: queue, detail, information request, review and case registration.
- `/cases`: case listing/detail, documents, assignments, state and tasks.
- `/cases/{case_id}/investigation`: notes, evidence observations, written briefings and audio-request records.
- `/advocate`: authorized case list, responses and access management.
- `/adr`: referrals, session/agreement creation, consent and outcomes.
- `/finance`: obligations, instalments, transactions and reconciliation.
- `/notifications`: in-app listing/read state and retry request.
- `/reports`: overview and complaint aggregates.
- `/admin`: runtime, audit, job-record and complaint-category management.

See [API reference](api-documentation.md) for exact operations.

## AI and document workflow boundaries

| Capability | Current status |
|---|---|
| Complaint assessment/triage | Route and stored state exist; the configured provider implementation is unconfigured, so no operational AI assessment is produced. |
| UTF-8 plain-text extraction | Implemented locally. |
| PDF/image OCR | Not implemented. |
| Document classification/malware scanning | Not implemented as operational services. |
| Missing-information detection | Staff can record an information request; automated AI detection is not operational. |
| Complaint summary, evidence organization and allegation/response comparison | No operational AI provider or verified workflow. |
| Case chronology and source-linked AI output | Not implemented as an operational AI workflow. |
| Written investigator briefing | Deterministic records and approval operations exist; output is not an independently validated evidence finding. |
| Audio briefing/TTS | Request records may be queued when configured; no worker executes TTS and no complete playback flow exists. |

Treat extracted or generated content as unverified until a responsible person reviews it. Keep provenance to source documents and do not send sensitive records to an unapproved provider.

## Workflow design requirements for future changes

1. Define allowed states and transitions on the backend, including invalid transitions and concurrent requests.
2. Keep internal and public-facing views as distinct data contracts; never merely hide private fields with frontend CSS.
3. Enforce ownership, assignment and role checks on every API operation and download.
4. Persist the actor, action, timestamps and relevant state changes without leaking sensitive content into logs.
5. Represent pending, failed, retried and completed integrations as distinct states.
6. Add tests for both permitted and denied operations and for state-transition edge cases.

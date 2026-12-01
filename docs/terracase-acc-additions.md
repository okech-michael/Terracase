# TerraCase: ACC Challenge Implementation Brief

**Version:** 1.0
**Date:** 1 December 2026
**Audience:** TerraCase backend, frontend, AI/data and product team

## Executive recommendation

TerraCase should present itself as an ACC case-control system, not as a generic complaint portal with AI attached. The strongest demonstrable value is to compress the Commission's classification and reconciliation bottlenecks while preserving mandatory human decisions and a complete audit trail.

The MVP should implement this flow:

`Intake -> completeness and mandate check -> officer review -> Section 53 recommendation -> advocate notice and response -> financial reconciliation -> case disposition and reporting`

The system must recommend outcomes. Only an authorised officer or Commissioner may confirm a decision. No AI output may reject, discipline, adjudicate or risk-score a person.

## 1. Statute-native triage

**Priority:** P0

Add a review card for every complaint containing:

- Complaint category from the ACC taxonomy
- Recommendation: reject without substance, refer to the Disciplinary Committee, notify the advocate and require an answer, or advise the complainant to seek court remedies
- Reconciliation or fee dispute handling
- Out-of-mandate check for pure negligence, State Counsel, judges and other legally excluded matters
- Missing facts and documents
- Extracted amounts, dates, advocate name, law firm and matter reference
- Explanation with source clauses and a confidence label
- Officer decision, reason and timestamp

Section 53.4 of the Advocates Act should be represented as a decision model, not an unrestricted free-text prompt. The initial implementation may use rules for clear out-of-mandate cases and LLM structured extraction for evidence gathering.

**Data model additions**

- `triage_recommendations`: recommendation code, explanation, cited sources, confidence, model/provider, officer decision, reviewer and timestamps
- `mandate_checks`: category, result, rule references and reason
- `decision_reasons`: structured reason codes linked to final decisions

**API additions**

- `POST /complaints/{id}/triage`
- `GET /complaints/{id}/triage`
- `POST /complaints/{id}/triage/{review_id}/decision`

**Done when:** 50 to 100 synthetic cases have an independently checked labelled outcome; the demo shows an AI recommendation, an officer override and an immutable audit entry.

## 2. Backlog control engine

**Priority:** P0

Add a backlog dashboard that prioritises cases already carried forward:

- Age bands: 0-30, 31-60, 61-90, 91-180 and 180+ days
- Dormancy period based on the last substantive activity
- Overdue deadlines and missing advocate responses
- Priority queue with reason and owner
- “Files to clear this week” export
- Source for imported legacy complaints

Support CSV or Excel import for the existing case register. Preserve source reference, imported values, import batch and the mapping of unmapped rows. Do not silently overwrite existing records.

**Data model additions**

- `backlog_metrics` or calculated views for age and dormancy
- `case_deadlines`: deadline type, due date, status and completion
- `import_batches`: source, uploader, row count, mapping and outcome
- `case_priorities`: reason code, priority and assigned officer

**Done when:** the demo imports a 100-row synthetic register and produces aged queues, an overdue list and an activity summary without data loss.

## 3. Advocate response and service workflow

**Priority:** P0

Advocate notices must become operational records:

- Generate a notice from a template
- Record addressee, service channel, sent date and proof of service
- Set a response deadline
- Generate reminder days before and after the deadline
- Capture advocate response documents and comparison notes
- Escalate non-response to an assigned officer
- Optional advocate portal view for the case and response upload

The initial service mechanism may use email and SMS abstraction. Do not claim delivery until the provider confirms it.

**Done when:** a demo creates a notice, records service, schedules reminders, receives a response and updates the case deadline in the audit trail.

## 4. Statutory financial orders

**Priority:** P0

Build a financial reconciliation and order workflow for the dominant complaint type:

- Upload M-Pesa or bank statement, PDF or CSV
- Upload an advocate client-ledger extract
- Reconcile transactions with an explicit matched, partial and unmatched status
- Separate disputed from undisputed funds
- Ask whether the complainant already commenced civil proceedings over the same funds
- Generate a surrender-order draft only when the undisclosed funds or funds in dispute have been assessed
- Start a 14-day fee-note deadline when the file requires it
- Track an award or payment from determination through appeal or review
- Record recoveries and instalments

M-Pesa APIs should be an integration roadmap item. Initial reconciliation is uploaded-statement processing, not a live bank or M-Pesa connection.

**Data model additions**

- `financial_reconciliations`
- `reconciliation_transactions`
- `statutory_orders`
- `fee_note_deadlines`
- `payments` or `recovery_instalments`
- `civil_proceeding_checks`

**Done when:** a synthetic statement and advocate ledger produce matched and unmatched transactions, an explanation, a draft order and a 14-day fee-note timer.

## 5. Commissioner, hearing and recusal workflow

**Priority:** P1

Add roles and records required for formal hearings:

- Commissioner role
- Secretary role
- Conflict-of-interest declaration
- Automatic conflict alert and recusal requirement
- Hearing schedule
- Quorum check of at least two commissioners
- Hearing attendees and attendance
- Minutes and decision record
- Appeal or review window

Do not permit a hearing confirmation if the quorum or conflict check is unresolved.

**Done when:** the demo declares a conflict, blocks the conflicted Commissioner, schedules a valid hearing and records the final decision.

## 6. Advocate and repeat-case linking

**Priority:** P1

Create a restrained advocate profile linked to complaint and case records:

- Name, firm, advocate reference and validated status
- Normalised name and firm matching for suspected duplicates
- Linked complaints and matters
- LSK portal validation status and validation date
- Explicit officer confirmation of each link
- No automated guilt, discipline or risk score

This feature should support repeat-case review and file context. A link remains provisional until an officer confirms it.

**Done when:** two synthetic complaints link to the same advocate only after matching and officer confirmation, and the profile shows linked matters.

## 7. Quarterly report export

**Priority:** P1

Generate an export with the fields needed for the Commission's quarterly reporting:

- Complaints received
- Complaints carried forward
- Complaints classified
- Complaint categories
- Resolutions and closures
- Amounts recovered
- Average and median resolution time
- Backlog age bands
- Advocate responses overdue
- Hearings and determinations

Support CSV and a formatted PDF. Do not expose complainant or advocate PII in the public report.

**Done when:** the imported synthetic register generates a preview and export matching the agreed report template.

## 8. Evidence integrity and audit trail

**Priority:** P0

For every document:

- Generate SHA-256 hash
- Store original file, hash and upload metadata
- Record uploader, timestamp, source and category
- Prevent silent replacement
- Record view, download, assessment, review and export actions
- Use append-only application audit entries

Any document processing failure must remain visible and retryable. Do not mark an upload complete if hashing or storage failed.

## 9. Responsible AI and privacy

**Priority:** P0

- Redact names, National ID numbers, phone numbers and addresses before sending text to an external model
- Use a provider abstraction with a local or Kenya-hostable open-weights option
- Store model name, provider, prompt version and output references with every recommendation
- Require human review and an officer decision for every significant AI output
- Publish an AI-use and privacy notice in the application
- Complete a DPIA and cross-border transfer assessment before production
- Sign processor agreements with approved providers
- Include retention periods and a data-subject-request process
- Do not upload confidential case documents to unapproved external systems

The external LLM provider is the primary architecture to settle with the ACC before launch. The demo may use deterministic or local synthetic AI, provided the limitation is disclosed.

## 10. Access channels and accessibility

**Priority:** P1/P2

The MVP can be web-first. Add where practical:

- English and Kiswahili labels
- ACC Help Form-style required fields
- Assisted Huduma intake
- SMS or WhatsApp status checks
- Public case-status lookup using reference and an authentication factor
- Mobile layouts and keyboard-accessible forms

Treat SMS/WhatsApp integration as demo abstractions until an approved provider and delivery compliance are confirmed.

## Existing and new roles

TerraCase already has role/JWT foundations. Map the challenge's operational duties as follows:

- Complainant
- Huduma-assisted intake officer
- Registry officer
- Investigator
- ADR officer
- Commissioner
- Secretary
- Administrator

Enforce function-level access through FastAPI dependencies and test role boundaries.

## Suggested data entities

Use or extend existing entities:

- `Complaint`
- `ComplaintAssessment`
- `Case`
- `Document`
- `AuditLog`
- `Notification`
- `ComplaintStatusHistory`

Add:

- `TriageRecommendation`
- `AdvocateResponse`
- `AdvocateNotice`
- `CivilProceedingCheck`
- `FinancialReconciliation`
- `ReconciliationTransaction`
- `StatutoryOrder`
- `FeeNoteDeadline`
- `RecoveryInstalment`
- `Hearing`
- `HearingParticipant`
- `ConflictDeclaration`
- `LegacyImportBatch`
- `QuarterlyReportSnapshot`

## Proposed API groups

- `/api/v1/complaints` - intake, triage, documents and responses
- `/api/v1/cases` - assignment, deadlines, hearings and closure
- `/api/v1/advocates` - profile, validation and linked cases
- `/api/v1/finance` - statements, reconciliation and recovery tracking
- `/api/v1/orders` - statutory order draft and status
- `/api/v1/hearings` - scheduling, quorum and minutes
- `/api/v1/reports` - backlog and quarterly exports
- `/api/v1/imports` - CSV/Excel legacy register imports

## Ten-day delivery plan

| Day | Backend | AI/data | Frontend/demo |
|---|---|---|---|
| 1 | Verify process assumptions and schema; create migration skeleton | Label 50 synthetic complaint cases; define triage and extraction schemas | Build final MVP information architecture |
| 2 | Implement triage, mandate and audit entities | Implement deterministic/rule baseline and PII redaction | Build complaint and assessment review views |
| 3 | Advocate notice and response workflow | Calibrate triage baseline; test extraction | Build registry queue and case detail |
| 4 | Financial reconciliation imports | Implement transaction matching with confidence and explanations | Build reconciliation and statement views |
| 5 | Statutory order and fee-note templates | Prepare 100-row synthetic backlog import | Build order preview and 14-day timer |
| 6 | Commissioner/hearing records and recusal check | Add report metrics and aggregate queries | Build backlog dashboard and priority queue |
| 7 | Legacy import, validation and deduplication | Add evaluation report | Build import preview and Advocate profile |
| 8 | End-to-end integration and role tests | Tune rules; calculate honest metrics | Polish English/Kiswahili and mobile views |
| 9 | Failure tests, audit checks and data-seed reset | Prepare metric and limitation slides | Record five-minute demo; test fresh environment |
| 10 | Submission readiness and handover | Final test labels and evidence | Submit README, demo, deck and repository |

Submit a day early. Backup the demo data and a known-good local environment.

## Minimum acceptance tests

1. A complaint cannot be independently rejected or disposed of by the AI.
2. An officer can approve or override a Section 53 recommendation.
3. Pure-negligence matters are flagged out of mandate.
4. CSV import preserves source rows and rejects invalid mappings.
5. Dormant and overdue cases appear in the priority queue.
6. Advocate notice service, response deadline and reminder are auditable.
7. A civil-proceeding check is required before surrender-order generation.
8. Reconciliation generates matched, unmatched and disputed totals.
9. A hearing cannot proceed with two unconfirmed Commissioners or an unresolved conflict.
10. Quarterly export contains no PII and reconciles with the source dataset.
11. Every external AI call receives redacted text and has a provider/prompt record.
12. Document replacement cannot occur without a new immutable upload and audit event.

## Demo script

1. Open with the challenge context: 3,331 carried-forward files and a high proportion of money complaints.
2. Import a legacy register and reveal overdue/dormant files.
3. Open a synthetic withheld-funds complaint.
4. Show completeness checks and a statute-native recommendation.
5. Override or approve the recommendation as an officer.
6. Generate an advocate notice and show the response deadline.
7. Upload a synthetic statement and ledger to reconcile funds.
8. Generate a surrender-order draft and 14-day fee-note clock.
9. Show hearing quorum/conflict handling.
10. Export a quarterly report and explain limitations and human controls.

## Pitch metrics

- Triage accuracy against a labelled synthetic set
- Completeness extraction precision and recall
- Median time to produce an officer brief
- Percentage of backlog cases classified by age
- Reduction in manual reconciliation checks
- Reconciled versus disputed amount totals
- Zero unreviewed automated dispositions
- Percentage of actions represented in the audit trail

Report observed numbers honestly. Synthetic test data is not real-world evidence.

## Items to defer

- Live M-Pesa or bank API integration
- Audio briefings
- Voice transcription
- Automated risk profiling
- Predictive resolution forecasts
- Production TTS providers
- Automated advocacy or legal advice
- Full LSK system integration until validation is confirmed

## Verification caveats

Before the pitch or deployment, confirm the authoritative Advocates Act provision, current ACC procedure rules, Gazette publication, complaint taxonomy, Help Form, and required quarterly report format. The source numbers and future-dated guidance in team research should be presented only after confirmation against primary documents.

from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    PageBreak,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs" / "TerraCase-ACC-Implementation-Brief.pdf"


def setup_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="CoverTitle",
        parent=styles["Title"],
        fontName="Helvetica-Bold",
        fontSize=24,
        leading=29,
        textColor=colors.HexColor("#12372A"),
        alignment=TA_CENTER,
        spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="CoverSubtitle",
        parent=styles["Normal"],
        fontName="Helvetica",
        fontSize=11,
        leading=16,
        textColor=colors.HexColor("#4B5563"),
        alignment=TA_CENTER,
    ))
    styles.add(ParagraphStyle(
        name="Section",
        parent=styles["Heading1"],
        fontName="Helvetica-Bold",
        fontSize=15,
        leading=19,
        textColor=colors.HexColor("#12372A"),
        spaceBefore=7,
        spaceAfter=7,
    ))
    styles.add(ParagraphStyle(
        name="Subsection",
        parent=styles["Heading2"],
        fontName="Helvetica-Bold",
        fontSize=11,
        leading=14,
        textColor=colors.HexColor("#166534"),
        spaceBefore=5,
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="BodyCompact",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=8.6,
        leading=12,
        textColor=colors.HexColor("#1F2937"),
        spaceAfter=4,
    ))
    styles.add(ParagraphStyle(
        name="Small",
        parent=styles["BodyText"],
        fontName="Helvetica",
        fontSize=7.4,
        leading=9,
        textColor=colors.HexColor("#374151"),
        spaceAfter=2,
    ))
    styles.add(ParagraphStyle(
        name="Callout",
        parent=styles["BodyText"],
        fontName="Helvetica-Bold",
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#FFFFFF"),
        backColor=colors.HexColor("#166534"),
        borderPadding=7,
        spaceBefore=5,
        spaceAfter=7,
    ))
    return styles


def footer(canvas, doc):
    canvas.saveState()
    canvas.setStrokeColor(colors.HexColor("#D1D5DB"))
    canvas.setLineWidth(0.5)
    canvas.line(20 * mm, 15 * mm, 190 * mm, 15 * mm)
    canvas.setFont("Helvetica", 7)
    canvas.setFillColor(colors.HexColor("#6B7280"))
    canvas.drawString(20 * mm, 10 * mm, "TerraCase | ACC Challenge Implementation Brief")
    canvas.drawRightString(190 * mm, 10 * mm, f"{doc.page}")
    canvas.restoreState()


def P(text, style):
    return Paragraph(text, style)


def bullets(items, style):
    return [P(f"• {item}", style) for item in items]


def build():
    styles = setup_styles()
    doc = SimpleDocTemplate(
        str(OUTPUT),
        pagesize=A4,
        rightMargin=20 * mm,
        leftMargin=20 * mm,
        topMargin=18 * mm,
        bottomMargin=18 * mm,
        title="TerraCase ACC Challenge Implementation Brief",
        author="TerraSept Solutions",
    )

    story = []

    story += [
        Spacer(1, 35 * mm),
        P("TerraCase", styles["CoverTitle"]),
        P("ACC Challenge Implementation Brief", styles["CoverTitle"]),
        Spacer(1, 5 * mm),
        P("What to add, how to implement it, and how to prove the system fits the Commission's real bottlenecks", styles["CoverSubtitle"]),
        Spacer(1, 18 * mm),
        P("MVP architecture and 10-day delivery plan", styles["CoverSubtitle"]),
        Spacer(1, 45 * mm),
        P("Prepared for the TerraCase team", styles["CoverSubtitle"]),
        P("1 December 2026", styles["CoverSubtitle"]),
        PageBreak(),
    ]

    story.append(P("Executive recommendation", styles["Section"]))
    story.append(P(
        "TerraCase should present itself as an ACC case-control system, not a generic complaint portal with AI attached. "
        "The strongest demonstrable value is to compress the Commission's classification and reconciliation bottlenecks while "
        "preserving mandatory human decisions and a complete audit trail.",
        styles["BodyCompact"],
    ))
    story.append(P("MVP flow", styles["Subsection"]))
    story.append(P(
        "<b>Intake → completeness and mandate check → officer review → Section 53 recommendation → advocate notice and response "
        "→ financial reconciliation → disposition and reporting</b>",
        styles["Callout"],
    ))
    story.append(P(
        "The system must recommend outcomes. Only an authorised officer or Commissioner may confirm a decision. "
        "No AI output may reject, discipline, adjudicate or risk-score a person.",
        styles["BodyCompact"],
    ))
    story.append(P("Strength of the current TerraCase foundation", styles["Subsection"]))
    story += bullets([
        "Role and JWT foundations support institutional access control.",
        "Complaint, document, assessment, response, case and audit entities already exist.",
        "The provider abstraction can remain the integration boundary for AI and notifications.",
        "The Next.js/FastAPI/PostgreSQL stack is adequate for the 10-day MVP.",
    ], styles["BodyCompact"])
    story.append(P("Scope warning", styles["Subsection"]))
    story.append(P(
        "Do not build all twelve modules as parallel features. The strongest implementation is one connected flow: "
        "intake → triage → officer decision → advocate response → reconciliation → order → reporting.",
        styles["BodyCompact"],
    ))

    story.append(PageBreak())
    story.append(P("P0 additions: core challenge fit", styles["Section"]))

    story.append(P("1. Statute-native triage", styles["Subsection"]))
    story += bullets([
        "<b>Outcome:</b> recommend rejection without substance, referral to the Disciplinary Committee, advocate notice and answer, or court remedies.",
        "<b>Evidence:</b> extract amount, advocate, firm, dates, matter reference and missing evidence.",
        "<b>Rules:</b> explicit checks for pure negligence and other out-of-mandate matters.",
        "<b>Human control:</b> cite source clauses, show confidence and require an officer decision.",
        "<b>Audit:</b> store recommendation, provider, prompt version, reviewer, final decision and reason.",
    ], styles["BodyCompact"])
    story.append(P("<b>Existing surface:</b> extend ComplaintAssessment; add TriageRecommendation, MandateCheck and DecisionReason.", styles["Small"]))

    story.append(P("2. Backlog control engine", styles["Subsection"]))
    story += bullets([
        "Age bands: 0-30, 31-60, 61-90, 91-180 and 180+ days.",
        "Dormancy and last-substantive-activity queues.",
        "Overdue deadlines and missing advocate responses.",
        "CSV/Excel import for the existing register with a row mapping preview.",
        "Preserve source reference and import batch; never overwrite silently.",
        "Weekly “files to clear” export.",
    ], styles["BodyCompact"])
    story.append(P("<b>Existing surface:</b> extend Case and status history; add CaseDeadline and LegacyImportBatch.", styles["Small"]))

    story.append(P("3. Advocate notice and response", styles["Subsection"]))
    story += bullets([
        "Generate notices from controlled templates.",
        "Record addressee, service channel, sent date and proof of service.",
        "Set response deadlines and automatic reminders.",
        "Capture uploaded advocate responses and officer comparison notes.",
        "Escalate non-response to the assigned officer.",
    ], styles["BodyCompact"])

    story.append(P("4. Financial reconciliation", styles["Subsection"]))
    story += bullets([
        "Parse uploaded statements and advocate ledgers.",
        "Classify matched, partial and unmatched transactions.",
        "Separate disputed and undisputed funds.",
        "Ask whether civil proceedings cover the same funds.",
        "Draft surrender orders and start 14-day fee-note timers.",
        "Track awards, payments and recovery instalments.",
    ], styles["BodyCompact"])
    story.append(P("<b>Important:</b> M-Pesa/live bank APIs are roadmap items. The MVP reconciles uploaded PDFs or CSV files.", styles["Small"]))

    story.append(PageBreak())
    story.append(P("P0 additions: evidence and compliance", styles["Section"]))

    story.append(P("5. Evidence integrity", styles["Subsection"]))
    story += bullets([
        "SHA-256 hash at upload.",
        "Original file, hash, uploader, source, timestamp and category.",
        "New immutable upload for replacement; no silent overwrite.",
        "Append-only audit entries for view, download, process, review and export actions.",
        "Visible and retryable processing failures.",
    ], styles["BodyCompact"])

    story.append(P("6. Responsible AI", styles["Subsection"]))
    story += bullets([
        "Redact names, National ID numbers, addresses and phone numbers before external model calls.",
        "Provider abstraction for local or Kenya-hostable open-weights deployment.",
        "Store provider, model, prompt version and output reference.",
        "Human review and officer decision for every significant output.",
        "Privacy notice, DPIA, processor agreement and cross-border assessment before production.",
        "No confidential case document in an unapproved external system.",
    ], styles["BodyCompact"])

    story.append(P("7. Audit and privacy operational controls", styles["Subsection"]))
    story += bullets([
        "Retention schedule for complaints, documents, AI logs and decisions.",
        "Data-subject request and deletion workflow.",
        "Breach record and incident escalation.",
        "Role separation for complainant, investigator, registry, Secretary, Commissioner and administrator.",
        "Public reports must exclude complainant and advocate PII.",
    ], styles["BodyCompact"])

    story.append(P("Minimum hard acceptance rules", styles["Subsection"]))
    acceptance = [
        ["Rule", "Acceptance condition"],
        ["Automated decision", "AI cannot reject or dispose of a complaint"],
        ["Officer control", "Every recommendation has approve or override"],
        ["Mandate", "Pure-negligence matters are flagged out of mandate"],
        ["Backlog import", "Source rows and invalid mappings are preserved"],
        ["Reconciliation", "Matched, unmatched and disputed totals reconcile"],
        ["Order", "Civil proceedings check precedes surrender-order draft"],
        ["Evidence", "Hash and audit entry exist for every upload"],
    ]
    table = Table([[P(c, styles["Small"]) for c in row] for row in acceptance], colWidths=[38 * mm, 132 * mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#12372A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D1D5DB")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(table)

    story.append(PageBreak())
    story.append(P("P1 additions: formal process and scale", styles["Section"]))

    story.append(P("Commissioner and hearing workflow", styles["Subsection"]))
    story += bullets([
        "Add Commissioner and Secretary roles.",
        "Conflict-of-interest declaration and recusal.",
        "Automatic quorum check of at least two Commissioners.",
        "Hearing schedule, attendance, minutes and decision record.",
        "Appeal or review window linked to the outcome.",
    ], styles["BodyCompact"])

    story.append(P("Advocate-centred view", styles["Subsection"]))
    story += bullets([
        "Name, firm, advocate reference and validated status.",
        "Normalised matching for suspected duplicate profiles.",
        "Linked complaints and matters.",
        "LSK validation status and validation date.",
        "Officer confirmation for every link.",
        "No automated guilt, discipline or risk score.",
    ], styles["BodyCompact"])

    story.append(P("Quarterly report", styles["Subsection"]))
    story += bullets([
        "New and carried-forward complaints.",
        "Classified cases and category totals.",
        "Closures, resolutions and hearings.",
        "Amounts recovered and backlog age bands.",
        "Average and median resolution time.",
        "Overdue advocate responses.",
        "CSV and formatted PDF; exclude PII from the public report.",
    ], styles["BodyCompact"])

    story.append(P("Access channels", styles["Subsection"]))
    story += bullets([
        "English and Kiswahili labels.",
        "ACC Help Form-style fields.",
        "Assisted Huduma intake.",
        "Public status lookup with reference and authentication factor.",
        "SMS/WhatsApp status and response abstraction.",
        "Mobile and keyboard-accessible layouts.",
    ], styles["BodyCompact"])

    story.append(P("Roles and permissions", styles["Subsection"]))
    role_table = [
        ["Role", "Core responsibility"],
        ["Complainant", "Submit, upload, respond and track"],
        ["Huduma officer", "Assisted intake and completeness"],
        ["Registry officer", "Classification and case registration"],
        ["Investigator", "Review, notice, reconciliation and evidence"],
        ["ADR officer", "Reconciliation, settlement and instalments"],
        ["Commissioner", "Hearings, conflicts and determinations"],
        ["Secretary", "Notices, hearing administration and report data"],
        ["Administrator", "Users, configuration and audit access"],
    ]
    table = Table([[P(c, styles["Small"]) for c in row] for row in role_table], colWidths=[38 * mm, 132 * mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#166534")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D1D5DB")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(table)

    story.append(PageBreak())
    story.append(P("Data model additions", styles["Section"]))
    story.append(P("Extend existing TerraCase entities", styles["Subsection"]))
    story += bullets([
        "<b>ComplaintAssessment:</b> add structured triage outcome and source/reason fields.",
        "<b>Case:</b> add priority, age-at-import, last activity and assigned deadline.",
        "<b>Document:</b> add hash, chain-of-custody and immutable replacement behaviour.",
        "<b>AuditLog:</b> add prompt/provider references and export/import batch context.",
        "<b>Notification:</b> add delivery status and proof/provider message reference.",
    ], styles["BodyCompact"])
    story.append(P("Add the following entities", styles["Subsection"]))
    story += bullets([
        "TriageRecommendation",
        "MandateCheck",
        "DecisionReason",
        "AdvocateNotice",
        "AdvocateResponse",
        "CivilProceedingCheck",
        "FinancialReconciliation",
        "ReconciliationTransaction",
        "StatutoryOrder",
        "FeeNoteDeadline",
        "RecoveryInstalment",
        "Hearing",
        "HearingParticipant",
        "ConflictDeclaration",
        "LegacyImportBatch",
        "QuarterlyReportSnapshot",
    ], styles["BodyCompact"])
    story.append(P("Recommended API groups", styles["Subsection"]))
    story.append(P(
        "/complaints • /cases • /advocates • /finance • /orders • /hearings • /reports • /imports",
        styles["Callout"],
    ))

    story.append(PageBreak())
    story.append(P("Ten-day delivery plan", styles["Section"]))
    plan = [
        ["Day", "Backend", "AI/data", "Frontend/demo"],
        ["1", "Schema and migration skeleton", "Label 50 synthetic cases", "Finalise MVP screens"],
        ["2", "Triage and mandate entities", "Rules and PII redaction", "Assessment review UI"],
        ["3", "Notice and response workflow", "Calibrate extraction", "Registry queue"],
        ["4", "Statement reconciliation", "Transaction matching", "Reconciliation view"],
        ["5", "Order and fee-note model", "100-row synthetic import", "Order preview/timer"],
        ["6", "Hearing/quorum", "Backlog metrics", "Priority dashboard"],
        ["7", "Import, validation and dedup", "Evaluation report", "Advocate profile"],
        ["8", "Integration and role tests", "Tune rules and metrics", "Mobile polish"],
        ["9", "Failure/audit tests", "Evidence and slides", "Five-minute demo"],
        ["10", "Handover and submission", "Final test set", "README/deck/video"],
    ]
    table = Table([[P(c, styles["Small"]) for c in row] for row in plan], colWidths=[12 * mm, 54 * mm, 51 * mm, 53 * mm])
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#12372A")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.25, colors.HexColor("#D1D5DB")),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F3F4F6")]),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    story.append(table)
    story.append(Spacer(1, 5 * mm))
    story.append(P(
        "<b>Submission discipline:</b> submit a day early. Preserve a known-good environment and demo data.",
        styles["Callout"],
    ))

    story.append(PageBreak())
    story.append(P("Five-minute demo sequence", styles["Section"]))
    demo = [
        "Open with the backlog and money-complaint problem.",
        "Import a synthetic legacy register and reveal aged/dormant files.",
        "Open a synthetic withheld-funds complaint.",
        "Show completeness, missing evidence and a statute-native recommendation.",
        "Approve or override the recommendation as an officer.",
        "Generate an advocate notice and response deadline.",
        "Reconcile a synthetic statement and ledger.",
        "Generate a surrender-order draft and 14-day fee-note clock.",
        "Show conflict, quorum and hearing handling.",
        "Export a quarterly report and explain human controls.",
    ]
    story += bullets(demo, styles["BodyCompact"])

    story.append(P("Metrics to report", styles["Subsection"]))
    story += bullets([
        "Triage accuracy against an independently labelled synthetic set.",
        "Completeness extraction precision and recall.",
        "Median time to generate an officer brief.",
        "Backlog cases classified by age band.",
        "Manual reconciliation checks replaced by matched totals.",
        "Disputed versus undisputed amount totals.",
        "Percentage of actions present in the audit trail.",
        "Zero unreviewed automated dispositions.",
    ], styles["BodyCompact"])

    story.append(P("Defer these items", styles["Subsection"]))
    story += bullets([
        "Live M-Pesa/bank APIs.",
        "Audio briefings and transcription.",
        "Automated risk profiling.",
        "Predictive resolution forecasts.",
        "Production text-to-speech.",
        "Automated legal advice.",
        "Full LSK integration until validation is confirmed.",
    ], styles["BodyCompact"])

    story.append(P("Final pitch message", styles["Subsection"]))
    story.append(P(
        "TerraCase does not replace the Commission's judgment. It gives each officer a complete, traceable, statute-mapped "
        "case file so that routine backlog and financial work can move faster without weakening legal integrity.",
        styles["Callout"],
    ))

    story.append(PageBreak())
    story.append(P("Verification and handover checklist", styles["Section"]))
    story += bullets([
        "Confirm the authoritative Advocates Act text and Section 53 powers.",
        "Confirm current ACC procedure rules and commissioner quorum.",
        "Verify Gazette backlog figures against the primary quarterly notice.",
        "Confirm complaint taxonomy and Help Form fields.",
        "Confirm required quarterly report format.",
        "Confirm whether civil proceedings stop surrender-order jurisdiction.",
        "Confirm an approved production AI/provider strategy.",
        "Confirm data hosting, DPIA and processor requirements.",
        "Confirm sample datasets and the submission format.",
        "Add a handover pack: setup, architecture, test data, limitations and roadmap.",
    ], styles["BodyCompact"])

    story.append(P("Acceptance tests to automate", styles["Subsection"]))
    story += bullets([
        "AI cannot independently reject or dispose of a complaint.",
        "Officer approve/override creates an audit entry.",
        "Pure-negligence matter is identified out of mandate.",
        "CSV import preserves source rows and invalid mappings.",
        "Dormant and overdue cases enter priority queues.",
        "Notice, service and response deadlines are complete.",
        "Civil proceedings check precedes surrender-order draft.",
        "Reconciliation totals and unmatched records are accurate.",
        "Conflict/quorum blocks invalid hearing confirmation.",
        "Document replacement does not alter the original hash.",
    ], styles["BodyCompact"])

    story.append(P("Source-status notice", styles["Subsection"]))
    story.append(P(
        "This brief prioritises features for the ACC challenge. It does not replace legal advice or verify unconfirmed primary "
        "sources. The team should confirm the statute, procedure rules, Gazette notice and Commission process before production or "
        "before repeating figures in the pitch.",
        styles["BodyCompact"],
    ))

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    print(OUTPUT)


if __name__ == "__main__":
    build()

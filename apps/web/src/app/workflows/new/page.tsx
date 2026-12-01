"use client";

import { FormEvent, Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";

const workflowLabels: Record<string, string> = {
  hearing_brief: "Hearing briefing",
  evidence_import: "Import evidence",
  mediation: "Mediation scheduling",
  advocate_response: "Advocate response",
  assisted_intake: "Assisted complaint intake",
  public_awareness: "Public awareness material",
  advocate_integrity: "Advocate integrity information",
  good_standing: "Certificate of good standing request",
  tribunal_follow_up: "Tribunal order follow-up",
};

const roleWorkflows: Record<string, string[]> = {
  complainant: ["public_awareness", "advocate_integrity"],
  huduma_staff: ["assisted_intake", "public_awareness"],
  registry_officer: ["advocate_integrity"],
  investigator: ["hearing_brief", "evidence_import", "tribunal_follow_up"],
  adr_officer: ["mediation"],
  advocate: ["advocate_response", "good_standing"],
  admin: ["advocate_integrity", "tribunal_follow_up"],
};
type AssignedCase = { id: string; reference: string; status: string };

function NewWorkflowForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user, accessToken, authorizedRequest } = useAuth();
  const initialType = searchParams.get("type") ?? "";
  const allowedTypes = roleWorkflows[user?.role ?? ""] ?? [];
  const [workflowType, setWorkflowType] = useState(initialType);
  const [title, setTitle] = useState("");
  const [caseReference, setCaseReference] = useState("");
  const [details, setDetails] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [assignedCases, setAssignedCases] = useState<AssignedCase[]>([]);
  const [generateAi, setGenerateAi] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const needsCase = ["hearing_brief", "evidence_import", "mediation", "advocate_response", "tribunal_follow_up"].includes(workflowType);

  useEffect(() => {
    if (!needsCase) {
      setAssignedCases([]);
      setCaseReference("");
      return;
    }
    authorizedRequest<AssignedCase[]>("/api/v1/workflows/cases")
      .then((result) => {
        setAssignedCases(result);
        setCaseReference((current) => current || result[0]?.reference || "");
      })
      .catch((caught) => setError(caught instanceof Error ? caught.message : "Unable to load assigned cases"));
  }, [needsCase, authorizedRequest]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (workflowType === "evidence_import") {
        if (!file) throw new Error("Choose an evidence file to upload.");
        const formData = new FormData();
        formData.set("case_reference", caseReference);
        formData.set("title", title);
        formData.set("details", details);
        formData.set("file", file);
        const response = await fetch("/api/v1/workflows/evidence", {
          method: "POST",
          headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
          body: formData,
        });
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          throw new Error(body.detail ?? "Unable to import evidence");
        }
        await response.json();
      } else {
        await authorizedRequest("/api/v1/workflows", {
          method: "POST",
          body: JSON.stringify({
            workflow_type: workflowType,
            title,
            case_reference: caseReference || null,
            details,
            scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
            generate_ai: generateAi,
          }),
        });
      }
      router.push("/workflows");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save this workflow");
    } finally {
      setLoading(false);
    }
  }

  return (
    <DashboardShell title="Create workflow draft" roleLabel={user?.role ?? "Staff"}>
      <div className="page-toolbar">
        <div><h2>ACC professional services</h2><p>Prepare a record for review. AI-generated text is advisory and never files or schedules anything on its own.</p></div>
        <Link href="/workflows" className="secondary-button">Back to work queue</Link>
      </div>
      {!allowedTypes.length ? (
        <section className="panel"><p>Your account does not have a workflow available here.</p></section>
      ) : (
        <form className="panel workflow-form" onSubmit={submit}>
          <label className="field">
            <span>Service or action</span>
            <select value={workflowType} onChange={(event) => setWorkflowType(event.target.value)} required>
              <option value="" disabled>Choose an ACC workflow</option>
              {allowedTypes.map((type) => <option key={type} value={type}>{workflowLabels[type]}</option>)}
            </select>
          </label>
          <label className="field">
            <span>Title</span>
            <input value={title} onChange={(event) => setTitle(event.target.value)} minLength={5} maxLength={255} required />
          </label>
          {needsCase && (
            <label className="field">
              <span>Assigned case</span>
              <select value={caseReference} onChange={(event) => setCaseReference(event.target.value)} required>
                <option value="" disabled>Select a case assigned to you</option>
                {assignedCases.map((item) => <option key={item.id} value={item.reference}>{item.reference} · {item.status}</option>)}
              </select>
              {assignedCases.length === 0 && <small>Registry must assign a case to your role before you can create this case action.</small>}
            </label>
          )}
          {workflowType === "mediation" && (
            <label className="field">
              <span>Candidate session date and time (the mediator confirms before scheduling)</span>
              <input type="datetime-local" value={scheduledAt} onChange={(event) => setScheduledAt(event.target.value)} required />
            </label>
          )}
          <label className="field">
            <span>{workflowType === "advocate_response" ? "Response notes" : workflowType === "mediation" ? "Party availability and issues for determination" : "Relevant facts, requirements, or notes"}</span>
            <textarea rows={7} value={details} onChange={(event) => setDetails(event.target.value)} minLength={10} maxLength={8000} required />
          </label>
          {workflowType === "evidence_import" && (
            <label className="field">
              <span>Evidence document (PDF, image, DOCX, or text; max 10 MB)</span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png,.docx,.txt" onChange={(event) => setFile(event.target.files?.[0] ?? null)} required />
            </label>
          )}
          {workflowType !== "evidence_import" && (
            <label className="workflow-ai-toggle">
              <input type="checkbox" checked={generateAi} onChange={(event) => setGenerateAi(event.target.checked)} />
              Ask Lawly to prepare an editable draft for human review
            </label>
          )}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button type="submit" className="solid-button" disabled={loading || !workflowType || (needsCase && assignedCases.length === 0)}>
            {loading ? "Saving..." : workflowType === "mediation" ? "Propose mediation" : "Save for review"}
          </button>
        </form>
      )}
    </DashboardShell>
  );
}

export default function NewWorkflowPage() {
  return (
    <ProtectedRoute role={["admin", "registry_officer", "complainant", "huduma_staff", "investigator", "adr_officer", "advocate"]}>
      <Suspense fallback={<main className="workspace"><p>Loading workflow...</p></main>}>
        <NewWorkflowForm />
      </Suspense>
    </ProtectedRoute>
  );
}

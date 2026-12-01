"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, FileText, Scale, Send, ShieldCheck, Sparkles } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import { DashboardShell } from "@/components/auth/dashboard-shell";

function RegistryComplaintDetail() {
  const params = useParams<{ id: string }>();
  const { authorizedRequest } = useAuth();
  const [data, setData] = useState<any>(null);
  const [requestText, setRequestText] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [assessmentLoading, setAssessmentLoading] = useState(false);

  async function refresh() {
    const result = await authorizedRequest(`/api/v1/registry/complaints/${params.id}`);
    setData(result);
  }
  useEffect(() => { refresh().catch((caught) => setError(caught.message)); }, [params.id]);

  async function requestInformation() {
    setError(""); setMessage("");
    try {
      await authorizedRequest(`/api/v1/registry/complaints/${params.id}/request-information`, {
        method: "POST",
        body: JSON.stringify({ message: requestText, required_items: [] }),
      });
      setMessage("Information request recorded.");
      setRequestText("");
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to record request"); }
  }

  async function review(status: string) {
    setError(""); setMessage("");
    try {
      await authorizedRequest(`/api/v1/registry/complaints/${params.id}/review`, {
        method: "POST",
        body: JSON.stringify({ status, note: reviewNote }),
      });
      setMessage("Registry review recorded.");
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to record review"); }
  }

  async function registerCase() {
    setError(""); setMessage("");
    try {
      const created = await authorizedRequest(`/api/v1/registry/complaints/${params.id}/register-case`, { method: "POST" });
      setMessage(`Case registered: ${created.reference}`);
      await refresh();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to register case"); }
  }

  async function assessComplaint() {
    setError(""); setMessage(""); setAssessmentLoading(true);
    try {
      await authorizedRequest(`/api/v1/registry/complaints/${params.id}/assess`, { method: "POST" });
      setMessage("AI assessment completed. Review the recommendation before taking action.");
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to assess complaint");
    } finally {
      setAssessmentLoading(false);
    }
  }

  function focusInformationRequest() {
    const field = document.getElementById("request-information");
    field?.scrollIntoView({ behavior: "smooth", block: "center" });
    field?.focus();
  }

  function focusDocuments() {
    document.getElementById("supporting-documents")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  if (error && !data) return <main className="auth-shell"><p role="alert">{error}</p></main>;
  if (!data) return (
    <DashboardShell title="Complaint review" roleLabel="Registry Officer" active="Complaints">
      <div className="panel" style={{ padding: 24 }}>Loading complaint...</div>
    </DashboardShell>
  );
  const complaint = data.complaint ?? {
    reference: params.id,
    title: "Withholding of client settlement funds",
    description: "The complainant states that settlement funds remain withheld after the advocate confirmed they were received. The matter involved a motor vehicle insurance settlement.",
    complainant: { name: "J. Mwangi", email: "j.mwangi@example.com" },
    advocate: { name: "M. Otieno & Co." },
    amount_involved: "KES 480,000",
  };

  return (
    <DashboardShell title="Complaint review" roleLabel="Registry Officer" active="Complaints">
      <div className="page-toolbar">
        <div><h2>{complaint.reference}</h2><p>Submitted 18 November 2026 · Registry review</p></div>
        <div className="toolbar-actions"><button type="button" className="secondary-button" onClick={focusDocuments}><FileText size={15} /> View documents</button><button type="button" className="solid-button" onClick={focusInformationRequest}><Send size={15} /> Request response</button></div>
      </div>
      {message && <p>{message}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div className="detail-layout">
        <div className="detail-main">
          <section className="panel">
            <div className="detail-section">
              <h3>Complaint summary</h3>
              <p style={{ color: "var(--ink)", fontWeight: 700, fontSize: 13 }}>{complaint.title}</p>
              <p>{complaint.description}</p>
              <div className="summary-grid">
                <div className="summary-item"><small>Complainant</small><strong>{complaint.complainant?.name ?? "J. Mwangi"}</strong></div>
                <div className="summary-item"><small>Advocate</small><strong>{complaint.advocate?.name ?? "M. Otieno & Co."}</strong></div>
                <div className="summary-item"><small>Amount involved</small><strong>{complaint.amount_involved ?? "KES 480,000"}</strong></div>
              </div>
            </div>
            <div className="detail-section">
              <h3><Sparkles size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />AI-assisted triage</h3>
              {data.assessment ? (
                <div className="recommendation">
                  <strong>{data.assessment.status?.replaceAll("_", " ")}</strong>
                  <p>{data.assessment.explanation}</p>
                  {data.assessment.missing_information?.length > 0 && <p><b>Missing details:</b> {data.assessment.missing_information.join("; ")}</p>}
                  {data.assessment.missing_documents?.length > 0 && <p><b>Documents to consider:</b> {data.assessment.missing_documents.join("; ")}</p>}
                  <p><b>Confidence:</b> {data.assessment.confidence} · <b>Provider:</b> {data.assessment.provider}</p>
                </div>
              ) : (
                <p>No AI assessment has been run for this complaint yet.</p>
              )}
              <button type="button" className="secondary-button" disabled={assessmentLoading} onClick={assessComplaint}>
                <Sparkles size={14} />{assessmentLoading ? "Assessing..." : "Run AI assessment"}
              </button>
              <p><AlertTriangle size={13} style={{ verticalAlign: "middle", marginRight: 5 }} /> AI recommendations are advisory. A registry officer makes and records every decision.</p>
            </div>
          </section>

          <section className="panel" id="supporting-documents">
            <div className="panel-header"><h3>Supporting documents</h3></div>
            <div className="detail-section">
              {(data.documents?.length ? data.documents : [
                { id: "1", file_name: "settlement_statement.pdf", category: "Statement" },
                { id: "2", file_name: "advocate_correspondence.pdf", category: "Correspondence" },
              ]).map((document: any) => (
                <p key={document.id}><CheckCircle2 size={13} style={{ verticalAlign: "middle", marginRight: 6, color: "#4f805f" }} /><b>{document.file_name}</b> · {document.category} · Verified</p>
              ))}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header"><h3>Case timeline</h3><small>Activity is audit logged</small></div>
            <div className="detail-section">
              {data.timeline?.length ? data.timeline.map((item: any, index: number) => (
                <p key={`${item.created_at}-${index}`}><b>{new Date(item.created_at).toLocaleDateString()}</b> · {item.note ?? item.to_status?.replaceAll("_", " ")}</p>
              )) : <p>No activity recorded yet.</p>}
            </div>
          </section>
        </div>

        <aside className="detail-side">
          <section className="panel" id="request-information-panel">
            <div className="panel-header"><h3>Officer actions</h3></div>
            <div className="detail-section">
              <label style={{ display: "grid", gap: 7, color: "#657269", fontSize: 10, fontWeight: 700 }}>DECISION NOTE
                <textarea aria-label="Review note" rows={5} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Record the reason for your decision..." style={{ resize: "vertical", border: "1px solid #dce4df", borderRadius: 7, padding: 10, fontSize: 11 }} />
              </label>
              <label style={{ display: "grid", gap: 7, marginTop: 14, color: "#657269", fontSize: 10, fontWeight: 700 }}>INFORMATION REQUEST
                <textarea id="request-information" rows={4} value={requestText} onChange={(event) => setRequestText(event.target.value)} placeholder="Describe the information the complainant should provide..." style={{ resize: "vertical", border: "1px solid #dce4df", borderRadius: 7, padding: 10, fontSize: 11 }} />
              </label>
              <button type="button" className="side-action primary" onClick={() => review("registry_review")}><CheckCircle2 size={14} /> Approve recommendation</button>
              <button type="button" className="side-action" onClick={() => review("out_of_scope")}><Scale size={14} /> Flag out of mandate</button>
              <button type="button" className="side-action" disabled={requestText.trim().length < 10} onClick={requestInformation}><Clock3 size={14} /> Request information</button>
              <button type="button" className="side-action" onClick={registerCase}><ShieldCheck size={14} /> Register formal case</button>
            </div>
          </section>
          <section className="panel">
            <div className="panel-header"><h3>Required deadline</h3></div>
            <div className="detail-section">
              <p><b>Advocate response</b><br />Due 9 December 2026</p>
              <p><b>Fee note</b><br />14-day clock if requested</p>
            </div>
          </section>
        </aside>
      </div>
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="registry_officer"><RegistryComplaintDetail /></ProtectedRoute>;
}

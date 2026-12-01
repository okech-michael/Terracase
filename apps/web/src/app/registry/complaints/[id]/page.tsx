"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";

function RegistryComplaintDetail() {
  const params = useParams<{ id: string }>();
  const { authorizedRequest } = useAuth();
  const [data, setData] = useState<any>(null);
  const [requestText, setRequestText] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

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

  if (error && !data) return <main className="auth-shell"><p role="alert">{error}</p></main>;
  if (!data) return <main className="auth-shell"><p>Loading complaint...</p></main>;
  const complaint = data.complaint;

  return (
    <main style={{ padding: "32px 40px", maxWidth: 1100, margin: "0 auto" }}>
      <p style={{ color: "var(--muted)", margin: 0 }}>Registry review</p>
      <h1 style={{ fontSize: 24 }}>{complaint.reference}</h1>
      {message && <p>{message}</p>}
      {error && <p className="auth-error" role="alert">{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
        <section style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20 }}>
          <h2>{complaint.title}</h2><p>{complaint.description}</p>
          <p><strong>Complainant:</strong> {complaint.complainant.name} ({complaint.complainant.email})</p>
          <p><strong>Advocate:</strong> {complaint.advocate.name || "Not provided"}</p>
          {complaint.amount_involved && <p><strong>Amount involved:</strong> {complaint.amount_involved}</p>}
        </section>
        <aside style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20 }}>
          <h2>Actions</h2>
          <textarea aria-label="Information request" rows={5} value={requestText} onChange={(event) => setRequestText(event.target.value)} placeholder="Specific information required" style={{ width: "100%" }} />
          <button type="button" className="primary-button" onClick={requestInformation}>Request information</button>
          <textarea aria-label="Review note" rows={3} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} placeholder="Internal or procedural review note" style={{ width: "100%", marginTop: 16 }} />
          <button type="button" className="primary-button" onClick={() => review("registry_review")}>Mark ready for review</button>
          <button type="button" className="primary-button" onClick={() => review("out_of_scope")}>Flag potential out of scope</button>
          <button type="button" className="primary-button" onClick={registerCase}>Register formal case</button>
        </aside>
      </div>
      <section style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20, marginTop: 16 }}>
        <h2>Supporting documents</h2>
        {data.documents.length ? data.documents.map((document: any) => <p key={document.id}>{document.file_name} — {document.category}</p>) : <p style={{ color: "var(--muted)" }}>No documents uploaded.</p>}
      </section>
      <section style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20, marginTop: 16 }}>
        <h2>AI assessment</h2>
        {data.assessment ? <p>{data.assessment.explanation}</p> : <p style={{ color: "var(--muted)" }}>No assessment has been generated.</p>}
      </section>
    </main>
  );
}

export default function Page() {
  return <ProtectedRoute role="registry_officer"><RegistryComplaintDetail /></ProtectedRoute>;
}

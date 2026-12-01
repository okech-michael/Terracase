"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";

function ComplaintDetail() {
  const params = useParams<{ id: string }>();
  const { authorizedRequest } = useAuth();
  const [complaint, setComplaint] = useState<any>(null);
  const [assessment, setAssessment] = useState<any>(null);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    authorizedRequest(`/api/v1/complaints/${params.id}`)
      .then(setComplaint)
      .catch((caught) => setError(caught.message));
    authorizedRequest(`/api/v1/complaints/${params.id}/assessment`).then(setAssessment).catch(() => {});
    authorizedRequest(`/api/v1/complaints/${params.id}/timeline`).then(setTimeline).catch(() => {});
  }, [params.id]);

  if (error) return <main className="auth-shell"><p role="alert">{error}</p></main>;
  if (!complaint) return <main className="auth-shell"><p>Loading complaint...</p></main>;

  return (
    <main style={{ padding: "32px 40px", maxWidth: 1000, margin: "0 auto" }}>
      <p style={{ color: "var(--muted)", margin: 0 }}>Complaint</p>
      <h1 style={{ fontSize: 24 }}>{complaint.reference}</h1>
      <p><strong>{complaint.status.replaceAll("_", " ")}</strong>{complaint.case_reference ? ` — Case ${complaint.case_reference}` : ""}</p>
      <section style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20, marginTop: 20 }}>
        <h2>{complaint.title}</h2><p>{complaint.description}</p>
        <p><strong>Category:</strong> {complaint.category}</p>
        {complaint.advocate_name && <p><strong>Advocate:</strong> {complaint.advocate_name}</p>}
      </section>
      <section style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20, marginTop: 16 }}>
        <h2>AI completeness assessment</h2>
        {assessment ? <p>{assessment.explanation}</p> : <p style={{ color: "var(--muted)" }}>No assessment has been generated yet.</p>}
      </section>
      <section style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20, marginTop: 16 }}>
        <h2>Status timeline</h2>
        {timeline.length ? timeline.map((item, index) => <p key={index}><strong>{item.to_status.replaceAll("_", " ")}</strong><br /><small>{item.note}</small></p>) : <p style={{ color: "var(--muted)" }}>No status updates are available.</p>}
      </section>
    </main>
  );
}

export default function Page() {
  return <ProtectedRoute role="complainant"><ComplaintDetail /></ProtectedRoute>;
}

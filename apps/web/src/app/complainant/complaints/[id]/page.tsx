"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { AlertTriangle, FileText, Scale } from "lucide-react";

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
    <DashboardShell title="Complaint status" roleLabel="Complainant" active="Complaints">
      <div className="detail-layout">
        <div className="detail-main">
          <section className="panel">
            <div className="detail-section detail-banner">
              <div><h2>{complaint.title}</h2><p>{complaint.reference}{complaint.case_reference ? ` · Case ${complaint.case_reference}` : ""}</p></div>
              <span className="status-pill blue">{complaint.status.replaceAll("_", " ")}</span>
            </div>
            <div className="detail-section">
              <h3>Complaint details</h3>
              <p>{complaint.description}</p>
              <div className="summary-grid">
                <div className="summary-item"><small>Category</small><strong>{complaint.category}</strong></div>
                <div className="summary-item"><small>Advocate</small><strong>{complaint.advocate_name ?? "Not provided"}</strong></div>
                <div className="summary-item"><small>Amount involved</small><strong>{complaint.amount_involved ?? "Not provided"}</strong></div>
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="panel-header"><h3><Scale size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />Completeness assessment</h3></div>
            <div className="detail-section">
              {assessment ? (
                <>
                  <div className="recommendation"><strong>{assessment.status?.replaceAll("_", " ")}</strong><p>{assessment.explanation}</p></div>
                  <p><AlertTriangle size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />AI output is for officer review and does not decide the complaint.</p>
                </>
              ) : <p style={{ color: "#89958e" }}>No assessment has been generated yet. Registry review may take additional time.</p>}
            </div>
          </section>
        </div>
        <aside className="detail-side">
          <section className="panel">
            <div className="panel-header"><h3>Status timeline</h3></div>
            <div className="timeline-list">
              {timeline.length ? timeline.map((item, index) => (
                <div className="timeline-row" key={index}><span className="timeline-dot" /><div><strong>{item.to_status.replaceAll("_", " ")}</strong><small>{item.note}</small></div></div>
              )) : (
                <div className="timeline-row"><span className="timeline-dot" /><div><strong>Submitted</strong><small>Your complaint is recorded in TerraCase.</small></div></div>
              )}
            </div>
          </section>
          <section className="panel">
            <div className="panel-header"><h3>Supporting documents</h3></div>
            <div className="detail-section"><p><FileText size={13} style={{ verticalAlign: "middle", marginRight: 5 }} />Upload documents after submitting additional information.</p></div>
          </section>
        </aside>
      </div>
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="complainant"><ComplaintDetail /></ProtectedRoute>;
}

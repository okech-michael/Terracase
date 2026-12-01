"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

const workflowLabels: Record<string, string> = {
  hearing_brief: "Hearing briefing",
  evidence_import: "Evidence record",
  mediation: "Mediation",
  advocate_response: "Advocate response",
  assisted_intake: "Assisted complaint intake",
  public_awareness: "Public awareness",
  advocate_integrity: "Advocate integrity information",
  good_standing: "Good standing request",
  tribunal_follow_up: "Tribunal follow-up",
};

function WorkQueueContent() {
  const { user, accessToken, authorizedRequest } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  async function refresh() {
    setError("");
    try {
      setItems(await authorizedRequest("/api/v1/workflows"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load workflow records");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("q") ?? "");
    setTypeFilter(params.get("type") ?? "");
    void refresh();
  }, []);

  async function review(id: string, decision: "approve" | "request_changes") {
    try {
      await authorizedRequest(`/api/v1/workflows/${id}/review`, {
        method: "POST",
        body: JSON.stringify({ decision }),
      });
      await refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to update review status");
    }
  }

  async function downloadEvidence(id: string, filename: string) {
    try {
      const response = await fetch(`/api/v1/workflows/${id}/evidence`, {
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      if (!response.ok) throw new Error("Unable to download evidence");
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to download evidence");
    }
  }

  const types = (user?.role === "investigator")
    ? ["hearing_brief", "evidence_import", "tribunal_follow_up"]
    : user?.role === "adr_officer" ? ["mediation"]
      : user?.role === "advocate" ? ["advocate_response", "good_standing"]
        : user?.role === "huduma_staff" ? ["assisted_intake", "public_awareness"]
          : user?.role === "registry_officer" ? ["advocate_integrity"]
            : user?.role === "complainant" ? ["public_awareness", "advocate_integrity"]
              : ["advocate_integrity", "tribunal_follow_up"];
  const visibleItems = items.filter((item) => {
    const matchesType = !typeFilter || item.workflow_type === typeFilter;
    const searchText = `${item.title} ${item.details} ${item.case_reference ?? ""} ${item.workflow_type}`.toLowerCase();
    return matchesType && searchText.includes(query.toLowerCase());
  });

  return (
    <DashboardShell title="Professional work queue" roleLabel={user?.role ?? "Staff"}>
      <div className="page-toolbar">
        <div>
          <h2>ACC services and case actions</h2>
          <p>Track drafts and requests across the ACC complaint, mediation, tribunal, and public-service workflows.</p>
          <small className="workflow-sources">
            Based on the ACC&apos;s published <a href="https://acc.go.ke/review-and-investigation-stage" target="_blank" rel="noreferrer">review and investigation</a>,{" "}
            <a href="https://acc.go.ke/alternative-dispute-resolution" target="_blank" rel="noreferrer">IHADR/ADR</a>,{" "}
            <a href="https://acc.go.ke/prosecution-stage" target="_blank" rel="noreferrer">prosecution</a>, and{" "}
            <a href="https://acc.go.ke/mandate" target="_blank" rel="noreferrer">mandate</a>.
          </small>
        </div>
        <div className="toolbar-actions">
          {types.map((type) => <Link key={type} href={`/workflows/new?type=${type}`} className="solid-button">{workflowLabels[type]}</Link>)}
        </div>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      {loading ? <section className="panel"><p>Loading workflow records...</p></section> : visibleItems.length === 0 ? (
        <section className="panel"><h3>{query || typeFilter ? "No matching records" : "No workflow drafts yet"}</h3><p>Create a case action or service request above. AI-assisted drafts require an AI provider key and human review.</p></section>
      ) : (
        <div className="workflow-record-list">
          {visibleItems.map((item) => (
            <article className="panel workflow-record" key={item.id}>
              <div className="panel-header">
                <div><h3>{item.title}</h3><small>{workflowLabels[item.workflow_type] ?? item.workflow_type}{item.case_reference ? ` · ${item.case_reference}` : ""}</small></div>
                <span className={`status-pill ${item.status === "approved" ? "blue" : item.status === "changes_requested" ? "amber" : ""}`}>{item.status.replaceAll("_", " ")}</span>
              </div>
              <p>{item.details}</p>
              {item.scheduled_at && <p><strong>Proposed time:</strong> {new Date(item.scheduled_at).toLocaleString()}</p>}
              {item.attachment_name && <button className="secondary-button" type="button" onClick={() => downloadEvidence(item.id, item.attachment_name)}>Download {item.attachment_name}</button>}
              {item.ai_draft && <div className="workflow-ai-draft"><strong>Lawly draft — review before use</strong><p>{item.ai_draft}</p></div>}
              {item.review_note && <p><strong>Review note:</strong> {item.review_note}</p>}
              {item.status === "pending_review" && (
                <div className="toolbar-actions">
                  <button type="button" className="solid-button" onClick={() => review(item.id, "approve")}>Approve draft</button>
                  <button type="button" className="secondary-button" onClick={() => review(item.id, "request_changes")}>Request changes</button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

export default function WorkflowsPage() {
  return (
    <ProtectedRoute role={["admin", "registry_officer", "complainant", "huduma_staff", "investigator", "adr_officer", "advocate"]}>
      <WorkQueueContent />
    </ProtectedRoute>
  );
}

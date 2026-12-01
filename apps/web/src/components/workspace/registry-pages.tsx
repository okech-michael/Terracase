"use client";

import Link from "next/link";
import { FormEvent, useMemo, useState } from "react";
import { ArrowUpRight, FileText, Search } from "lucide-react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { ProtectedRoute } from "@/components/auth/protected-route";
import type { CaseSummary, ComplaintSummary } from "@/lib/api";
import {
  EmptyState,
  ErrorState,
  formatDate,
  humanize,
  InlineNotice,
  LoadingState,
  Panel,
  StatusBadge,
} from "./ui";
import { useApiResource } from "./use-api-resource";
import { useAuth } from "@/components/auth/auth-provider";
import { useParams } from "next/navigation";

type RegistryDocument = {
  id: string;
  file_name: string;
  category: string;
  file_size: number;
  processing_status: string;
  extraction_status: string;
  malware_scan_status: string;
  uploaded_at: string;
};

type RegistryTimelineItem = {
  to_status: string;
  note: string | null;
  created_at: string;
};

type RegistryLawlyTriage = {
  id: string;
  status: "pending_review" | "reviewed";
  provider: string;
  result: {
    summary: string;
    facts_to_verify: string[];
    missing_information: string[];
    suggested_next_steps: string[];
  };
  citations: Array<{ article: string; title: string; source_url: string }>;
  created_at: string;
  reviewed_at: string | null;
};

type RegistryComplaint = {
  id: string;
  reference: string;
  title: string;
  description: string;
  category: string;
  status: string;
  created_at: string;
  complainant: { name: string; email: string };
  advocate: { name: string | null; law_firm: string | null; reference: string | null; contact: string | null };
  incident_date: string | null;
  amount_involved: string | null;
  claimed_amount: string | null;
  claimed_currency: string;
  matter_reference: string | null;
  other_parties: string | null;
};

type RegistryComplaintDetail = {
  complaint: RegistryComplaint;
  documents: RegistryDocument[];
  assessment: {
    status: string;
    completeness_score: number | null;
    missing_information: string[];
    missing_documents: string[];
    explanation: string;
    provider: string;
  } | null;
  lawly_triage: RegistryLawlyTriage | null;
  information_requests: Array<{
    id: string;
    message: string;
    required_items: string[];
    resolved_at: string | null;
    created_at: string;
  }>;
  timeline: RegistryTimelineItem[];
};

export function RegistryComplaintQueuePage() {
  const { data, loading, error, reload } = useApiResource<ComplaintSummary[]>("/api/v1/registry/complaints");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const complaints = data ?? [];
  const statuses = useMemo(() => Array.from(new Set(complaints.map((item) => item.status))), [complaints]);
  const filtered = complaints.filter((item) => {
    const search = `${item.reference} ${item.title} ${item.category} ${item.advocate_name ?? ""}`.toLowerCase();
    return search.includes(query.toLowerCase()) && (status === "all" || status === item.status);
  });
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visible = filtered.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <ProtectedRoute role="registry_officer">
      <DashboardShell title="Complaint queue">
        <div className="page-intro"><p>Search, filter and review complaint submissions. The API currently returns the full queue without server pagination.</p></div>
        <Panel title="Incoming complaints" description={`${filtered.length} matching records`}>
          <div className="toolbar">
            <div className="search-control"><Search size={15} aria-hidden="true" /><input aria-label="Search complaints" placeholder="Reference, subject, category or advocate" value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></div>
            <div className="field"><label className="field-label" htmlFor="registry-status">Status</label><select id="registry-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(0); }}><option value="all">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{humanize(item)}</option>)}</select></div>
          </div>
          {loading ? <LoadingState label="Loading complaint queue" /> : error ? <ErrorState message={error} onRetry={reload} /> : visible.length === 0 ? <EmptyState title={complaints.length ? "No matching complaints" : "No complaints in the queue"} description={complaints.length ? "Change your search or status filter." : "New submissions will appear when received."} /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th>Reference</th><th>Complaint</th><th>Category</th><th>Status</th><th>Received</th><th /></tr></thead>
                <tbody>{visible.map((item) => (
                  <tr key={item.id}>
                    <td><span className="table-primary">{item.reference}</span></td>
                    <td><span className="table-primary">{item.title}</span><span className="table-secondary">{item.advocate_name ?? "Advocate not specified"}</span></td>
                    <td>{item.category}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.created_at)}</td>
                    <td><Link className="link-inline" href={`/registry/complaints/${item.id}`}>Review</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {!loading && !error && filtered.length > pageSize && (
            <div className="pagination">
              <span>Page {safePage + 1} of {pageCount}</span>
              <div className="button-row">
                <button className="button button-secondary" type="button" disabled={safePage === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button>
                <button className="button button-secondary" type="button" disabled={safePage >= pageCount - 1} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</button>
              </div>
            </div>
          )}
        </Panel>
      </DashboardShell>
    </ProtectedRoute>
  );
}

export function RegistryCasesPage() {
  const { data, loading, error, reload } = useApiResource<CaseSummary[]>("/api/v1/cases");
  const cases = data ?? [];
  return (
    <ProtectedRoute role="registry_officer">
      <DashboardShell title="Registered cases">
        <div className="page-intro"><p>Formal cases registered from complaint records.</p></div>
        <Panel title="Case register">
          {loading ? <LoadingState label="Loading registered cases" /> : error ? <ErrorState message={error} onRetry={reload} /> : cases.length === 0 ? <EmptyState title="No cases registered" description="Cases will appear after a complaint has been formally registered." /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Reference</th><th>Category</th><th>Status</th><th>Priority</th><th>Deadline</th><th>Registered</th></tr></thead>
              <tbody>{cases.map((item) => <tr key={item.id}><td className="table-primary">{item.reference}</td><td>{item.category}</td><td><StatusBadge status={item.status} /></td><td>{item.priority ?? "Not set"}</td><td>{item.deadline ? formatDate(item.deadline) : "Not set"}</td><td>{formatDate(item.created_at)}</td></tr>)}</tbody>
            </table></div>
          )}
        </Panel>
      </DashboardShell>
    </ProtectedRoute>
  );
}

export function RegistryComplaintDetailPage() {
  const params = useParams<{ id: string }>();
  const { authorizedRequest } = useAuth();
  const { data, loading, error, reload } = useApiResource<RegistryComplaintDetail>(`/api/v1/registry/complaints/${params.id}`);
  const [requestText, setRequestText] = useState("");
  const [requiredItems, setRequiredItems] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitAction(path: string, method: "POST", body?: unknown) {
    setBusy(true);
    setActionError("");
    setActionMessage("");
    try {
      await authorizedRequest(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
      setActionMessage("The action was accepted by the registry API.");
      reload();
      return true;
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "The action could not be completed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function requestInformation(event: FormEvent) {
    event.preventDefault();
    const items = requiredItems.split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
    const done = await submitAction(`/api/v1/registry/complaints/${params.id}/request-information`, "POST", {
      message: requestText,
      required_items: items,
    });
    if (done) {
      setRequestText("");
      setRequiredItems("");
    }
  }

  async function review(status: "registry_review" | "out_of_scope" | "assessment") {
    await submitAction(`/api/v1/registry/complaints/${params.id}/review`, "POST", {
      status,
      note: reviewNote || null,
    });
  }

  async function runLawlyTriage() {
    const done = await submitAction(`/api/v1/registry/complaints/${params.id}/lawly-triage`, "POST");
    if (done) setActionMessage("Lawly's advisory checklist is ready and requires officer review.");
  }

  async function reviewLawlyTriage(triageId: string) {
    const done = await submitAction(
      `/api/v1/registry/complaints/${params.id}/lawly-triage/${triageId}/review`,
      "POST",
    );
    if (done) setActionMessage("The Lawly checklist was marked as reviewed. This does not change the complaint's status or disposition.");
  }

  async function registerCase() {
    if (!window.confirm("Register this complaint as a formal case? This action creates a case record.")) return;
    const done = await submitAction(`/api/v1/registry/complaints/${params.id}/register-case`, "POST");
    if (done) setActionMessage("The case was registered. Refresh the complaint to confirm its returned reference.");
  }

  return (
    <ProtectedRoute role="registry_officer">
      <DashboardShell title={data?.complaint.reference ?? "Complaint review"}>
        {loading ? <LoadingState label="Loading complaint details" /> : error || !data ? <ErrorState message={error ?? "Complaint not found."} onRetry={reload} /> : (
          <>
            <div className="page-intro">
              <p>Registry review workspace. Review notes entered here are internal and must not be shared in complainant-facing views.</p>
              <Link className="button button-secondary" href="/registry/complaints">Back to queue <ArrowUpRight size={15} /></Link>
            </div>
            {actionError && <ErrorState message={actionError} />}
            {actionMessage && <div className="alert alert-success" role="status">{actionMessage}</div>}
            <div className="split-layout">
              <div className="content-stack">
                <Panel title={data.complaint.title} description={`${data.complaint.reference} · ${data.complaint.category}`}>
                  <div className="detail-summary"><StatusBadge status={data.complaint.status} /><span className="muted-copy">Received {formatDate(data.complaint.created_at)}</span></div>
                  <p className="complaint-description">{data.complaint.description}</p>
                  <dl className="detail-list">
                    <div><dt>Complainant</dt><dd>{data.complaint.complainant.name} · {data.complaint.complainant.email}</dd></div>
                    <div><dt>Advocate</dt><dd>{data.complaint.advocate.name ?? "Not provided"}</dd></div>
                    <div><dt>Law firm</dt><dd>{data.complaint.advocate.law_firm ?? "Not provided"}</dd></div>
                    <div><dt>Advocate reference</dt><dd>{data.complaint.advocate.reference ?? "Not provided"}</dd></div>
                    <div><dt>Relevant date</dt><dd>{data.complaint.incident_date ? formatDate(data.complaint.incident_date) : "Not provided"}</dd></div>
                    <div><dt>Amount claimed</dt><dd>{data.complaint.claimed_amount ? `${data.complaint.claimed_currency} ${data.complaint.claimed_amount}` : "Not provided"}</dd></div>
                    <div><dt>Matter reference</dt><dd>{data.complaint.matter_reference ?? "Not provided"}</dd></div>
                    <div><dt>Other parties</dt><dd>{data.complaint.other_parties ?? "Not provided"}</dd></div>
                  </dl>
                </Panel>
                <Panel title="Supporting documents" description="This route returns document metadata only; pre-registration download is not available.">
                  {data.documents.length === 0 ? <EmptyState title="No documents attached" description="The complainant has not uploaded supporting documents." /> : (
                    <div className="file-list">{data.documents.map((document) => (
                      <div className="file-row" key={document.id}>
                        <span className="file-row-main"><FileTextIcon /><span><strong>{document.file_name}</strong><small>{document.category} · {(document.file_size / 1024).toFixed(0)} KB · {formatDate(document.uploaded_at)}</small><small>Processing {humanize(document.processing_status)} · extraction {humanize(document.extraction_status)} · malware scan {humanize(document.malware_scan_status)}</small></span></span>
                      </div>
                    ))}</div>
                  )}
                </Panel>
                <Panel title="Assessment record" description="Provider output is shown as returned; configured status does not mean AI is operational.">
                  {data.assessment ? <><div className="detail-summary"><StatusBadge status={data.assessment.status} /><span className="muted-copy">Provider: {data.assessment.provider}</span></div><p>{data.assessment.explanation}</p>{data.assessment.missing_information.length > 0 && <p><strong>Missing information:</strong> {data.assessment.missing_information.join(", ")}</p>}</> : <EmptyState title="No assessment record" description="No assessment has been recorded for this complaint." />}
                </Panel>
                <Panel title="Lawly officer triage" description="A de-identified checklist for human review; it cannot determine mandate, reject a complaint, or make findings.">
                  {data.lawly_triage ? (
                    <div className="content-stack">
                      <div className="detail-summary">
                        <StatusBadge status={data.lawly_triage.status} />
                        <span className="muted-copy">Provider: {data.lawly_triage.provider}</span>
                      </div>
                      <p>{data.lawly_triage.result.summary}</p>
                      {data.lawly_triage.result.facts_to_verify.length > 0 && <div><strong>Facts to verify</strong><ul>{data.lawly_triage.result.facts_to_verify.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}
                      {data.lawly_triage.result.missing_information.length > 0 && <div><strong>Possible missing information</strong><ul>{data.lawly_triage.result.missing_information.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}
                      {data.lawly_triage.result.suggested_next_steps.length > 0 && <div><strong>Administrative steps to consider</strong><ul>{data.lawly_triage.result.suggested_next_steps.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul></div>}
                      {data.lawly_triage.citations.length > 0 && <div><strong>Constitutional references</strong><ul>{data.lawly_triage.citations.map((item) => <li key={item.article}><a href={item.source_url} target="_blank" rel="noreferrer">Article {item.article}: {item.title}</a></li>)}</ul></div>}
                      {data.lawly_triage.status === "pending_review" && <button className="button button-secondary" type="button" disabled={busy} onClick={() => reviewLawlyTriage(data.lawly_triage!.id)}>Mark checklist reviewed</button>}
                    </div>
                  ) : (
                    <div className="content-stack">
                      <p className="muted-copy">Lawly receives only the complaint title, category, and description after common identifiers are redacted. The response is stored for staff review and is not a decision.</p>
                      <button className="button button-secondary" type="button" disabled={busy} onClick={runLawlyTriage}>Prepare triage checklist</button>
                    </div>
                  )}
                  {data.lawly_triage?.status === "reviewed" && <small className="field-hint">Reviewed {data.lawly_triage.reviewed_at ? formatDate(data.lawly_triage.reviewed_at) : ""}.</small>}
                </Panel>
              </div>
              <div className="content-stack">
                <Panel title="Request information">
                  <form onSubmit={requestInformation}>
                    <div className="field"><label htmlFor="request-message">Message to complainant</label><textarea id="request-message" minLength={10} maxLength={5000} rows={4} required value={requestText} onChange={(event) => setRequestText(event.target.value)} /></div>
                    <div className="field"><label htmlFor="required-items">Required items (one per line)</label><textarea id="required-items" rows={3} value={requiredItems} onChange={(event) => setRequiredItems(event.target.value)} /></div>
                    <button className="button button-primary" type="submit" disabled={busy || requestText.trim().length < 10}>{busy ? "Saving…" : "Send information request"}</button>
                  </form>
                </Panel>
                <Panel title="Registry review">
                  <div className="field"><label htmlFor="internal-review-note">Internal review note</label><textarea id="internal-review-note" rows={4} maxLength={5000} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} /><small className="field-hint">This note is staff-only. Do not enter instructions intended for the complainant here.</small></div>
                  <div className="button-row">
                    <button className="button button-primary" type="button" disabled={busy} onClick={() => review("registry_review")}>Record review</button>
                    <button className="button button-secondary" type="button" disabled={busy} onClick={() => review("assessment")}>Mark for assessment</button>
                    <button className="button button-danger" type="button" disabled={busy} onClick={() => review("out_of_scope")}>Flag out of scope</button>
                  </div>
                </Panel>
                <Panel title="Register a case">
                  <p className="muted-copy">Registration creates a formal case record for this complaint. Verify the review before proceeding.</p>
                  <button className="button button-secondary" type="button" disabled={busy || data.complaint.status === "case_registered"} onClick={registerCase}>{data.complaint.status === "case_registered" ? "Already registered" : "Register formal case"}</button>
                </Panel>
                <Panel title="Status history">
                  {data.timeline.length === 0 ? <EmptyState title="No status history" description="The API has not returned status history for this complaint." /> : <div className="activity-list">{data.timeline.map((item, index) => (
                    <div className="activity-row" key={`${item.created_at}-${index}`}><span><strong>{humanize(item.to_status)}</strong><small>{item.note || "No review note recorded"}</small></span><small>{formatDate(item.created_at)}</small></div>
                  ))}</div>}
                </Panel>
              </div>
            </div>
          </>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}

function FileTextIcon() {
  return <FileText size={17} aria-hidden="true" />;
}

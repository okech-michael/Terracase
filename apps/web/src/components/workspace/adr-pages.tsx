"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import { useApiResource } from "./use-api-resource";
import {
  EmptyState,
  ErrorState,
  formatDate,
  humanize,
  LoadingState,
  Panel,
  StatusBadge,
} from "./ui";

type Referral = {
  id: string;
  case_id: string;
  status: string;
  outcome: string | null;
  eligibility_reason: string;
  created_at: string;
  completed_at?: string | null;
};

type AdrSession = {
  id: string;
  scheduled_at: string;
  location: string | null;
  status: string;
};

type Agreement = {
  id: string;
  amount: string;
  currency: string;
  terms: string;
  status: string;
  complainant_accepted: boolean;
  advocate_accepted: boolean;
  created_at: string;
};

type CaseDetails = {
  id: string;
  reference: string;
  complaint_reference: string;
  status: string;
  category: string;
  priority: string | null;
  deadline: string | null;
  registered_at: string | null;
  activities: Array<{ id: string; type: string; description: string; created_at: string }>;
};

export function AdrReferralsPage() {
  const { data, loading, error, reload } = useApiResource<Referral[]>("/api/v1/adr/referrals");
  return (
    <ProtectedRoute role={["adr_officer", "admin", "registry_officer", "complainant", "advocate"]}>
      <DashboardShell title="ADR referrals">
        <div className="page-intro"><p>Open a referral to review its sessions, proposed agreements and recorded outcome. Party accounts only see referrals linked to their case.</p></div>
        <Panel title="Referral register">
          {loading ? <LoadingState label="Loading referrals" /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState title="No ADR referrals" description="Referrals will appear here after a case is referred to alternative dispute resolution." /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Referral</th><th>Status</th><th>Outcome</th><th>Referred</th><th /></tr></thead>
              <tbody>{data.map((item) => <tr key={item.id}>
                <td><span className="table-primary">Case {item.case_id}</span><span className="table-secondary">{item.eligibility_reason}</span></td>
                <td><StatusBadge status={item.status} /></td>
                <td>{item.outcome ? humanize(item.outcome) : "Not recorded"}</td>
                <td>{formatDate(item.created_at)}</td>
                <td><Link className="link-inline" href={`/adr/referrals/${item.id}`}>Open</Link></td>
              </tr>)}</tbody>
            </table></div>
          )}
        </Panel>
      </DashboardShell>
    </ProtectedRoute>
  );
}

export function AdrReferralDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { authorizedRequest, user } = useAuth();
  const referralResource = useApiResource<Referral>(`/api/v1/adr/referrals/${id}`);
  const referral = referralResource.data;
  const caseResource = useApiResource<CaseDetails>(referral ? `/api/v1/cases/${referral.case_id}` : null);
  const sessionsResource = useApiResource<AdrSession[]>(
    referral ? `/api/v1/adr/referrals/${referral.id}/sessions` : null,
  );
  const agreementsResource = useApiResource<Agreement[]>(
    referral ? `/api/v1/adr/referrals/${referral.id}/agreements` : null,
  );
  const [sessionAt, setSessionAt] = useState("");
  const [sessionLocation, setSessionLocation] = useState("");
  const [agreementAmount, setAgreementAmount] = useState("");
  const [agreementCurrency, setAgreementCurrency] = useState("KES");
  const [agreementTerms, setAgreementTerms] = useState("");
  const [outcome, setOutcome] = useState("unresolved");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const canManage = user?.role === "admin" || user?.role === "adr_officer";
  const isComplainant = user?.role === "complainant";
  const isAdvocate = user?.role === "advocate";

  async function submit(event: FormEvent, action: "session" | "agreement" | "outcome") {
    event.preventDefault();
    if (!referral) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (action === "session") {
        await authorizedRequest<AdrSession>(`/api/v1/adr/referrals/${id}/sessions`, {
          method: "POST",
          body: JSON.stringify({
            scheduled_at: new Date(sessionAt).toISOString(),
            location: sessionLocation || null,
          }),
        });
        sessionsResource.reload();
        setSessionAt("");
        setSessionLocation("");
        setMessage("The session record was created.");
      } else if (action === "agreement") {
        await authorizedRequest<Agreement>(`/api/v1/adr/referrals/${id}/agreements`, {
          method: "POST",
          body: JSON.stringify({
            amount: agreementAmount,
            currency: agreementCurrency,
            terms: agreementTerms,
          }),
        });
        agreementsResource.reload();
        setAgreementAmount("");
        setAgreementTerms("");
        setMessage("The proposed agreement was recorded.");
      } else {
        const result = await authorizedRequest<{ id: string; status: string; outcome: string }>(`/api/v1/adr/referrals/${id}/outcome`, {
          method: "POST",
          body: JSON.stringify({ outcome }),
        });
        setMessage(`The ADR outcome returned status “${result.status}” and outcome “${result.outcome}”.`);
        referralResource.reload();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The ADR action could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function consent(agreementId: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await authorizedRequest(`/api/v1/adr/agreements/${agreementId}/consent`, { method: "POST" });
      setMessage("Your consent was recorded.");
      agreementsResource.reload();
      referralResource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Consent could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  if (referralResource.loading) {
    return <ProtectedRoute role={["adr_officer", "admin", "registry_officer", "complainant", "advocate"]}><DashboardShell title="ADR referral"><LoadingState label="Loading referral" /></DashboardShell></ProtectedRoute>;
  }

  return (
    <ProtectedRoute role={["adr_officer", "admin", "registry_officer", "complainant", "advocate"]}>
      <DashboardShell title="ADR referral">
        {referralResource.error ? <ErrorState message={referralResource.error} onRetry={referralResource.reload} /> : !referral ? <EmptyState title="Referral not found" description="This referral is not available to your account." /> : (
          <>
            <div className="page-intro"><p>Review the recorded referral, scheduled sessions, agreement terms and party consent.</p><Link className="button button-secondary" href="/adr/referrals"><ArrowLeft size={15} /> Referrals</Link></div>
            {error && <ErrorState message={error} />}
            {message && <div className="alert alert-success" role="status">{message}</div>}
            <div className="split-layout">
              <div className="content-stack">
                <Panel title="Referral summary">
                  <dl className="detail-list">
                    <div><dt>Referral ID</dt><dd>{referral.id}</dd></div>
                    <div><dt>Case ID</dt><dd>{referral.case_id}</dd></div>
                    <div><dt>Status</dt><dd><StatusBadge status={referral.status} /></dd></div>
                    <div><dt>Outcome</dt><dd>{referral.outcome ? humanize(referral.outcome) : "Not recorded"}</dd></div>
                    <div><dt>Referred</dt><dd>{formatDate(referral.created_at)}</dd></div>
                    <div><dt>Reason</dt><dd>{referral.eligibility_reason}</dd></div>
                  </dl>
                </Panel>
                <Panel title="Related case" description="Case details are requested only after this referral is returned for your account.">
                  {caseResource.loading ? <LoadingState label="Loading related case" /> : caseResource.error ? <ErrorState message={caseResource.error} onRetry={caseResource.reload} /> : caseResource.data ? (
                    <dl className="detail-list">
                      <div><dt>Reference</dt><dd>{caseResource.data.reference}</dd></div>
                      <div><dt>Complaint reference</dt><dd>{caseResource.data.complaint_reference}</dd></div>
                      <div><dt>Category</dt><dd>{caseResource.data.category}</dd></div>
                      <div><dt>Case status</dt><dd><StatusBadge status={caseResource.data.status} /></dd></div>
                    </dl>
                  ) : <p className="muted-copy">Related case details are not available.</p>}
                </Panel>
                <Panel title="ADR sessions" description="Previously scheduled sessions for this referral.">
                  {sessionsResource.loading ? <LoadingState label="Loading sessions" /> : sessionsResource.error ? <ErrorState message={sessionsResource.error} onRetry={sessionsResource.reload} /> : !sessionsResource.data?.length ? <EmptyState title="No sessions scheduled" description="Scheduled sessions will appear here." /> : (
                    <div className="activity-list">{sessionsResource.data.map((item) => (
                      <div className="activity-row" key={item.id}>
                        <span><strong>{formatDate(item.scheduled_at)} · <StatusBadge status={item.status} /></strong><small>{item.location || "Location not recorded"}</small></span>
                      </div>
                    ))}</div>
                  )}
                </Panel>
                <Panel title="Settlement agreements" description="Terms and consent are available only to authorised case parties and staff.">
                  {agreementsResource.loading ? <LoadingState label="Loading agreements" /> : agreementsResource.error ? <ErrorState message={agreementsResource.error} onRetry={agreementsResource.reload} /> : !agreementsResource.data?.length ? <EmptyState title="No agreements proposed" description="Proposed settlement terms will appear here." /> : (
                    <div className="content-stack">{agreementsResource.data.map((item) => {
                      const accepted = isComplainant ? item.complainant_accepted : isAdvocate ? item.advocate_accepted : true;
                      return (
                        <article className="briefing-item" key={item.id}>
                          <div className="detail-summary"><StatusBadge status={item.status} /><strong>{item.currency} {item.amount}</strong></div>
                          <p className="preserve-lines">{item.terms}</p>
                          <dl className="detail-list">
                            <div><dt>Complainant consent</dt><dd>{item.complainant_accepted ? "Recorded" : "Pending"}</dd></div>
                            <div><dt>Advocate consent</dt><dd>{item.advocate_accepted ? "Recorded" : "Pending"}</dd></div>
                            <div><dt>Proposed</dt><dd>{formatDate(item.created_at)}</dd></div>
                          </dl>
                          {(isComplainant || isAdvocate) && item.status === "proposed" && !accepted && (
                            <button className="button button-primary" type="button" disabled={busy} onClick={() => consent(item.id)}>
                              {busy ? "Recording…" : "Accept settlement terms"}
                            </button>
                          )}
                        </article>
                      );
                    })}</div>
                  )}
                </Panel>
              </div>
              <div className="content-stack">
                {canManage && <Panel title="Schedule ADR session">
                  <form onSubmit={(event) => submit(event, "session")}>
                    <div className="field"><label htmlFor="adr-session-time">Date and time</label><input id="adr-session-time" type="datetime-local" required value={sessionAt} onChange={(event) => setSessionAt(event.target.value)} /></div>
                    <div className="field"><label htmlFor="adr-session-location">Location</label><input id="adr-session-location" maxLength={255} value={sessionLocation} onChange={(event) => setSessionLocation(event.target.value)} /></div>
                    <button className="button button-primary" type="submit" disabled={busy || !sessionAt}>{busy ? "Saving…" : "Schedule session"}</button>
                  </form>
                </Panel>}
                {canManage && <Panel title="Propose settlement terms">
                  <form onSubmit={(event) => submit(event, "agreement")}>
                    <div className="form-grid">
                      <div className="field"><label htmlFor="agreement-amount">Amount</label><input id="agreement-amount" type="number" step="0.01" min="0" required value={agreementAmount} onChange={(event) => setAgreementAmount(event.target.value)} /></div>
                      <div className="field"><label htmlFor="agreement-currency">Currency</label><input id="agreement-currency" minLength={3} maxLength={3} pattern="[A-Z]{3}" required value={agreementCurrency} onChange={(event) => setAgreementCurrency(event.target.value.toUpperCase())} /></div>
                    </div>
                    <div className="field"><label htmlFor="agreement-terms">Terms</label><textarea id="agreement-terms" minLength={10} maxLength={20000} rows={6} required value={agreementTerms} onChange={(event) => setAgreementTerms(event.target.value)} /></div>
                    <button className="button button-secondary" type="submit" disabled={busy || agreementTerms.trim().length < 10}>Propose agreement</button>
                  </form>
                </Panel>}
                {canManage && referral.status !== "completed" && (
                  <Panel title="Record referral outcome">
                    <form onSubmit={(event) => submit(event, "outcome")}>
                      <div className="field"><label htmlFor="adr-outcome">Outcome</label><select id="adr-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value)}><option value="settled">Settled (requires both-party consent)</option><option value="unresolved">Unresolved</option><option value="withdrawn">Withdrawn</option></select></div>
                      <button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Record outcome"}</button>
                    </form>
                  </Panel>
                )}
              </div>
            </div>
          </>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}

"use client";

import Link from "next/link";
import {
  Activity,
  ArrowUpRight,
  BriefcaseBusiness,
  Clock3,
  FileCheck2,
  FilePlus2,
  FileText,
  Gavel,
  Shield,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import type { CaseSummary, ComplaintSummary } from "@/lib/api";
import {
  EmptyState,
  ErrorState,
  formatDate,
  humanize,
  InlineNotice,
  LoadingState,
  Panel,
  StatCard,
  StatusBadge,
} from "./ui";
import { useApiResource } from "./use-api-resource";

type Referral = {
  id: string;
  case_id: string;
  status: string;
  outcome: string | null;
  eligibility_reason: string;
  created_at: string;
};

type ReportOverview = {
  complaints_by_status: Record<string, number>;
  cases_by_status: Record<string, number>;
  complaints_last_30_days: number;
  overdue_cases: number;
  transactions_by_currency_and_status: Array<{
    currency: string;
    status: string;
    amount: string;
  }>;
  generated_at: string;
};

type RuntimeStatus = {
  environment: string;
  providers: Record<string, string>;
  workers: string;
};

function ComplaintList({ complaints }: { complaints: ComplaintSummary[] }) {
  if (complaints.length === 0) {
    return (
      <EmptyState
        title="No complaints yet"
        description="Submitted complaints and their current status will appear here."
        action={<Link className="button button-primary" href="/complainant/complaints/new">Start a complaint</Link>}
      />
    );
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr><th>Reference</th><th>Complaint</th><th>Status</th><th>Submitted</th></tr>
        </thead>
        <tbody>
          {complaints.slice(0, 6).map((complaint) => (
            <tr key={complaint.id}>
              <td><Link className="table-primary table-link" href={`/complainant/complaints/${complaint.id}`}>{complaint.reference}</Link></td>
              <td><span className="table-primary">{complaint.title}</span><span className="table-secondary">{complaint.category}</span></td>
              <td><StatusBadge status={complaint.status} /></td>
              <td>{formatDate(complaint.created_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {complaints.length > 6 && (
        <div className="form-actions"><Link className="link-inline" href="/complainant/complaints">View all complaints <ArrowUpRight size={14} /></Link></div>
      )}
    </div>
  );
}

function CaseList({
  cases,
  href,
  emptyTitle,
  emptyDescription,
}: {
  cases: CaseSummary[];
  href: (item: CaseSummary) => string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  if (cases.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr><th>Case</th><th>Category</th><th>Status</th><th>Deadline</th><th /></tr>
        </thead>
        <tbody>
          {cases.slice(0, 8).map((item) => (
            <tr key={item.id}>
              <td><span className="table-primary">{item.reference}</span><span className="table-secondary">{formatDate(item.created_at)}</span></td>
              <td>{item.category}</td>
              <td><StatusBadge status={item.status} /></td>
              <td>{item.deadline ? formatDate(item.deadline) : "Not set"}</td>
              <td><Link className="link-inline" href={href(item)}>Open</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ComplainantDashboard() {
  const { data, loading, error, reload } = useApiResource<ComplaintSummary[]>("/api/v1/complaints/my");
  const complaints = data ?? [];
  const awaiting = complaints.filter((item) => item.status === "awaiting_information").length;
  const inReview = complaints.filter((item) => ["submitted", "registry_review", "assessment"].includes(item.status)).length;
  const registered = complaints.filter((item) => item.status === "case_registered").length;

  return (
    <DashboardShell title="Your complaints">
      <section className="welcome-panel">
        <div>
          <p className="eyebrow">Complainant portal</p>
          <h2>Track your complaint with confidence.</h2>
          <p>Review your submissions and see their current recorded status. You can start a complaint whenever you are ready.</p>
          <Link className="button button-primary" href="/complainant/complaints/new"><FilePlus2 size={16} /> Submit a complaint</Link>
        </div>
        <div className="welcome-accent" aria-hidden="true" />
      </section>
      <div className="stat-grid">
        <StatCard label="Submitted" value={loading || error ? "—" : complaints.length} icon={<FileText size={16} />} />
        <StatCard label="In registry review" value={loading || error ? "—" : inReview} icon={<Clock3 size={16} />} />
        <StatCard label="Awaiting your response" value={loading || error ? "—" : awaiting} icon={<FileCheck2 size={16} />} />
        <StatCard label="Registered cases" value={loading || error ? "—" : registered} icon={<BriefcaseBusiness size={16} />} />
      </div>
      <Panel title="Recent complaints" description="Only records belonging to your account are shown." action={<Link className="link-inline" href="/complainant/complaints">View all</Link>}>
        {loading ? <LoadingState label="Loading your complaints" /> : error ? <ErrorState message={error} onRetry={reload} /> : <ComplaintList complaints={complaints} />}
      </Panel>
    </DashboardShell>
  );
}

export function RegistryDashboard() {
  const { data, loading, error, reload } = useApiResource<ComplaintSummary[]>("/api/v1/registry/complaints");
  const complaints = data ?? [];
  const pending = complaints.filter((item) => ["submitted", "registry_review", "assessment"].includes(item.status)).length;
  const awaiting = complaints.filter((item) => item.status === "awaiting_information").length;
  const registered = complaints.filter((item) => item.status === "case_registered").length;

  return (
    <DashboardShell title="Registry overview">
      <div className="page-intro"><p>Review incoming complaints and move each record through the available registry actions.</p><Link className="button button-primary" href="/registry/complaints">Open complaint queue <ArrowUpRight size={15} /></Link></div>
      <div className="stat-grid">
        <StatCard label="All complaints" value={loading || error ? "—" : complaints.length} icon={<FileText size={16} />} />
        <StatCard label="Pending review" value={loading || error ? "—" : pending} icon={<Clock3 size={16} />} />
        <StatCard label="Awaiting information" value={loading || error ? "—" : awaiting} icon={<FileCheck2 size={16} />} />
        <StatCard label="Registered cases" value={loading || error ? "—" : registered} icon={<BriefcaseBusiness size={16} />} />
      </div>
      <Panel title="Recently received" description="Complaint details and review actions are available from the queue.">
        {loading ? <LoadingState label="Loading registry records" /> : error ? <ErrorState message={error} onRetry={reload} /> : complaints.length === 0 ? <EmptyState title="Queue is clear" description="New complaint submissions will appear here." /> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead><tr><th>Reference</th><th>Complaint</th><th>Category</th><th>Status</th><th>Received</th></tr></thead>
              <tbody>{complaints.slice(0, 8).map((item) => (
                <tr key={item.id}>
                  <td><Link className="table-primary table-link" href={`/registry/complaints/${item.id}`}>{item.reference}</Link></td>
                  <td><span className="table-primary">{item.title}</span><span className="table-secondary">{item.advocate_name ?? "Advocate not specified"}</span></td>
                  <td>{item.category}</td>
                  <td><StatusBadge status={item.status} /></td>
                  <td>{formatDate(item.created_at)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Panel>
    </DashboardShell>
  );
}

export function InvestigatorDashboard() {
  const { data, loading, error, reload } = useApiResource<CaseSummary[]>("/api/v1/cases");
  const cases = data ?? [];
  const active = cases.filter((item) => ["assigned", "investigation"].includes(item.status)).length;
  const awaiting = cases.filter((item) => item.deadline && new Date(item.deadline).getTime() < Date.now() && !["resolved", "closed"].includes(item.status)).length;

  return (
    <DashboardShell title="Investigation overview">
      <div className="page-intro"><p>Your assigned matters, investigation status and recorded deadlines.</p><Link className="button button-secondary" href="/investigator/cases">Open case register <ArrowUpRight size={15} /></Link></div>
      <div className="stat-grid">
        <StatCard label="Assigned cases" value={loading || error ? "—" : cases.length} icon={<BriefcaseBusiness size={16} />} />
        <StatCard label="Active investigations" value={loading || error ? "—" : active} icon={<ActivityIcon />} />
        <StatCard label="Past deadline" value={loading || error ? "—" : awaiting} detail="Based on case deadlines returned by the API" icon={<Clock3 size={16} />} />
        <StatCard label="Resolved" value={loading || error ? "—" : cases.filter((item) => item.status === "resolved").length} icon={<FileCheck2 size={16} />} />
      </div>
      <Panel title="My assigned cases" description="Case access is enforced by the API for each request.">
        {loading ? <LoadingState label="Loading assigned cases" /> : error ? <ErrorState message={error} onRetry={reload} /> : <CaseList cases={cases} href={(item) => `/investigator/cases/${item.id}`} emptyTitle="No cases assigned" emptyDescription="Cases assigned to your account will appear here." />}
      </Panel>
    </DashboardShell>
  );
}

function ActivityIcon() {
  return <Activity size={16} />;
}

export function AdvocateDashboard() {
  const { data, loading, error, reload } = useApiResource<Array<{ id: string; reference: string; status: string; created_at: string }>>("/api/v1/advocate/cases");
  const cases = data ?? [];

  return (
    <DashboardShell title="Authorised matters">
      <div className="page-intro"><p>Only cases explicitly authorised for your advocate account are listed.</p><Link className="button button-secondary" href="/advocate/cases">View authorised cases <ArrowUpRight size={15} /></Link></div>
      <div className="stat-grid">
        <StatCard label="Authorised cases" value={loading || error ? "—" : cases.length} icon={<BriefcaseBusiness size={16} />} />
        <StatCard label="Open matters" value={loading || error ? "—" : cases.filter((item) => !["resolved", "closed"].includes(item.status)).length} icon={<Clock3 size={16} />} />
      </div>
      <Panel title="Recent authorised cases" description="Complaint and evidence access remains limited by the backend's case permissions.">
        {loading ? <LoadingState label="Loading authorised cases" /> : error ? <ErrorState message={error} onRetry={reload} /> : cases.length === 0 ? <EmptyState title="No authorised cases" description="When registry grants your account access to a case, it will appear here." /> : (
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Case reference</th><th>Status</th><th>Added</th><th /></tr></thead>
            <tbody>{cases.slice(0, 8).map((item) => (
              <tr key={item.id}><td className="table-primary">{item.reference}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.created_at)}</td><td><Link className="link-inline" href={`/advocate/cases/${item.id}`}>Open</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </DashboardShell>
  );
}

export function AdrDashboard() {
  const { data, loading, error, reload } = useApiResource<Referral[]>("/api/v1/adr/referrals");
  const referrals = data ?? [];

  return (
    <DashboardShell title="ADR overview">
      <div className="page-intro"><p>Review assigned referrals and record sessions, proposed agreements or outcomes using the available workflow.</p><Link className="button button-secondary" href="/adr/referrals">Open referrals <ArrowUpRight size={15} /></Link></div>
      <div className="stat-grid">
        <StatCard label="Assigned referrals" value={loading || error ? "—" : referrals.length} icon={<Gavel size={16} />} />
        <StatCard label="In progress" value={loading || error ? "—" : referrals.filter((item) => item.status === "in_progress").length} icon={<Clock3 size={16} />} />
        <StatCard label="Completed" value={loading || error ? "—" : referrals.filter((item) => item.status === "completed").length} icon={<FileCheck2 size={16} />} />
      </div>
      <Panel title="Recent referrals">
        {loading ? <LoadingState label="Loading ADR referrals" /> : error ? <ErrorState message={error} onRetry={reload} /> : referrals.length === 0 ? <EmptyState title="No referrals assigned" description="Referrals assigned to your account will appear here." /> : (
          <div className="table-wrap"><table className="data-table">
            <thead><tr><th>Case</th><th>Status</th><th>Outcome</th><th>Referred</th><th /></tr></thead>
            <tbody>{referrals.slice(0, 8).map((item) => (
              <tr key={item.id}><td><span className="table-primary">{item.case_id}</span><span className="table-secondary">{item.eligibility_reason}</span></td><td><StatusBadge status={item.status} /></td><td>{item.outcome ? humanize(item.outcome) : "Not recorded"}</td><td>{formatDate(item.created_at)}</td><td><Link className="link-inline" href={`/adr/referrals/${item.id}`}>Manage</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Panel>
    </DashboardShell>
  );
}

export function HudumaDashboard() {
  const { data, loading, error, reload } = useApiResource<ReportOverview>("/api/v1/reports/overview");
  const complaints = Object.values(data?.complaints_by_status ?? {}).reduce((sum, item) => sum + item, 0);
  const activeCases = Object.entries(data?.cases_by_status ?? {})
    .filter(([status]) => !["resolved", "closed"].includes(status))
    .reduce((sum, [, count]) => sum + count, 0);

  return (
    <DashboardShell title="Huduma workspace">
      <div className="page-intro"><p>Available public-service reporting for your role. The API does not yet expose assisted complaint registration.</p></div>
      <InlineNotice tone="warning">
        <strong>Assisted intake is not connected.</strong> The current backend has no Huduma intake endpoint. No submission control is shown until that workflow is available.
      </InlineNotice>
      <div className="stat-grid">
        <StatCard label="Complaints recorded" value={loading || error ? "—" : complaints} icon={<FileText size={16} />} />
        <StatCard label="Active cases" value={loading || error ? "—" : activeCases} icon={<BriefcaseBusiness size={16} />} />
        <StatCard label="New in 30 days" value={loading || error ? "—" : data?.complaints_last_30_days ?? 0} icon={<Clock3 size={16} />} />
      </div>
      <Panel title="Service overview" description="Figures are returned by the current reporting API.">
        {loading ? <LoadingState label="Loading reports" /> : error ? <ErrorState message={error} onRetry={reload} /> : (
          <p className="muted-copy">Report generated {formatDate(data?.generated_at)}. Use the reports workspace for available breakdowns.</p>
        )}
        <Link className="link-inline" href="/reports">Open reports <ArrowUpRight size={14} /></Link>
      </Panel>
    </DashboardShell>
  );
}

export function AdminDashboard() {
  const users = useApiResource<Array<{ id: string; role: string; is_active: boolean }>>("/api/v1/auth/users");
  const jobs = useApiResource<Array<{ id: string; status: string }>>("/api/v1/admin/jobs?limit=100");
  const runtime = useApiResource<RuntimeStatus>("/api/v1/admin/runtime");
  const userRows = users.data ?? [];
  const jobRows = jobs.data ?? [];

  return (
    <DashboardShell title="Administration">
      <div className="page-intro"><p>Manage accounts and categories, inspect operational records, and review configured provider settings.</p></div>
      <div className="stat-grid">
        <StatCard label="User accounts" value={users.loading || users.error ? "—" : userRows.length} icon={<Users size={16} />} />
        <StatCard label="Active accounts" value={users.loading || users.error ? "—" : userRows.filter((item) => item.is_active).length} icon={<FileCheck2 size={16} />} />
        <StatCard label="Recorded jobs" value={jobs.loading || jobs.error ? "—" : jobRows.length} icon={<Clock3 size={16} />} />
        <StatCard label="Failed jobs" value={jobs.loading || jobs.error ? "—" : jobRows.filter((item) => item.status === "failed").length} icon={<BriefcaseBusiness size={16} />} />
      </div>
      {(users.error || jobs.error || runtime.error) && (
        <ErrorState message={[users.error, jobs.error, runtime.error].filter(Boolean).join(" · ")} />
      )}
      <div className="split-layout">
        <Panel title="Configured providers" description="Configuration is not confirmation that an integration is operational.">
          {runtime.loading ? <LoadingState label="Loading runtime settings" /> : runtime.data ? (
            <>
              <dl className="detail-list">
                {Object.entries(runtime.data.providers).map(([provider, value]) => (
                  <div key={provider}><dt>{humanize(provider)}</dt><dd><StatusBadge status={value} /></dd></div>
                ))}
                <div><dt>Environment</dt><dd>{runtime.data.environment}</dd></div>
              </dl>
              <InlineNotice tone="warning">{runtime.data.workers}</InlineNotice>
            </>
          ) : !runtime.error ? <LoadingState label="Loading runtime settings" /> : null}
        </Panel>
        <Panel title="Administration" description="Open an operational register.">
          <div className="quick-links">
            <Link href="/admin/users"><Users size={16} /> User management <ArrowUpRight size={14} /></Link>
            <Link href="/admin/categories"><FileText size={16} /> Complaint categories <ArrowUpRight size={14} /></Link>
            <Link href="/admin/audit-logs"><ShieldIcon /> Audit log <ArrowUpRight size={14} /></Link>
            <Link href="/admin/jobs"><Clock3 size={16} /> Background jobs <ArrowUpRight size={14} /></Link>
          </div>
        </Panel>
      </div>
    </DashboardShell>
  );
}

function ShieldIcon() {
  return <Shield size={16} />;
}

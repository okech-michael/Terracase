"use client";

import { useState } from "react";
import { Bell, Check, Clock3, FileText } from "lucide-react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import {
  EmptyState,
  ErrorState,
  formatDate,
  formatCurrency,
  humanize,
  InlineNotice,
  LoadingState,
  Panel,
  StatCard,
  StatusBadge,
} from "./ui";
import { useApiResource } from "./use-api-resource";

type NotificationRecord = {
  id: string;
  title: string;
  body: string;
  channel: string;
  read_at: string | null;
  delivery_status: string;
  delivery_attempts: number;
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

type ComplaintReport = Array<{ category: string; status: string; count: number }>;

export function NotificationsPage() {
  const { authorizedRequest } = useAuth();
  const { data, loading, error, reload, setData } = useApiResource<NotificationRecord[]>("/api/v1/notifications");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [channel, setChannel] = useState("all");
  const [page, setPage] = useState(0);
  const [actionError, setActionError] = useState("");

  async function markRead(item: NotificationRecord) {
    setActionError("");
    try {
      const updated = await authorizedRequest<{ id: string; read_at: string }>(`/api/v1/notifications/${item.id}/read`, { method: "PATCH" });
      setData((current) => current?.map((row) => row.id === item.id ? { ...row, read_at: updated.read_at } : row) ?? null);
    } catch (caught) {
      setActionError(caught instanceof Error ? caught.message : "The notification could not be updated.");
    }
  }

  const allNotifications = data ?? [];
  const channels = Array.from(new Set(allNotifications.map((item) => item.channel)));
  const notifications = allNotifications.filter(
    (item) => (!unreadOnly || !item.read_at) && (channel === "all" || item.channel === channel),
  );
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(notifications.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const visibleNotifications = notifications.slice(safePage * pageSize, (safePage + 1) * pageSize);

  return (
    <ProtectedRoute role={["complainant", "huduma_staff", "registry_officer", "investigator", "adr_officer", "admin", "advocate"]}>
      <DashboardShell title="Notifications">
        <div className="page-intro"><p>In-app notifications returned for your signed-in account.</p></div>
        {actionError && <ErrorState message={actionError} />}
        <Panel title="Notification centre" description={`${notifications.length} matching notifications · latest 100 records maximum`}>
          <div className="toolbar">
            <label className="field-check filter-check"><input type="checkbox" checked={unreadOnly} onChange={(event) => { setUnreadOnly(event.target.checked); setPage(0); }} /><span>Unread only</span></label>
            <div className="field"><label htmlFor="notification-channel">Category</label><select id="notification-channel" value={channel} onChange={(event) => { setChannel(event.target.value); setPage(0); }}><option value="all">All categories</option>{channels.map((item) => <option value={item} key={item}>{humanize(item)}</option>)}</select></div>
          </div>
          {loading ? <LoadingState label="Loading notifications" /> : error ? <ErrorState message={error} onRetry={reload} /> : notifications.length === 0 ? <EmptyState title={unreadOnly ? "All caught up" : "No notifications"} description={unreadOnly ? "There are no unread notifications for your account." : "New in-app updates will appear here."} /> : (
            <div className="notification-list">{visibleNotifications.map((item) => (
              <article className={`notification-item${item.read_at ? "" : " is-unread"}`} key={item.id}>
                <span className="notification-icon"><Bell size={17} aria-hidden="true" /></span>
                <div className="notification-content">
                  <div className="notification-title"><strong>{item.title}</strong><StatusBadge status={item.read_at ? "read" : "unread"} /></div>
                  <p>{item.body}</p>
                  <small>{formatDate(item.created_at)} · {humanize(item.channel)} · {humanize(item.delivery_status)}</small>
                  {item.channel !== "in_app" && <small>External delivery is not operational; this record does not confirm an email or SMS was sent.</small>}
                </div>
                {!item.read_at && <button className="icon-button" type="button" aria-label={`Mark ${item.title} as read`} onClick={() => markRead(item)}><Check size={16} /></button>}
              </article>
            ))}</div>
          )}
          {!loading && !error && notifications.length > pageSize && <div className="pagination" aria-label="Notification pages"><span>Page {safePage + 1} of {pageCount}</span><div className="button-row"><button className="button button-secondary" type="button" disabled={safePage === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}>Previous</button><button className="button button-secondary" type="button" disabled={safePage >= pageCount - 1} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}>Next</button></div></div>}
        </Panel>
        <InlineNotice tone="info">Email and SMS delivery are not operational. This centre only reports the latest 100 notification records returned by the backend; related complaint links and server-side pagination are not available.</InlineNotice>
      </DashboardShell>
    </ProtectedRoute>
  );
}

export function ReportsPage() {
  const { data: overview, loading: overviewLoading, error: overviewError, reload: reloadOverview } =
    useApiResource<ReportOverview>("/api/v1/reports/overview");
  const { data: complaintReport, loading: reportLoading, error: reportError, reload: reloadReport } =
    useApiResource<ComplaintReport>("/api/v1/reports/complaints");
  const complaintsTotal = Object.values(overview?.complaints_by_status ?? {}).reduce((sum, value) => sum + value, 0);
  const casesTotal = Object.values(overview?.cases_by_status ?? {}).reduce((sum, value) => sum + value, 0);

  return (
    <ProtectedRoute role={["admin", "registry_officer", "huduma_staff"]}>
      <DashboardShell title="Reports and analytics">
        <div className="page-intro"><p>Institutional summaries returned by the current reporting API. Values are not supplemented with sample data.</p></div>
        <InlineNotice tone="warning">The reporting API does not expose ADR outcomes, investigation workload, settlement obligations, or a refunds-adjusted financial balance. Those reports are unavailable here.</InlineNotice>
        <div className="stat-grid">
          <StatCard label="Recorded complaints" value={overviewLoading || overviewError ? "—" : complaintsTotal} icon={<FileText size={16} />} />
          <StatCard label="Recorded cases" value={overviewLoading || overviewError ? "—" : casesTotal} icon={<Clock3 size={16} />} />
          <StatCard label="Complaints in last 30 days" value={overviewLoading || overviewError ? "—" : overview?.complaints_last_30_days ?? 0} />
          <StatCard label="Overdue cases" value={overviewLoading || overviewError ? "—" : overview?.overdue_cases ?? 0} detail="Only cases with a recorded deadline are counted" />
        </div>
        {overviewError && <ErrorState message={overviewError} onRetry={reloadOverview} />}
        <div className="split-layout">
          <Panel title="Complaints by status" description="Counts returned by the overview endpoint.">
            {overviewLoading ? <LoadingState /> : overview ? <Bars data={overview.complaints_by_status} /> : overviewError ? null : <EmptyState title="No report data" description="The report endpoint returned no summary." />}
          </Panel>
          <Panel title="Cases by status" description="Counts returned by the overview endpoint.">
            {overviewLoading ? <LoadingState /> : overview ? <Bars data={overview.cases_by_status} /> : overviewError ? null : <EmptyState title="No report data" description="The report endpoint returned no summary." />}
          </Panel>
        </div>
        {reportError && <ErrorState message={reportError} onRetry={reloadReport} />}
        <Panel title="Complaint categories" description="Rows are grouped by category and complaint status.">
          {reportLoading ? <LoadingState label="Loading category report" /> : reportError ? null : !complaintReport?.length ? <EmptyState title="No category data" description="There are no complaint records in the current report." /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Category</th><th>Status</th><th>Complaints</th></tr></thead>
              <tbody>{complaintReport.map((row) => <tr key={`${row.category}-${row.status}`}><td>{row.category}</td><td><StatusBadge status={row.status} /></td><td>{row.count}</td></tr>)}</tbody>
            </table></div>
          )}
        </Panel>
        <Panel title="Transactions by currency and status" description="The endpoint sums transaction amounts; it does not calculate net payments or obligations.">
          {overviewLoading ? <LoadingState /> : overview?.transactions_by_currency_and_status.length ? (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Currency</th><th>Status</th><th>Recorded total</th></tr></thead>
              <tbody>{overview.transactions_by_currency_and_status.map((row, index) => <tr key={`${row.currency}-${row.status}-${index}`}><td>{row.currency}</td><td><StatusBadge status={row.status} /></td><td>{formatCurrency(row.amount, row.currency)}</td></tr>)}</tbody>
            </table></div>
          ) : !overviewError ? <EmptyState title="No transactions reported" description="No financial transaction totals were returned." /> : null}
          <InlineNotice tone="warning">Amounts are grouped by currency and status. They should not be interpreted as a net balance, refunds-adjusted total, or payment-provider reconciliation.</InlineNotice>
        </Panel>
      </DashboardShell>
    </ProtectedRoute>
  );
}

function Bars({ data }: { data: Record<string, number> }) {
  const values = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...values.map(([, value]) => value));
  if (values.length === 0) return <EmptyState title="No records" description="No status counts were returned." />;
  return (
    <div className="bar-list">{values.map(([label, value]) => (
      <div className="bar-row" key={label}>
        <span>{humanize(label)}</span>
        <span className="bar-track" aria-hidden="true"><span className="bar-fill" style={{ width: `${(value / max) * 100}%` }} /></span>
        <strong>{value}</strong>
      </div>
    ))}</div>
  );
}

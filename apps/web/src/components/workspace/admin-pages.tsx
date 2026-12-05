"use client";

import { FormEvent, useState } from "react";
import { Pencil, Plus, Search, UserRound } from "lucide-react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import { UserProfile, UserRole } from "@/lib/api";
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

const roles: UserRole[] = [
  "complainant",
  "huduma_staff",
  "registry_officer",
  "investigator",
  "adr_officer",
  "admin",
  "advocate",
  "finance_officer",
];

export function AdminUsersPage() {
  const { user, authorizedRequest } = useAuth();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("complainant");
  const [active, setActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const usersResource = useApiResource<UserProfile[]>("/api/v1/auth/users");
  const allUsers = usersResource.data ?? [];
  const users = allUsers.filter((item) =>
    `${item.name} ${item.email}`.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const activeAdminCount = allUsers.filter((item) => item.role === "admin" && item.is_active).length;

  function startEdit(item: UserProfile) {
    setEditing(item);
    setName(item.name);
    setRole(item.role);
    setActive(item.is_active);
    setError("");
    setMessage("");
  }

  async function saveUser(event: FormEvent) {
    event.preventDefault();
    if (!editing) return;
    if (editing.id === user?.id && !active) {
      setError("You cannot deactivate the currently signed-in account.");
      return;
    }
    if (
      editing.role === "admin" &&
      editing.is_active &&
      activeAdminCount <= 1 &&
      (!active || role !== "admin")
    ) {
      setError("The last active administrator cannot be deactivated or demoted. The backend also has a known check-order issue, so this action is blocked here.");
      return;
    }
    if (!window.confirm(`Save account changes for ${editing.email}?`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await authorizedRequest<UserProfile>(`/api/v1/auth/users/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({ full_name: name, role, is_active: active }),
      });
      setMessage(`Account changes saved for ${editing.email}.`);
      setEditing(null);
      usersResource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The account could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProtectedRoute role="admin">
      <DashboardShell title="User management">
        <div className="page-intro"><p>Review accounts and update the fields supported by the administrator endpoint.</p></div>
        {error && <ErrorState message={error} />}
        {message && <div className="alert alert-success" role="status">{message}</div>}
        <div className="split-layout">
          <Panel title="Accounts" description={`${users.length} matching accounts`}>
            <form className="toolbar" onSubmit={(event) => event.preventDefault()}>
              <div className="search-control"><Search size={15} aria-hidden="true" /><input aria-label="Search users" placeholder="Search name or email" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
            </form>
            <InlineNotice tone="info">The current API supports account updates, but not account creation, profile editing by users, or password-reset delivery.</InlineNotice>
            {usersResource.loading ? <LoadingState label="Loading accounts" /> : usersResource.error ? <ErrorState message={usersResource.error} onRetry={usersResource.reload} /> : users.length === 0 ? <EmptyState title="No users found" description="Try another search." /> : (
              <div className="table-wrap"><table className="data-table">
                <thead><tr><th>User</th><th>Role</th><th>Account</th><th /></tr></thead>
                <tbody>{users.map((item) => <tr key={item.id}>
                  <td><span className="table-primary">{item.name}</span><span className="table-secondary">{item.email}</span></td>
                  <td>{humanize(item.role)}</td>
                  <td><StatusBadge status={item.is_active ? "active" : "inactive"} /></td>
                  <td><button className="text-button" type="button" onClick={() => startEdit(item)}><Pencil size={14} /> Edit</button></td>
                </tr>)}</tbody>
              </table></div>
            )}
          </Panel>
          <Panel title={editing ? "Update account" : "Account access"} description={editing ? editing.email : "Choose an account to edit."}>
            {editing ? (
              <form onSubmit={saveUser}>
                <div className="field"><label htmlFor="user-name">Full name</label><input id="user-name" minLength={2} maxLength={255} required value={name} onChange={(event) => setName(event.target.value)} /></div>
                <div className="field"><label htmlFor="user-role">Role</label><select id="user-role" value={role} onChange={(event) => setRole(event.target.value as UserRole)}>{roles.map((item) => <option value={item} key={item}>{humanize(item)}</option>)}</select></div>
                <label className="field-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /><span>Account active</span></label>
                <div className="form-actions"><button className="button button-secondary" type="button" onClick={() => setEditing(null)}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button></div>
              </form>
            ) : <EmptyState title="No account selected" description="Select Edit in the account table to update its name, role or activation status." action={<UserRound size={18} />} />}
          </Panel>
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}

type Category = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
};

export function AdminCategoriesPage() {
  const { authorizedRequest } = useAuth();
  const resource = useApiResource<Category[]>("/api/v1/admin/complaint-categories?active_only=false");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editing, setEditing] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function edit(item: Category) {
    setEditing(item);
    setName(item.name);
    setDescription(item.description ?? "");
    setError("");
  }

  async function saveCategory(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (editing) {
        await authorizedRequest(`/api/v1/admin/complaint-categories/${editing.id}`, {
          method: "PATCH",
          body: JSON.stringify({ name, description: description || null }),
        });
        setMessage("Complaint category updated.");
      } else {
        await authorizedRequest("/api/v1/admin/complaint-categories", {
          method: "POST",
          body: JSON.stringify({ name, description: description || null }),
        });
        setMessage("Complaint category created.");
      }
      setName("");
      setDescription("");
      setEditing(null);
      resource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The category could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  async function deactivate(item: Category) {
    if (!window.confirm(`Deactivate “${item.name}”? Existing complaints will keep their recorded category.`)) return;
    setError("");
    setMessage("");
    try {
      await authorizedRequest<void>(`/api/v1/admin/complaint-categories/${item.id}`, { method: "DELETE" });
      setMessage(`“${item.name}” was deactivated.`);
      resource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The category could not be deactivated.");
    }
  }

  return (
    <ProtectedRoute role="admin">
      <DashboardShell title="Complaint categories">
        <div className="page-intro"><p>Categories are used by complaint intake. The current backend supports creation, rename/description updates and deactivation.</p></div>
        {error && <ErrorState message={error} />}
        {message && <div className="alert alert-success" role="status">{message}</div>}
        <div className="split-layout">
          <Panel title="Configured categories">
            {resource.loading ? <LoadingState label="Loading categories" /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.reload} /> : !resource.data?.length ? <EmptyState title="No categories configured" description="Add a category to make it available in complaint intake." /> : (
              <div className="table-wrap"><table className="data-table">
                <thead><tr><th>Category</th><th>Status</th><th /></tr></thead>
                <tbody>{resource.data.map((item) => <tr key={item.id}>
                  <td><span className="table-primary">{item.name}</span><span className="table-secondary">{item.description || "No description"}</span></td>
                  <td><StatusBadge status={item.active ? "active" : "inactive"} /></td>
                  <td><div className="button-row"><button className="text-button" type="button" onClick={() => edit(item)}><Pencil size={14} /> Edit</button>{item.active && <button className="text-button" type="button" onClick={() => deactivate(item)}>Deactivate</button>}</div></td>
                </tr>)}</tbody>
              </table></div>
            )}
          </Panel>
          <Panel title={editing ? "Edit category" : "Add category"}>
            <form onSubmit={saveCategory}>
              <div className="field"><label htmlFor="category-name">Name</label><input id="category-name" minLength={2} maxLength={100} required value={name} onChange={(event) => setName(event.target.value)} /></div>
              <div className="field"><label htmlFor="category-description">Description</label><textarea id="category-description" maxLength={2000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} /></div>
              <div className="button-row"><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : editing ? "Save category" : <><Plus size={15} /> Add category</>}</button>{editing && <button className="button button-secondary" type="button" onClick={() => { setEditing(null); setName(""); setDescription(""); }}>Cancel</button>}</div>
            </form>
          </Panel>
        </div>
      </DashboardShell>
    </ProtectedRoute>
  );
}

type AuditEntry = {
  id: string;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  request_id: string | null;
  ip_address: string | null;
  metadata: Record<string, unknown> | null;
  previous_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  created_at: string;
};

export function AdminAuditLogsPage() {
  const [resourceType, setResourceType] = useState("");
  const [resourceId, setResourceId] = useState("");
  const [submittedFilters, setSubmittedFilters] = useState({ resourceType: "", resourceId: "" });
  const query = new URLSearchParams({ limit: "100" });
  if (submittedFilters.resourceType) query.set("resource_type", submittedFilters.resourceType);
  if (submittedFilters.resourceId) query.set("resource_id", submittedFilters.resourceId);
  const resource = useApiResource<AuditEntry[]>(`/api/v1/admin/audit-logs?${query.toString()}`);

  return (
    <ProtectedRoute role="admin">
      <DashboardShell title="Audit log">
        <div className="page-intro"><p>Audit entries returned by the backend, up to 100 per request. Unpopulated metadata is shown as unavailable.</p></div>
        <Panel title="Audit events">
          <form className="toolbar" onSubmit={(event) => { event.preventDefault(); setSubmittedFilters({ resourceType: resourceType.trim(), resourceId: resourceId.trim() }); }}>
            <div className="field"><label htmlFor="audit-resource-type">Resource type</label><input id="audit-resource-type" value={resourceType} onChange={(event) => setResourceType(event.target.value)} /></div>
            <div className="field"><label htmlFor="audit-resource-id">Resource ID</label><input id="audit-resource-id" value={resourceId} onChange={(event) => setResourceId(event.target.value)} /></div>
            <button className="button button-secondary" type="submit">Apply filters</button>
          </form>
          {resource.loading ? <LoadingState label="Loading audit events" /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.reload} /> : !resource.data?.length ? <EmptyState title="No audit events" description="No entries matched the selected filters." /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Action</th><th>Actor</th><th>Resource</th><th>Request ID</th><th>Timestamp</th><th>Details</th></tr></thead>
              <tbody>{resource.data.map((item) => <tr key={item.id}>
                <td><span className="table-primary">{humanize(item.action)}</span></td><td>{item.actor_id ?? "System / unavailable"}</td>
                <td>{item.resource_type}{item.resource_id ? <span className="table-secondary">{item.resource_id}</span> : ""}</td>
                <td>{item.request_id ?? "Not recorded"}</td><td>{formatDate(item.created_at)}</td>
                <td><details><summary>View</summary><pre className="json-preview">{JSON.stringify({ metadata: item.metadata, previous_values: item.previous_values, new_values: item.new_values, ip_address: item.ip_address }, null, 2)}</pre></details></td>
              </tr>)}</tbody>
            </table></div>
          )}
        </Panel>
      </DashboardShell>
    </ProtectedRoute>
  );
}

type Job = {
  id: string;
  task_type: string;
  entity_type: string;
  entity_id: string;
  status: string;
  attempts: number;
  error_message: string | null;
  created_at: string;
};

export function AdminJobsPage() {
  const [status, setStatus] = useState("");
  const path = `/api/v1/admin/jobs?limit=100${status ? `&status_filter=${encodeURIComponent(status)}` : ""}`;
  const resource = useApiResource<Job[]>(path);
  return (
    <ProtectedRoute role="admin">
      <DashboardShell title="Background jobs">
        <div className="page-intro"><p>PostgreSQL job records for document extraction and approved-brief audio generation.</p></div>
        <InlineNotice tone="info">Queued tasks require the separate PostgreSQL worker process (`python -m app.worker`). Failed tasks are recorded for review and are not retried automatically.</InlineNotice>
        <Panel title="Job register">
          <div className="toolbar"><div className="field"><label htmlFor="job-status">Status filter</label><select id="job-status" value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="queued">Queued</option><option value="processing">Processing</option><option value="completed">Completed</option><option value="failed">Failed</option></select></div></div>
          {resource.loading ? <LoadingState label="Loading jobs" /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.reload} /> : !resource.data?.length ? <EmptyState title="No job records" description="The backend has not stored jobs matching this filter." /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Task</th><th>Entity</th><th>Status</th><th>Attempts</th><th>Error</th><th>Created</th></tr></thead>
              <tbody>{resource.data.map((item) => <tr key={item.id}><td><span className="table-primary">{humanize(item.task_type)}</span><span className="table-secondary">{item.id}</span></td><td>{item.entity_type}<span className="table-secondary">{item.entity_id}</span></td><td><StatusBadge status={item.status} /></td><td>{item.attempts}</td><td>{item.error_message ?? "None recorded"}</td><td>{formatDate(item.created_at)}</td></tr>)}</tbody>
            </table></div>
          )}
        </Panel>
      </DashboardShell>
    </ProtectedRoute>
  );
}

type Runtime = {
  environment: string;
  providers: Record<string, string>;
  ai_external_processing_approved: boolean;
  workers: string;
};

function integrationState(name: string, value: string, aiExternalProcessingApproved: boolean) {
  if (name === "ai") {
    if (!aiExternalProcessingApproved) return "disabled";
    return value === "unconfigured" ? "not_configured" : "approved";
  }
  if (name === "ocr") return value === "tesseract" ? "local_enabled" : "not_configured";
  if (name === "tts") return value === "sapi" ? "local_enabled" : "not_configured";
  if (name === "storage") return value === "local" ? "local_enabled" : "not_configured";
  return value === "none" || value === "unconfigured" ? "not_configured" : "configured";
}

export function AdminSystemPage() {
  const resource = useApiResource<Runtime>("/api/v1/admin/runtime");
  return (
    <ProtectedRoute role="admin">
      <DashboardShell title="System status">
        <div className="page-intro"><p>Configured runtime integrations. This view does not verify live provider or worker health.</p></div>
        {resource.loading ? <LoadingState label="Loading runtime configuration" /> : resource.error ? <ErrorState message={resource.error} onRetry={resource.reload} /> : resource.data ? (
          <>
            <InlineNotice tone="info">External AI processing is disabled unless explicitly approved. This instance uses local Tesseract for OCR and Windows SAPI for speech. Email, payments, and malware scanning are not configured.</InlineNotice>
            <div className="stat-grid"><div className="stat-card"><div className="stat-topline">Environment</div><strong className="stat-text">{resource.data.environment}</strong></div><div className="stat-card"><div className="stat-topline">Worker configuration</div><strong className="stat-small">{resource.data.workers}</strong></div></div>
            <Panel title="Provider settings" description="Local integrations are configured; external provider approval does not certify service health.">
              <div className="table-wrap"><table className="data-table">
                <thead><tr><th>Integration</th><th>Configured value</th><th>Operational state</th></tr></thead>
                <tbody>{Object.entries(resource.data.providers).map(([name, value]) => <tr key={name}><td>{humanize(name)}</td><td><code>{value}</code></td><td><StatusBadge status={integrationState(name, value, resource.data!.ai_external_processing_approved)} /></td></tr>)}</tbody>
              </table></div>
            </Panel>
          </>
        ) : null}
      </DashboardShell>
    </ProtectedRoute>
  );
}

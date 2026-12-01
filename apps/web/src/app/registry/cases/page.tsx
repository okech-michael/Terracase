"use client";

import { FormEvent, useEffect, useState } from "react";
import { Download, Scale } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { downloadCsv } from "@/lib/download-csv";

const assignmentRoles = ["investigator", "adr_officer", "advocate"];
type AssignableUser = { id: string; name: string; role: string };
type RegisteredCase = {
  id: string;
  reference: string;
  title: string;
  status: string;
  assignments: Array<{ user_id: string; name: string; role: string; active: boolean }>;
};

function RegistryCasesContent() {
  const { authorizedRequest } = useAuth();
  const [cases, setCases] = useState<RegisteredCase[]>([]);
  const [usersByRole, setUsersByRole] = useState<Record<string, AssignableUser[]>>({});
  const [selectedRoles, setSelectedRoles] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setError("");
    try {
      const [caseRows, ...userRows] = await Promise.all([
        authorizedRequest("/api/v1/registry/cases"),
        ...assignmentRoles.map((role) => authorizedRequest(`/api/v1/registry/assignable-users?role=${role}`)),
      ]);
      setCases(caseRows);
      setUsersByRole(Object.fromEntries(assignmentRoles.map((role, index) => [role, userRows[index]])));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load registered cases");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  function exportCases() {
    downloadCsv("terracase-cases.csv", ["Case", "Complaint", "Status", "Assigned professionals"], cases.map((item) => [
      item.reference,
      item.title,
      item.status,
      item.assignments.filter((assignment) => assignment.active).map((assignment) => `${assignment.name} (${assignment.role})`).join("; "),
    ]));
  }

  async function assignCase(event: FormEvent<HTMLFormElement>, caseId: string) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const role = String(form.get("role"));
    const userId = String(form.get("user_id"));
    setError("");
    try {
      await authorizedRequest(`/api/v1/registry/cases/${caseId}/assignments`, {
        method: "POST",
        body: JSON.stringify({ role, user_id: userId }),
      });
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to assign this case");
    }
  }

  return (
    <DashboardShell title="Registered cases" roleLabel="Registry Officer" active="Cases">
      <div className="page-toolbar">
        <div><h2>Formal case register</h2><p>Assign investigators, ADR officers, and advocates to registered complaints.</p></div>
        <div className="toolbar-actions"><button type="button" className="secondary-button" disabled={loading || cases.length === 0} onClick={exportCases}><Download size={15} /> Export register</button></div>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <section className="panel">
        <div className="panel-header"><h3>Registered cases</h3><small>{cases.length} records</small></div>
        {loading ? <p style={{ padding: 16 }}>Loading cases...</p> : cases.length === 0 ? <p style={{ padding: 16 }}>No registered cases are available to assign.</p> : (
          <div className="table-scroll">
            <table className="case-table">
              <thead><tr><th>Case</th><th>Matter</th><th>Status</th><th>Assigned professionals</th><th>Assign</th></tr></thead>
              <tbody>{cases.map((item) => {
                const role = selectedRoles[item.id] ?? "investigator";
                const availableUsers = usersByRole[role] ?? [];
                return (
                  <tr key={item.id}>
                    <td><strong>{item.reference}</strong></td>
                    <td>{item.title}</td>
                    <td><span className="status-pill blue"><Scale size={12} /> {item.status}</span></td>
                    <td>{item.assignments.filter((assignment) => assignment.active).map((assignment) => `${assignment.name} (${assignment.role.replaceAll("_", " ")})`).join(", ") || "Unassigned"}</td>
                    <td>
                      <form className="case-assignment-form" onSubmit={(event) => assignCase(event, item.id)}>
                        <select name="role" value={role} onChange={(event) => setSelectedRoles((current) => ({ ...current, [item.id]: event.target.value }))}>
                          {assignmentRoles.map((assignmentRole) => <option key={assignmentRole} value={assignmentRole}>{assignmentRole.replaceAll("_", " ")}</option>)}
                        </select>
                        <select name="user_id" defaultValue="">
                          <option value="" disabled>Select person</option>
                          {availableUsers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                        </select>
                        <button className="secondary-button" type="submit" disabled={!availableUsers.length}>Assign</button>
                      </form>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
      </section>
    </DashboardShell>
  );
}

export default function RegistryCasesPage() {
  return <ProtectedRoute role="registry_officer"><RegistryCasesContent /></ProtectedRoute>;
}

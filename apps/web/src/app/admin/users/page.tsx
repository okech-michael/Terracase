"use client";

import { FormEvent, useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";

const roles = [
  "complainant",
  "huduma_staff",
  "registry_officer",
  "investigator",
  "adr_officer",
  "advocate",
  "admin",
];

function AdminUsersContent() {
  const { authorizedRequest } = useAuth();
  const [users, setUsers] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("complainant");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function loadUsers() {
    try {
      setUsers(await authorizedRequest("/api/v1/auth/users"));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load users");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadUsers(); }, []);

  async function createUser(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      await authorizedRequest("/api/v1/auth/users", {
        method: "POST",
        body: JSON.stringify({ name, email, password, role }),
      });
      setName("");
      setEmail("");
      setPassword("");
      await loadUsers();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add user");
    }
  }

  return (
    <DashboardShell title="User administration" roleLabel="Administrator" active="Work queue">
      <div className="page-toolbar"><div><h2>Manage user access</h2><p>Create staff and public accounts with role-appropriate access.</p></div></div>
      <form className="panel workflow-form" onSubmit={createUser}>
        <h3>Add a user</h3>
        <label className="field"><span>Full name</span><input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={255} required /></label>
        <label className="field"><span>Email</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
        <label className="field"><span>Initial password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} minLength={12} required /><small>Use a unique password and share it only through an approved secure channel.</small></label>
        <label className="field"><span>Role</span><select value={role} onChange={(event) => setRole(event.target.value)}>{roles.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select></label>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="solid-button">Create account</button>
      </form>
      <section className="panel" style={{ marginTop: 16 }}>
        <div className="panel-header"><h3>Accounts</h3><small>{users.length} accounts</small></div>
        {loading ? <p>Loading accounts...</p> : (
          <table className="case-table">
            <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th></tr></thead>
            <tbody>{users.map((item) => <tr key={item.id}><td>{item.name}</td><td>{item.email}</td><td>{item.role.replaceAll("_", " ")}</td><td>{item.is_active ? "Active" : "Inactive"}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </DashboardShell>
  );
}

export default function AdminUsersPage() {
  return <ProtectedRoute role="admin"><AdminUsersContent /></ProtectedRoute>;
}

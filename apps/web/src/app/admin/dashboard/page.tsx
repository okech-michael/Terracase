import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="admin"><DashboardShell title="System administration" roleLabel="Administrator" active="Overview">
    <div className="page-toolbar"><div><h2>Access and system controls</h2><p>Manage roles, audit activity and operational configuration.</p></div><Link href="/admin/users" className="solid-button">Manage users</Link></div>
    <div className="metric-grid">
      {[["Active users","42","Across 7 roles"],["Role changes","3","This month"],["Audit events","1,284","Append-only log"],["System health","Healthy","All core services"]].map(([label,value,detail]) => (
        <article className="metric-card" key={label}><div className="metric-card-header"><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>
      ))}
    </div>
  </DashboardShell></ProtectedRoute>;
}

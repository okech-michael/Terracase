import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="advocate"><DashboardShell title="Advocate response portal" roleLabel="Advocate" active="Complaints">
    <div className="page-toolbar"><div><h2>Notices and responses</h2><p>Review authorised notices and submit case responses.</p></div><Link href="/workflows/new?type=advocate_response" className="solid-button">Prepare response</Link></div>
    <div className="metric-grid">
      {[["Open notices","2","Action required"],["Response deadline","5 Dec","TC-2026-1041"],["Submitted responses","7","Verified"],["Case profiles","11","Confirmed links"]].map(([label,value,detail]) => (
        <article className="metric-card" key={label}><div className="metric-card-header"><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>
      ))}
    </div>
  </DashboardShell></ProtectedRoute>;
}

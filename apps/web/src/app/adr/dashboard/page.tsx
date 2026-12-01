import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="adr_officer"><DashboardShell title="ADR workspace" roleLabel="ADR Officer" active="Cases">
    <div className="page-toolbar"><div><h2>Alternative dispute resolution</h2><p>Monitor mediations and settlement offers.</p></div><Link href="/workflows/new?type=mediation" className="solid-button">Schedule mediation</Link></div>
    <div className="metric-grid">
      {[["Active mediations","6","2 scheduled this week"],["Settlement offers","4","1 awaiting response"],["Resolved through ADR","18","This quarter"],["Hearings awaiting report","3","Due within 7 days"]].map(([label,value,detail]) => (
        <article className="metric-card" key={label}><div className="metric-card-header"><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>
      ))}
    </div>
  </DashboardShell></ProtectedRoute>;
}

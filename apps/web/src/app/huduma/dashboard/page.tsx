import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="huduma_staff"><DashboardShell title="Huduma assisted intake" roleLabel="Huduma Centre Staff" active="Complaints">
    <div className="page-toolbar"><div><h2>Assisted complaint intake</h2><p>Create an accessible record on behalf of a complainant.</p></div><Link href="/workflows/new?type=assisted_intake" className="solid-button">Start assisted complaint</Link></div>
    <div className="metric-grid">
      {[["Intakes today","8","Kisumu Huduma Centre"],["Awaiting documents","3","Complainant follow-up"],["Submitted this week","21","All channels"],["Pending verification","2","Identity confirmation"]].map(([label,value,detail]) => (
        <article className="metric-card" key={label}><div className="metric-card-header"><span>{label}</span></div><strong>{value}</strong><small>{detail}</small></article>
      ))}
    </div>
  </DashboardShell></ProtectedRoute>;
}

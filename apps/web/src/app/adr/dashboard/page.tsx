import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="adr_officer"><DashboardShell title="ADR dashboard" roleLabel="ADR Officer"><p>No ADR records are available yet.</p></DashboardShell></ProtectedRoute>;
}

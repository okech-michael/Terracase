import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="complainant"><DashboardShell title="Complainant dashboard" roleLabel="Complainant"><p>No complaints have been submitted.</p></DashboardShell></ProtectedRoute>;
}

import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="investigator"><DashboardShell title="Investigator dashboard" roleLabel="Investigator"><p>No assigned investigations are available yet.</p></DashboardShell></ProtectedRoute>;
}

import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="registry_officer"><DashboardShell title="Registry dashboard" roleLabel="Registry Officer"><p>No registry work queue is available yet.</p></DashboardShell></ProtectedRoute>;
}

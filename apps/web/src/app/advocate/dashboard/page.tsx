import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="advocate"><DashboardShell title="Advocate dashboard" roleLabel="Advocate"><p>No authorised responses or submissions are available yet.</p></DashboardShell></ProtectedRoute>;
}

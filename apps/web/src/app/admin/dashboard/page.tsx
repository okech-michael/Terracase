import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="admin"><DashboardShell title="Administrator dashboard" roleLabel="Administrator"><p>User management tools are pending implementation.</p></DashboardShell></ProtectedRoute>;
}

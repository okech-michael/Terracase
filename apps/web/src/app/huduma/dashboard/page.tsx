import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

export default function Page() {
  return <ProtectedRoute role="huduma_staff"><DashboardShell title="Huduma Centre dashboard" roleLabel="Huduma Centre Staff"><p>Assisted intake tools are pending implementation.</p></DashboardShell></ProtectedRoute>;
}

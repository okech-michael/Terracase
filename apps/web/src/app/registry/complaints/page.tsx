import { ProtectedRoute } from "@/components/auth/protected-route";
import Link from "next/link";

export default function RegistryComplaintsPage() {
  return (
    <ProtectedRoute role="registry_officer">
      <main style={{ padding: 40 }}>
        <h1 style={{ fontSize: 24, marginTop: 0 }}>Complaint queue</h1>
        <p><Link href="/registry/dashboard">Open the live complaint queue</Link></p>
      </main>
    </ProtectedRoute>
  );
}

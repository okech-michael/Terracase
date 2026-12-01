import { ProtectedRoute } from "@/components/auth/protected-route";

export default function RegistryCasesPage() {
  return (
    <ProtectedRoute role="registry_officer">
      <main style={{ padding: 40 }}>
        <h1 style={{ fontSize: 24, marginTop: 0 }}>Registered cases</h1>
        <p style={{ color: "var(--muted)" }}>Formal case records are linked from the complaint detail workflow.</p>
      </main>
    </ProtectedRoute>
  );
}

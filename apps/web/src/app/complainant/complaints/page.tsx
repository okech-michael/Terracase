import { ProtectedRoute } from "@/components/auth/protected-route";
import Link from "next/link";

export default function ComplaintsPage() {
  return (
    <ProtectedRoute role="complainant">
      <main style={{ minHeight: "100vh", padding: 40 }}>
        <header style={{ display: "flex", justifyContent: "space-between" }}>
          <h1 style={{ fontSize: 24, margin: 0 }}>My complaints</h1>
          <Link className="primary-button" style={{ width: "auto", marginTop: 0, padding: "9px 14px" }} href="/complainant/complaints/new">Submit complaint</Link>
        </header>
        <section style={{ marginTop: 24, background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20 }}>
          <p style={{ color: "var(--muted)" }}>Complaint records are available from your dashboard.</p>
        </section>
      </main>
    </ProtectedRoute>
  );
}

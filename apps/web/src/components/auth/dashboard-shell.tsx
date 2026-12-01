"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function DashboardShell({
  title,
  roleLabel,
  children,
}: {
  title: string;
  roleLabel: string;
  children: React.ReactNode;
}) {
  const { user, logout } = useAuth();
  const router = useRouter();

  async function signOut() {
    await logout();
    router.replace("/login");
  }

  return (
    <main className="dashboard">
      <aside className="dashboard-nav">
        <strong>TerraCase</strong>
        <nav style={{ display: "grid", gap: 8, marginTop: 32 }}>
          <span>Overview</span>
        </nav>
      </aside>
      <section className="dashboard-main">
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div><p style={{ margin: 0, color: "var(--muted)" }}>{roleLabel}</p><h1 style={{ margin: "6px 0 0", fontSize: 24 }}>{title}</h1></div>
          <button onClick={signOut} style={{ border: "1px solid var(--line)", borderRadius: 6, background: "white", padding: "9px 14px" }}>Sign out</button>
        </header>
        <div className="dashboard-empty">
          <div>{children}<p style={{ color: "var(--muted)", marginBottom: 0 }}>{user?.name} — {user?.email}</p></div>
        </div>
      </section>
    </main>
  );
}

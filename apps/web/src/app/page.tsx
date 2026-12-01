import { ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", gridTemplateColumns: "240px 1fr" }}>
      <aside style={{ background: "var(--nav)", color: "white", padding: "24px 20px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, fontWeight: 700 }}>
          <ShieldCheck size={22} />
          TerraCase
        </div>
        <nav style={{ display: "grid", gap: 6, marginTop: 36 }}>
          {["Overview", "Complaints", "Cases", "Documents", "Notifications"].map((item, index) => (
            <div key={item} style={{ padding: "10px 12px", borderRadius: 6, background: index === 0 ? "rgba(255,255,255,.12)" : "transparent" }}>
              {item}
            </div>
          ))}
        </nav>
      </aside>
      <section style={{ padding: "32px 40px" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>Case management workspace</p>
            <h1 style={{ margin: "6px 0 0", fontSize: 24 }}>Overview</h1>
          </div>
          <button style={{ border: "1px solid var(--line)", background: "white", padding: "9px 14px", borderRadius: 6 }}>Institution profile</button>
        </header>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16, marginTop: 28 }}>
          {["New complaints", "Active cases", "Pending documents"].map((label) => (
            <article key={label} style={{ background: "white", border: "1px solid var(--line)", borderRadius: 8, padding: 20 }}>
              <p style={{ margin: 0, color: "var(--muted)", fontSize: 14 }}>{label}</p>
              <strong style={{ display: "block", fontSize: 28, marginTop: 12 }}>Pending setup</strong>
            </article>
          ))}
        </div>
        <section style={{ marginTop: 20, background: "white", border: "1px solid var(--line)", borderRadius: 8, minHeight: 260, padding: 20 }}>
          <h2 style={{ margin: 0, fontSize: 16 }}>System status</h2>
          <p style={{ color: "var(--muted)", marginTop: 12 }}>Backend and database configuration are in progress. No institutional records are shown.</p>
        </section>
      </section>
    </main>
  );
}

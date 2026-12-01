"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, ArrowUpRight, Clock3, Download, FileCheck2, Files, Plus, Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { downloadCsv } from "@/lib/download-csv";

function RegistryDashboardContent() {
  const { authorizedRequest } = useAuth();
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    authorizedRequest("/api/v1/registry/complaints")
      .then(setComplaints)
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, []);
  const demoComplaints = [
    { id: "TC-2026-1048", reference: "TC-2026-1048", title: "Withholding of client settlement funds", status: "submitted", advocate_name: "M. Otieno & Co.", age: "12 days" },
    { id: "TC-2026-1041", reference: "TC-2026-1041", title: "Failure to account for trust money", status: "registry_review", advocate_name: "K. Mwangi Advocates", age: "29 days" },
    { id: "TC-2026-1037", reference: "TC-2026-1037", title: "Unexplained fee and service delay", status: "awaiting_information", advocate_name: "Achieng & Partners", age: "48 days" },
    { id: "TC-2026-1032", reference: "TC-2026-1032", title: "Potential out-of-mandate negligence claim", status: "out_of_scope", advocate_name: "Nduta Legal", age: "61 days" },
  ];
  const rows = complaints.length ? complaints : demoComplaints;
  function exportComplaints() {
    downloadCsv("terracase-complaints.csv", ["Reference", "Title", "Status", "Advocate"], complaints.map((item) => [
      item.reference,
      item.title,
      item.status,
      item.advocate_name,
    ]));
  }
  const awaiting = complaints.filter((item) => item.status === "awaiting_information").length;
  const review = complaints.filter((item) => item.status === "submitted" || item.status === "registry_review").length;
  const scoped = complaints.filter((item) => item.status === "out_of_scope").length;
  const registered = complaints.filter((item) => item.status === "case_registered").length;
  const metrics: Array<[string, string, string, string, LucideIcon]> = [
    ["Complaints received", complaints.length ? String(complaints.length) : "416", "This quarter", "8.4%", Files],
    ["Cases carried forward", "3,331", "Current backlog", "124 older than 180d", Clock3],
    ["Awaiting response", String(awaiting || "38"), "Advocate deadlines", "11 overdue", AlertTriangle],
    ["Cases classified", String(registered || "147"), "This quarter", "73% financial", FileCheck2],
  ];
  return (
    <DashboardShell title="Registry overview" roleLabel="Registry Officer" active="Overview">
      <div className="page-toolbar">
        <div><h2>Good morning, Amina</h2><p>Monday, 1 December 2026 · Registry operations</p></div>
        <div className="toolbar-actions">
          <button type="button" className="secondary-button" disabled={loading || complaints.length === 0} onClick={exportComplaints}><Download size={15} /> Export</button>
          <Link href="/registry/complaints" className="solid-button"><Plus size={15} /> Open complaint queue</Link>
        </div>
      </div>

      <div className="metric-grid">
        {metrics.map(([label, value, detail, trend, Icon]) => (
          <article className="metric-card" key={String(label)}>
            <div className="metric-card-header"><span>{label}</span><span className="metric-icon"><Icon size={16} /></span></div>
            <strong>{String(value)}</strong><small>{detail} · <b>{trend}</b></small>
          </article>
        ))}
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header"><h3>Priority complaint queue</h3><Link href="/registry/complaints">View all <ArrowUpRight size={12} /></Link></div>
          {loading ? <p style={{ padding: 16, color: "var(--muted)" }}>Loading registry records...</p> : (
            <table className="case-table">
              <thead><tr><th>Reference</th><th>Complaint</th><th>Advocate</th><th>Status</th><th>Age</th></tr></thead>
              <tbody>
                {rows.slice(0, 5).map((item) => (
                  <tr key={item.id}>
                    <td><Link href={`/registry/complaints/${item.id}`}><strong>{item.reference}</strong><small>ACC/KISP</small></Link></td>
                    <td><strong>{item.title}</strong><small>Financial / withheld funds</small></td>
                    <td>{item.advocate_name ?? "Pending assignment"}</td>
                    <td><span className={`status-pill ${item.status === "out_of_scope" ? "red" : item.status === "awaiting_information" ? "amber" : item.status === "registry_review" ? "blue" : ""}`}>{item.status?.replaceAll("_", " ")}</span></td>
                    <td>{item.age ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <aside className="panel">
          <div className="panel-header"><h3>Clearing priorities</h3><small>Today</small></div>
          <div className="priority-list">
            {[
              ["1", "Advocate response overdue", "TC-2026-0984", "18 days"],
              ["2", "Surrender order awaiting review", "TC-2026-1018", "7 days"],
              ["3", "Missing evidence request", "TC-2026-1037", "48 days"],
              ["4", "Commissioner conflict check", "TC-2026-1009", "3 days"],
            ].map(([num, title, reference, age]) => (
              <div className="priority-item" key={reference}><span className="priority-icon">{num}</span><div><strong>{title}</strong><small>{reference}</small></div><span className="priority-age">{age}</span></div>
            ))}
          </div>
        </aside>
      </div>

      <section className="panel activity-panel">
        <div className="panel-header"><h3>Backlog snapshot</h3><small>Quarterly view</small></div>
        <div className="backlog-bars">
          {[["0–30 days", 20], ["31–60 days", 42], ["61–90 days", 68], ["91–180 days", 82], ["180+ days", 58]].map(([label, width]) => (
            <div className="backlog-row" key={String(label)}><span>{label}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${width}%` }} /></div><b>{width}</b></div>
          ))}
        </div>
      </section>
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="registry_officer"><RegistryDashboardContent /></ProtectedRoute>;
}

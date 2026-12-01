"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, FilePlus2, MessageSquare } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";

function ComplainantDashboardContent() {
  const { authorizedRequest } = useAuth();
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    authorizedRequest("/api/v1/complaints/my")
      .then(setComplaints)
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, []);
  const awaiting = complaints.filter((item) => item.status === "awaiting_information").length;
  const review = complaints.filter((item) => item.status === "registry_review" || item.status === "submitted").length;
  const registered = complaints.filter((item) => item.status === "case_registered").length;
  const demoComplaints = [
    { id: "1", reference: "TC-2026-1048", title: "Withholding of client settlement funds", status: "Registry review", updated: "Updated today" },
  ];
  const rows = complaints.length ? complaints : demoComplaints;
  const metrics: Array<[string, string, string, string, LucideIcon]> = [
    ["Submitted", complaints.length ? String(complaints.length) : "1", "All complaints", "Current", FilePlus2],
    ["Awaiting information", String(awaiting || "0"), "Your action", "None", MessageSquare],
    ["Registry review", String(review || "1"), "Under assessment", "In progress", Clock3],
    ["Registered cases", String(registered || "0"), "Formal files", "Pending", CheckCircle2],
  ];
  return (
    <DashboardShell title="My complaints" roleLabel="Complainant" active="Complaints">
      <div className="page-toolbar">
        <div><h2>Good morning</h2><p>Track submissions, evidence and Commission updates</p></div>
        <div className="toolbar-actions"><Link className="solid-button" href="/complainant/complaints/new"><FilePlus2 size={15} /> Submit complaint</Link></div>
      </div>
      <div className="metric-grid">
        {metrics.map(([label, value, detail, trend, Icon]) => (
          <article className="metric-card" key={String(label)}>
            <div className="metric-card-header"><span>{label}</span><span className="metric-icon"><Icon size={16} /></span></div>
            <strong>{String(value)}</strong><small>{detail} · <b>{trend}</b></small>
          </article>
        ))}
      </div>
      <section className="panel" style={{ marginTop: 14 }}>
        <div className="panel-header"><h3>Recent complaints</h3><Link href="/complainant/complaints">View all</Link></div>
        {loading ? <p style={{ padding: 16 }}>Loading complaints...</p> : (
          <table className="case-table">
            <thead><tr><th>Reference</th><th>Complaint</th><th>Status</th><th>Update</th><th /></tr></thead>
            <tbody>
              {rows.map((item: any) => (
                <tr key={item.id}>
                  <td><strong>{item.reference}</strong><small>Submitted 18 Nov</small></td>
                  <td><strong>{item.title}</strong><small>Withholding of funds</small></td>
                  <td><span className="status-pill blue">{item.status?.replaceAll("_", " ")}</span></td>
                  <td>{item.updated ?? "Updated today"}</td>
                  <td><Link href={`/complainant/complaints/${item.id}`} aria-label="Open complaint"><ArrowRight size={15} /></Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="complainant"><ComplainantDashboardContent /></ProtectedRoute>;
}

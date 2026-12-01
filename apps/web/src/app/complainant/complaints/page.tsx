 "use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, FilePlus2 } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";

function ComplaintsContent() {
  const { authorizedRequest } = useAuth();
  const [complaints, setComplaints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    authorizedRequest("/api/v1/complaints/my")
      .then(setComplaints)
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, []);
  const rows = complaints.length ? complaints : [
    { id: "1", reference: "TC-2026-1048", title: "Withholding of client settlement funds", status: "registry_review", created_at: "2026-11-18" },
  ];
  return (
    <DashboardShell title="My complaints" roleLabel="Complainant" active="Complaints">
      <div className="page-toolbar">
        <div><h2>Complaint records</h2><p>Track submissions, information requests and formal case status.</p></div>
        <div className="toolbar-actions"><Link href="/complainant/complaints/new" className="solid-button"><FilePlus2 size={15} /> Submit complaint</Link></div>
      </div>
      <section className="panel">
        <div className="panel-header"><h3>My submissions</h3><small>{rows.length} records</small></div>
        {loading ? <p style={{ padding: 16 }}>Loading complaints...</p> : (
          <table className="case-table">
            <thead><tr><th>Reference</th><th>Complaint</th><th>Status</th><th>Submitted</th><th /></tr></thead>
            <tbody>{rows.map((item) => (
              <tr key={item.id}>
                <td><strong>{item.reference}</strong><small>Complainant record</small></td>
                <td><strong>{item.title}</strong><small>{item.category ?? "Withholding of funds"}</small></td>
                <td><span className={`status-pill ${item.status === "awaiting_information" ? "amber" : "blue"}`}>{item.status?.replaceAll("_", " ")}</span></td>
                <td>{item.created_at?.slice(0, 10) ?? "18 Nov 2026"}</td>
                <td><Link href={`/complainant/complaints/${item.id}`} aria-label={`Open ${item.reference}`}><ArrowRight size={15} /></Link></td>
              </tr>
            ))}</tbody>
          </table>
        )}
      </section>
    </DashboardShell>
  );
}

export default function ComplaintsPage() {
  return <ProtectedRoute role="complainant"><ComplaintsContent /></ProtectedRoute>;
}

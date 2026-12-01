 "use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Download, Filter, Plus, Search } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";
import { downloadCsv } from "@/lib/download-csv";

function RegistryComplaintsContent() {
  const { authorizedRequest } = useAuth();
  const [complaints, setComplaints] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (status) params.set("status_filter", status);
    authorizedRequest(`/api/v1/registry/complaints${params.size ? `?${params}` : ""}`)
      .then(setComplaints)
      .catch(() => setComplaints([]))
      .finally(() => setLoading(false));
  }, [search, status]);

  const demoRows = [
    { id: "TC-2026-1048", reference: "TC-2026-1048", title: "Withholding of client settlement funds", category: "Financial complaint", advocate_name: "M. Otieno & Co.", status: "submitted", created_at: "18 Nov 2026" },
    { id: "TC-2026-1041", reference: "TC-2026-1041", title: "Failure to account for trust money", category: "Financial complaint", advocate_name: "K. Mwangi Advocates", status: "registry_review", created_at: "8 Nov 2026" },
    { id: "TC-2026-1037", reference: "TC-2026-1037", title: "Unexplained fee and service delay", category: "Service complaint", advocate_name: "Achieng & Partners", status: "awaiting_information", created_at: "26 Oct 2026" },
  ];
  const rows = complaints.length ? complaints : demoRows;
  function exportComplaints() {
    downloadCsv("terracase-complaints.csv", ["Reference", "Title", "Category", "Advocate", "Status", "Submitted"], complaints.map((item) => [
      item.reference,
      item.title,
      item.category,
      item.advocate_name,
      item.status,
      item.created_at,
    ]));
  }

  return (
    <DashboardShell title="Complaint queue" roleLabel="Registry Officer" active="Complaints">
      <div className="page-toolbar">
        <div><h2>All complaints</h2><p>Review intake, classify matters and move cases through registry.</p></div>
        <div className="toolbar-actions">
          <button type="button" className="secondary-button" disabled={loading || complaints.length === 0} onClick={exportComplaints}><Download size={15} /> Export</button>
          <Link href="/registry/dashboard" className="solid-button"><Plus size={15} /> Registry overview</Link>
        </div>
      </div>
      <section className="panel">
        <div className="panel-header">
          <div className="queue-filters">
            <label className="inline-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search reference, title or advocate" /></label>
            <label className="filter-select"><Filter size={14} /><select value={status} onChange={(event) => setStatus(event.target.value)}><option value="">All statuses</option><option value="submitted">Submitted</option><option value="registry_review">Registry review</option><option value="awaiting_information">Awaiting information</option><option value="out_of_scope">Out of mandate</option><option value="case_registered">Case registered</option></select></label>
          </div>
          <small>{rows.length} records</small>
        </div>
        {loading ? <p style={{ padding: 16 }}>Loading complaint queue...</p> : (
          <table className="case-table">
            <thead><tr><th>Reference</th><th>Complaint</th><th>Advocate</th><th>Status</th><th>Submitted</th></tr></thead>
            <tbody>
              {rows.map((item) => (
                <tr key={item.id}>
                  <td><Link href={`/registry/complaints/${item.id}`}><strong>{item.reference}</strong><small>{item.category ?? "General"}</small></Link></td>
                  <td><strong>{item.title}</strong><small>{item.matter_reference ?? "Matter details pending"}</small></td>
                  <td>{item.advocate_name ?? "Pending assignment"}</td>
                  <td><span className={`status-pill ${item.status === "out_of_scope" ? "red" : item.status === "awaiting_information" ? "amber" : item.status === "registry_review" ? "blue" : ""}`}>{item.status?.replaceAll("_", " ")}</span></td>
                  <td>{item.created_at?.slice(0, 10) ?? "Recently"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </DashboardShell>
  );
}

export default function RegistryComplaintsPage() {
  return <ProtectedRoute role="registry_officer"><RegistryComplaintsContent /></ProtectedRoute>;
}

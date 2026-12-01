"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
  return (
    <DashboardShell title="Complainant dashboard" roleLabel="Complainant">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12, width: "100%", maxWidth: 900, margin: "0 auto 20px" }}>
        <strong>{loading ? "Loading complaints..." : `${complaints.length} submitted`}</strong>
        <Link className="primary-button" style={{ width: "auto", marginTop: 0, padding: "9px 14px" }} href="/complainant/complaints/new">Submit complaint</Link>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, width: "100%", maxWidth: 900, margin: "0 auto" }}>
        {[["Awaiting information", awaiting], ["Registry review", review], ["Registered cases", registered]].map(([label, value]) => (
          <article key={String(label)} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 16, textAlign: "left" }}><span>{label}</span><strong style={{ display: "block", fontSize: 24, marginTop: 8 }}>{String(value)}</strong></article>
        ))}
      </div>
      {!loading && complaints.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>You have not submitted any complaints.</p>
      ) : (
        <div style={{ width: "100%", maxWidth: 900, margin: "20px auto 0", textAlign: "left" }}>
          {complaints.map((item) => (
            <Link key={item.id} href={`/complainant/complaints/${item.id}`} style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--line)", padding: "12px 0" }}>
              <span><strong>{item.reference}</strong><br /><small>{item.title}</small></span>
              <span>{item.status.replaceAll("_", " ")}</span>
            </Link>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="complainant"><ComplainantDashboardContent /></ProtectedRoute>;
}

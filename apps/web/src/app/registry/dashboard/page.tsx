"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { useAuth } from "@/components/auth/auth-provider";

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
  const awaiting = complaints.filter((item) => item.status === "awaiting_information").length;
  const review = complaints.filter((item) => item.status === "submitted" || item.status === "registry_review").length;
  const scoped = complaints.filter((item) => item.status === "out_of_scope").length;
  const registered = complaints.filter((item) => item.status === "case_registered").length;
  return (
    <DashboardShell title="Registry dashboard" roleLabel="Registry Officer">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, width: "100%", maxWidth: 1000, margin: "0 auto 20px" }}>
        {[["Awaiting information", awaiting], ["Review", review], ["Potentially out of scope", scoped], ["Registered cases", registered]].map(([label, value]) => (
          <article key={String(label)} style={{ border: "1px solid var(--line)", borderRadius: 8, padding: 16, textAlign: "left" }}><span>{label}</span><strong style={{ display: "block", fontSize: 24, marginTop: 8 }}>{String(value)}</strong></article>
        ))}
      </div>
      {loading ? <p>Loading registry records...</p> : complaints.length === 0 ? <p style={{ color: "var(--muted)" }}>No complaint submissions are available.</p> : (
        <div style={{ width: "100%", maxWidth: 1000, margin: "0 auto", textAlign: "left" }}>
          {complaints.map((item) => (
            <Link key={item.id} href={`/registry/complaints/${item.id}`} style={{ display: "grid", gridTemplateColumns: "150px 1fr 180px", borderTop: "1px solid var(--line)", padding: "12px 0" }}>
              <strong>{item.reference}</strong><span>{item.title}</span><span>{item.status.replaceAll("_", " ")}</span>
            </Link>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="registry_officer"><RegistryDashboardContent /></ProtectedRoute>;
}

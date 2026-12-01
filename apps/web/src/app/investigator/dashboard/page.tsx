"use client";

import { AlertTriangle, ArrowUpRight, CheckCircle2, Clock3, Files, Scale, Upload } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { DashboardShell } from "@/components/auth/dashboard-shell";

function InvestigatorDashboardContent() {
  const metrics: Array<[string, string, string, string, LucideIcon]> = [
    ["Open investigations", "12", "3 due this week", "4 priority", Files],
    ["Advocate responses", "5", "2 overdue", "Review today", Clock3],
    ["Funds reconciled", "KSh 4.8M", "Across 8 matters", "92% matched", CheckCircle2],
    ["Escalated matters", "3", "Commissioner review", "1 conflict", AlertTriangle],
  ];
  return (
    <DashboardShell title="Investigation workspace" roleLabel="Investigator" active="Cases">
      <div className="page-toolbar">
        <div><h2>Assigned investigations</h2><p>12 open matters · 4 requiring action today</p></div>
        <div className="toolbar-actions"><Link href="/workflows/new?type=evidence_import" className="secondary-button"><Upload size={15} /> Import evidence</Link><Link href="/workflows/new?type=hearing_brief" className="solid-button"><Scale size={15} /> Create hearing brief</Link></div>
      </div>
      <div className="metric-grid">
        {metrics.map(([label, value, detail, trend, Icon]) => (
          <article className="metric-card" key={String(label)}>
            <div className="metric-card-header"><span>{label}</span><span className="metric-icon"><Icon size={16} /></span></div>
            <strong>{value}</strong><small>{detail} · <b>{trend}</b></small>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header"><h3>My active cases</h3><Link href="/workflows">View all work <ArrowUpRight size={12} /></Link></div>
          <table className="case-table">
            <thead><tr><th>Case</th><th>Matter</th><th>Stage</th><th>Next deadline</th></tr></thead>
            <tbody>
              {[
                ["TC-2026-1048", "Settlement fund withholding", "Evidence review", "Fee note · 3 Dec", "amber"],
                ["TC-2026-1041", "Failure to account", "Advocate response", "Response · 5 Dec", "blue"],
                ["TC-2026-1026", "Partnership account dispute", "Reconciliation", "Statement · 8 Dec", ""],
                ["TC-2026-1018", "Undisclosed fee", "Hearing preparation", "Brief · 10 Dec", "red"],
              ].map(([reference, matter, stage, deadline, tone]) => (
                <tr key={reference}><td><strong>{reference}</strong><small>Financial complaint</small></td><td><strong>{matter}</strong><small>M. Otieno & Co.</small></td><td><span className={`status-pill ${tone}`}>{stage}</span></td><td>{deadline}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
        <aside className="panel">
          <div className="panel-header"><h3>Today</h3><Link href="/workflows?type=hearing_brief">Brief queue</Link></div>
          <div className="priority-list">
            {[
              ["09:30", "Reconcile settlement statements", "TC-2026-1048"],
              ["11:00", "Review advocate response", "TC-2026-1041"],
              ["14:30", "Prepare hearing brief", "TC-2026-1018"],
            ].map(([time, task, reference]) => (
              <div className="priority-item" key={reference}><span className="priority-icon"><Clock3 size={15} /></span><div><strong>{task}</strong><small>{reference}</small></div><span className="priority-age">{time}</span></div>
            ))}
          </div>
        </aside>
      </div>
    </DashboardShell>
  );
}

export default function Page() {
  return <ProtectedRoute role="investigator"><InvestigatorDashboardContent /></ProtectedRoute>;
}

"use client";

import { FormEvent, useEffect, useState } from "react";
import { CircleDollarSign } from "lucide-react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import { CaseSummary } from "@/lib/api";
import {
  EmptyState,
  ErrorState,
  formatCurrency,
  formatDate,
  InlineNotice,
  LoadingState,
  Panel,
  StatusBadge,
} from "./ui";
import { useApiResource } from "./use-api-resource";

type Obligation = {
  id: string;
  case_id: string;
  agreement_id: string | null;
  amount: string;
  paid: string;
  remaining: string;
  currency: string;
  status: string;
};

type Transaction = {
  id: string;
  case_id: string;
  obligation_id: string | null;
  reference: string;
  amount: string;
  currency: string;
  type: string;
  channel: string;
  status: string;
  transaction_at: string;
};

export function FinancePage() {
  const { authorizedRequest } = useAuth();
  const casesResource = useApiResource<CaseSummary[]>("/api/v1/cases");
  const transactionsResource = useApiResource<Transaction[]>("/api/v1/finance/transactions");
  const [selectedCase, setSelectedCase] = useState("");
  const obligationsResource = useApiResource<Obligation[]>(
    selectedCase ? `/api/v1/finance/cases/${selectedCase}/obligations` : null,
  );
  const [selectedObligation, setSelectedObligation] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [transactionAmount, setTransactionAmount] = useState("");
  const [currency, setCurrency] = useState("KES");
  const [transactionType, setTransactionType] = useState("payment");
  const [transactionAt, setTransactionAt] = useState("");
  const [notes, setNotes] = useState("");
  const [instalmentAmount, setInstalmentAmount] = useState("");
  const [instalmentDue, setInstalmentDue] = useState("");
  const [reconcileId, setReconcileId] = useState("");
  const [reconcileStatus, setReconcileStatus] = useState("reconciled");
  const [externalReference, setExternalReference] = useState("");
  const [reconcileNote, setReconcileNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!selectedCase && casesResource.data?.length) {
      setSelectedCase(casesResource.data[0].id);
    }
  }, [casesResource.data, selectedCase]);

  useEffect(() => {
    if (selectedObligation && obligationsResource.data) {
      const current = obligationsResource.data.find((item) => item.id === selectedObligation);
      if (current) setCurrency(current.currency);
    }
  }, [obligationsResource.data, selectedObligation]);

  async function submitTransaction(event: FormEvent) {
    event.preventDefault();
    if (!selectedCase || !transactionAt) return;
    if (!window.confirm(`Record ${currency} ${transactionAmount} as a manual transaction? This does not process a payment.`)) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await authorizedRequest<{ id: string; status: string; replayed: boolean }>("/api/v1/finance/transactions", {
        method: "POST",
        body: JSON.stringify({
          case_id: selectedCase,
          obligation_id: selectedObligation || null,
          transaction_reference: transactionReference,
          amount: transactionAmount,
          currency,
          transaction_type: transactionType,
          channel: "manual",
          transaction_at: new Date(transactionAt).toISOString(),
          idempotency_key: crypto.randomUUID(),
          notes: notes || null,
        }),
      });
      setMessage(`Transaction record ${result.id} returned status “${result.status}”. No payment was processed by TerraCase.`);
      setTransactionReference("");
      setTransactionAmount("");
      setTransactionAt("");
      setNotes("");
      transactionsResource.reload();
      obligationsResource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The transaction record could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function createInstalment(event: FormEvent) {
    event.preventDefault();
    if (!selectedObligation || !instalmentDue) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await authorizedRequest<{ id: string; status: string }>(`/api/v1/finance/obligations/${selectedObligation}/instalments`, {
        method: "POST",
        body: JSON.stringify({
          amount: instalmentAmount,
          due_at: new Date(instalmentDue).toISOString(),
        }),
      });
      setMessage(`Instalment ${result.id} was recorded with status “${result.status}”.`);
      setInstalmentAmount("");
      setInstalmentDue("");
      obligationsResource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The instalment could not be recorded.");
    } finally {
      setBusy(false);
    }
  }

  async function reconcile(event: FormEvent) {
    event.preventDefault();
    if (!reconcileId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await authorizedRequest<{ id: string; status: string }>(`/api/v1/finance/transactions/${reconcileId}/reconcile`, {
        method: "POST",
        body: JSON.stringify({
          status: reconcileStatus,
          external_reference: externalReference || null,
          note: reconcileNote || null,
        }),
      });
      setMessage(`Reconciliation record ${result.id} returned status “${result.status}”.`);
      setReconcileId("");
      setExternalReference("");
      setReconcileNote("");
      transactionsResource.reload();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The transaction could not be reconciled.");
    } finally {
      setBusy(false);
    }
  }

  const caseRows = casesResource.data ?? [];
  const obligations = obligationsResource.data ?? [];
  const transactions = transactionsResource.data ?? [];
  const groupedTotals = transactions.reduce<Map<string, number>>((totals, transaction) => {
    const key = `${transaction.currency} · ${transaction.status}`;
    totals.set(key, (totals.get(key) ?? 0) + Number(transaction.amount));
    return totals;
  }, new Map());

  return (
    <ProtectedRoute role={["admin", "registry_officer", "adr_officer"]}>
      <DashboardShell title="Financial records">
        <div className="page-intro"><p>Manual financial records and reconciliation as returned by the backend. No payment provider is connected.</p></div>
        {error && <ErrorState message={error} />}
        {message && <div className="alert alert-success" role="status">{message}</div>}
        <InlineNotice tone="warning">Recording a transaction does not charge a payer, verify a bank transfer, issue a receipt or trigger a provider callback. Treat values as manual records until payment integration is implemented.</InlineNotice>
        <div className="split-layout">
          <Panel title="Recorded transactions" description="The API returns up to 500 records. Amounts are grouped by their stated currency.">
            {transactionsResource.loading ? <LoadingState label="Loading transactions" /> : transactionsResource.error ? <ErrorState message={transactionsResource.error} onRetry={transactionsResource.reload} /> : transactions.length === 0 ? <EmptyState title="No transactions recorded" description="Manual records accepted by the financial API will appear here." /> : (
              <>
                <div className="summary-chips">{Array.from(groupedTotals.entries()).map(([label, amount]) => <span className="summary-chip" key={label}>{label}: {amount.toLocaleString("en-KE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>)}</div>
                <div className="table-wrap"><table className="data-table">
                  <thead><tr><th>Reference</th><th>Amount</th><th>Type / channel</th><th>Status</th><th>Date</th><th /></tr></thead>
                  <tbody>{transactions.map((item) => <tr key={item.id}>
                    <td><span className="table-primary">{item.reference}</span><span className="table-secondary">Case {item.case_id.slice(0, 8)}</span></td>
                    <td>{formatCurrency(item.amount, item.currency)}</td>
                    <td>{item.type} · {item.channel}</td><td><StatusBadge status={item.status} /></td><td>{formatDate(item.transaction_at)}</td>
                    <td><button className="text-button" type="button" disabled={busy || item.status === "reconciled"} onClick={() => setReconcileId(item.id)}>Reconcile</button></td>
                  </tr>)}</tbody>
                </table></div>
              </>
            )}
          </Panel>
          <div className="content-stack">
            <Panel title="Record manual transaction">
              {casesResource.error && <ErrorState message={casesResource.error} onRetry={casesResource.reload} />}
              <form onSubmit={submitTransaction}>
                <div className="field"><label htmlFor="finance-case">Case</label><select id="finance-case" required value={selectedCase} onChange={(event) => { setSelectedCase(event.target.value); setSelectedObligation(""); }}><option value="">Select a case</option>{caseRows.map((item) => <option value={item.id} key={item.id}>{item.reference} · {item.category}</option>)}</select></div>
                <div className="field"><label htmlFor="finance-obligation">Obligation (optional)</label><select id="finance-obligation" value={selectedObligation} onChange={(event) => setSelectedObligation(event.target.value)} disabled={!selectedCase || obligationsResource.loading}><option value="">Not linked to an obligation</option>{obligations.map((item) => <option value={item.id} key={item.id}>{formatCurrency(item.remaining, item.currency)} remaining</option>)}</select></div>
                {obligationsResource.error && <ErrorState message={obligationsResource.error} onRetry={obligationsResource.reload} />}
                <div className="form-grid">
                  <div className="field"><label htmlFor="transaction-reference">Transaction reference</label><input id="transaction-reference" maxLength={120} required value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} /></div>
                  <div className="field"><label htmlFor="transaction-amount">Amount</label><input id="transaction-amount" type="number" step="0.01" min="0.01" required value={transactionAmount} onChange={(event) => setTransactionAmount(event.target.value)} /></div>
                  <div className="field"><label htmlFor="transaction-currency">Currency</label><input id="transaction-currency" maxLength={3} minLength={3} pattern="[A-Z]{3}" required value={currency} onChange={(event) => setCurrency(event.target.value.toUpperCase())} /></div>
                  <div className="field"><label htmlFor="transaction-type">Transaction type</label><select id="transaction-type" value={transactionType} onChange={(event) => setTransactionType(event.target.value)}><option value="payment">Payment record</option><option value="refund">Refund record</option><option value="adjustment">Adjustment record</option><option value="other">Other record</option></select></div>
                  <div className="field field-span"><label htmlFor="transaction-date">Transaction date and time</label><input id="transaction-date" type="datetime-local" required value={transactionAt} onChange={(event) => setTransactionAt(event.target.value)} /></div>
                </div>
                <div className="field"><label htmlFor="transaction-notes">Notes</label><textarea id="transaction-notes" maxLength={5000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
                <button className="button button-primary" type="submit" disabled={busy || casesResource.loading || !selectedCase}>{busy ? "Saving…" : "Record transaction"}</button>
              </form>
            </Panel>
          </div>
        </div>
        <Panel title="Financial obligations" description="Obligations and paid/remaining amounts returned for the selected case.">
          <div className="field case-selector"><label htmlFor="obligation-case">Case</label><select id="obligation-case" value={selectedCase} onChange={(event) => { setSelectedCase(event.target.value); setSelectedObligation(""); }}><option value="">Select a case</option>{caseRows.map((item) => <option value={item.id} key={item.id}>{item.reference}</option>)}</select></div>
          {obligationsResource.loading ? <LoadingState label="Loading obligations" /> : obligationsResource.error ? <ErrorState message={obligationsResource.error} onRetry={obligationsResource.reload} /> : obligations.length === 0 ? <EmptyState title="No obligations for this case" description="Accepted ADR agreements may create obligations. No obligation records are returned for the selected case." /> : (
            <div className="table-wrap"><table className="data-table">
              <thead><tr><th>Obligation</th><th>Agreed</th><th>Recorded paid</th><th>Remaining</th><th>Status</th></tr></thead>
              <tbody>{obligations.map((item) => <tr key={item.id}><td><button className="link-inline plain-link" type="button" onClick={() => setSelectedObligation(item.id)}>{item.id.slice(0, 12)}</button></td><td>{formatCurrency(item.amount, item.currency)}</td><td>{formatCurrency(item.paid, item.currency)}</td><td>{formatCurrency(item.remaining, item.currency)}</td><td><StatusBadge status={item.status} /></td></tr>)}</tbody>
            </table></div>
          )}
        </Panel>
        {selectedObligation && (
          <Panel title="Add an instalment" description="The API supports creating instalments but does not expose a list endpoint for their schedules.">
            <form className="inline-form" onSubmit={createInstalment}>
              <div className="field"><label htmlFor="instalment-amount">Amount</label><input id="instalment-amount" type="number" min="0.01" step="0.01" required value={instalmentAmount} onChange={(event) => setInstalmentAmount(event.target.value)} /></div>
              <div className="field"><label htmlFor="instalment-due">Due date</label><input id="instalment-due" type="datetime-local" required value={instalmentDue} onChange={(event) => setInstalmentDue(event.target.value)} /></div>
              <button className="button button-secondary" type="submit" disabled={busy}><CircleDollarSign size={15} /> Create instalment</button>
            </form>
          </Panel>
        )}
        {reconcileId && (
          <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setReconcileId(""); }}>
            <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="reconcile-title">
              <div className="modal-heading"><div><p className="eyebrow">Transaction control</p><h2 id="reconcile-title">Reconcile transaction</h2></div><button className="icon-button" type="button" aria-label="Close dialog" onClick={() => setReconcileId("")}>×</button></div>
              <InlineNotice tone="warning">Confirm reconciliation against your actual financial source before changing this record.</InlineNotice>
              <form onSubmit={reconcile}>
                <div className="field"><label htmlFor="reconcile-status">Recorded status</label><select id="reconcile-status" value={reconcileStatus} onChange={(event) => setReconcileStatus(event.target.value)}><option value="reconciled">Reconciled</option><option value="disputed">Disputed</option></select></div>
                <div className="field"><label htmlFor="external-reference">External reference</label><input id="external-reference" maxLength={120} value={externalReference} onChange={(event) => setExternalReference(event.target.value)} /></div>
                <div className="field"><label htmlFor="reconcile-note">Reconciliation note</label><textarea id="reconcile-note" maxLength={5000} rows={3} value={reconcileNote} onChange={(event) => setReconcileNote(event.target.value)} /></div>
                <div className="form-actions"><button className="button button-secondary" type="button" onClick={() => setReconcileId("")}>Cancel</button><button className="button button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save reconciliation"}</button></div>
              </form>
            </section>
          </div>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Sparkles } from "lucide-react";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";

function NewComplaintForm() {
  const { authorizedRequest } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [aiAssessment, setAiAssessment] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [form, setForm] = useState({
    title: "", category: "", description: "", advocate_name: "", advocate_law_firm: "",
    advocate_reference: "", advocate_contact: "", complainant_phone: "", complainant_address: "",
    preferred_communication: "email", incident_date: "", amount_involved: "", matter_reference: "",
    other_parties: "", declaration_accepted: false, privacy_accepted: false,
  });
  const set = (key: string, value: string | boolean) => {
    setAiAssessment(null);
    setForm((current) => ({ ...current, [key]: value }));
  };

  async function reviewDraft() {
    setAiLoading(true);
    setError("");
    try {
      const result = await authorizedRequest("/api/v1/complaints/assess-draft", {
        method: "POST",
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          description: form.description,
          advocate_name: form.advocate_name,
          incident_date: form.incident_date ? new Date(form.incident_date).toISOString() : null,
          amount_involved: form.amount_involved,
          matter_reference: form.matter_reference,
          other_parties: form.other_parties,
        }),
      });
      setAiAssessment(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to review complaint draft");
    } finally {
      setAiLoading(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const payload = { ...form, incident_date: form.incident_date ? new Date(form.incident_date).toISOString() : null };
      const created = await authorizedRequest("/api/v1/complaints", { method: "POST", body: JSON.stringify(payload) });
      router.replace(`/complainant/complaints/${created.id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to submit complaint");
    }
  }

  return (
    <main style={{ minHeight: "100vh", padding: "32px 24px" }}>
      <form onSubmit={submit} style={{ maxWidth: 760, margin: "0 auto", background: "white", border: "1px solid var(--line)", borderRadius: 10, padding: 32 }}>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>Step {step} of 5</p>
        <h1 style={{ fontSize: 24, marginTop: 0 }}>Submit a complaint</h1>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {step === 1 && <section>
          <h2>Complainant information</h2>
          <div className="field"><label htmlFor="phone">Phone number</label><input id="phone" value={form.complainant_phone} onChange={(event) => set("complainant_phone", event.target.value)} /></div>
          <div className="field"><label htmlFor="address">Postal or physical address</label><input id="address" value={form.complainant_address} onChange={(event) => set("complainant_address", event.target.value)} /></div>
          <div className="field"><label htmlFor="communication">Preferred communication</label><select id="communication" value={form.preferred_communication} onChange={(event) => set("preferred_communication", event.target.value)}><option value="email">Email</option><option value="phone">Phone</option><option value="post">Post</option></select></div>
        </section>}
        {step === 2 && <section>
          <h2>Advocate information</h2>
          <div className="field"><label htmlFor="advocate">Advocate full name</label><input id="advocate" value={form.advocate_name} onChange={(event) => set("advocate_name", event.target.value)} /></div>
          <div className="field"><label htmlFor="firm">Law firm</label><input id="firm" value={form.advocate_law_firm} onChange={(event) => set("advocate_law_firm", event.target.value)} /></div>
          <div className="field"><label htmlFor="reference">Professional identification or reference</label><input id="reference" value={form.advocate_reference} onChange={(event) => set("advocate_reference", event.target.value)} /></div>
          <div className="field"><label htmlFor="contact">Known contact information</label><input id="contact" value={form.advocate_contact} onChange={(event) => set("advocate_contact", event.target.value)} /></div>
        </section>}
        {step === 3 && <section>
          <h2>Complaint details</h2>
          <div className="field"><label htmlFor="title">Subject</label><input id="title" value={form.title} onChange={(event) => set("title", event.target.value)} required /></div>
          <div className="field"><label htmlFor="category">Category</label><input id="category" value={form.category} onChange={(event) => set("category", event.target.value)} required /></div>
          <div className="field"><label htmlFor="description">Detailed description</label><textarea id="description" rows={7} value={form.description} onChange={(event) => set("description", event.target.value)} required /></div>
          <div className="field"><label htmlFor="incident">Date of incident or relevant events</label><input id="incident" type="date" value={form.incident_date} onChange={(event) => set("incident_date", event.target.value)} /></div>
          <div className="field"><label htmlFor="amount">Amount involved, if applicable</label><input id="amount" value={form.amount_involved} onChange={(event) => set("amount_involved", event.target.value)} /></div>
          <div className="field"><label htmlFor="matter">Case or transaction reference</label><input id="matter" value={form.matter_reference} onChange={(event) => set("matter_reference", event.target.value)} /></div>
          <div className="field"><label htmlFor="other">Other parties involved</label><input id="other" value={form.other_parties} onChange={(event) => set("other_parties", event.target.value)} /></div>
          <section className="recommendation" aria-live="polite" style={{ marginTop: 18 }}>
            <strong><Sparkles size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />AI completeness check</strong>
            <p>Review the draft for missing details and unclear statements before submission. AI suggestions are advisory; you remain in control.</p>
            <p><small>The complaint details entered here are sent to the configured AI provider for review. Avoid adding unnecessary sensitive information.</small></p>
            <button type="button" className="secondary-button" disabled={aiLoading} onClick={reviewDraft}>
              <Sparkles size={14} />{aiLoading ? "Reviewing draft..." : "Review with AI"}
            </button>
            {aiAssessment && (
              <div role="status" style={{ marginTop: 12 }}>
                <strong>{aiAssessment.status?.replaceAll("_", " ")}</strong>
                <p>{aiAssessment.explanation}</p>
                {aiAssessment.missing_information?.length > 0 && <p><b>Details to add:</b> {aiAssessment.missing_information.join("; ")}</p>}
                {aiAssessment.unclear_statements?.length > 0 && <p><b>Could be clearer:</b> {aiAssessment.unclear_statements.join("; ")}</p>}
                <small>Provider: {aiAssessment.provider}. This check does not submit your complaint.</small>
              </div>
            )}
          </section>
        </section>}
        {step === 4 && <section><h2>Supporting documents</h2><p>Supporting documents can be uploaded after submission from the complaint detail page.</p></section>}
        {step === 5 && <section>
          <h2>Review and declaration</h2>
          <p><strong>{form.title}</strong><br />{form.description}</p>
          <label style={{ display: "block", marginTop: 16 }}><input type="checkbox" checked={form.declaration_accepted} onChange={(event) => set("declaration_accepted", event.target.checked)} /> I confirm that this information is accurate to the best of my knowledge.</label>
          <label style={{ display: "block", marginTop: 12 }}><input type="checkbox" checked={form.privacy_accepted} onChange={(event) => set("privacy_accepted", event.target.checked)} /> I acknowledge the applicable privacy notice.</label>
        </section>}
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 24 }}>
          {step > 1 ? <button type="button" onClick={() => setStep(step - 1)}>Back</button> : <span />}
          {step < 5 ? <button type="button" className="primary-button" style={{ width: "auto", marginTop: 0 }} onClick={() => setStep(step + 1)}>Continue</button> : <button type="submit" className="primary-button" style={{ width: "auto", marginTop: 0 }}>Submit complaint</button>}
        </div>
      </form>
    </main>
  );
}

export default function Page() {
  return <ProtectedRoute role="complainant"><NewComplaintForm /></ProtectedRoute>;
}

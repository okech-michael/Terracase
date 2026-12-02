"use client";

import { FormEvent, useState } from "react";
import { DashboardShell } from "@/components/auth/dashboard-shell";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { useAuth } from "@/components/auth/auth-provider";
import { ErrorState, InlineNotice, Panel } from "@/components/workspace/ui";
import type { LawlyMode, LawlyResponse } from "@/lib/api";

type ConversationItem = {
  question: string;
  mode: LawlyMode;
  response: LawlyResponse;
};

export default function LawlyPage() {
  const { user, authorizedRequest } = useAuth();
  const [mode, setMode] = useState<LawlyMode>("chat");
  const [question, setQuestion] = useState("");
  const [conversation, setConversation] = useState<ConversationItem[]>([]);
  const [draftEdits, setDraftEdits] = useState<Record<number, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(event: FormEvent) {
    event.preventDefault();
    const prompt = question.trim();
    if (prompt.length < 8) return;

    setBusy(true);
    setError("");
    try {
      const response = await authorizedRequest<LawlyResponse>("/api/v1/ai/lawly", {
        method: "POST",
        body: JSON.stringify({ question: prompt, mode }),
      });
      setConversation((items) => [...items, { question: prompt, mode, response }]);
      setQuestion("");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Lawly could not complete the request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ProtectedRoute role={["admin", "registry_officer", "complainant", "huduma_staff", "investigator", "adr_officer", "advocate"]}>
      <DashboardShell title="Lawly assistant" roleLabel={user?.role ?? "Staff"}>
        <div className="page-intro">
          <p>Role-aware help with constitutional references, complaint intake, and ACC workflow drafts.</p>
        </div>
        <InlineNotice tone="warning">
          Lawly is advisory, may be inaccurate, and cannot decide a complaint or replace legal advice. Prompts are sent to the configured provider (which may be a local model) after common identifiers are redacted where recognizable. Do not enter confidential documents or identifying details; redaction is not guaranteed. Chat history is not saved.
        </InlineNotice>
        <Panel title="Ask Lawly" description={`Responses are tailored to your ${user?.role ?? "user"} role and use a limited set of Constitution of Kenya article summaries.`}>
          <form onSubmit={ask}>
            <div className="field">
              <label htmlFor="lawly-mode">What do you need help with?</label>
              <select
                id="lawly-mode"
                value={mode}
                onChange={(event) => {
                  if (event.target.value === "chat" || event.target.value === "intake_guidance") {
                    setMode(event.target.value);
                  }
                }}
              >
                <option value="chat">Ask a question</option>
                <option value="intake_guidance">Complaint intake guidance</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="lawly-question">{mode === "intake_guidance" ? "Describe the issue without names or contact details" : "Your question"}</label>
              <textarea
                id="lawly-question"
                rows={5}
                minLength={8}
                maxLength={10000}
                required
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder={mode === "intake_guidance" ? "Describe what happened, when it happened, and what information or documents you have." : "Ask about a constitutional article, an ACC process, or how to organise a draft."}
              />
              <small className="field-hint">{question.length}/10000 characters. Avoid personal identifiers and confidential information.</small>
            </div>
            {error && <ErrorState message={error} />}
            <button className="button button-primary" type="submit" disabled={busy || question.trim().length < 8}>
              {busy ? "Lawly is preparing a response…" : "Ask Lawly"}
            </button>
          </form>
        </Panel>

        {conversation.length > 0 && (
          <div className="content-stack" aria-live="polite">
            {conversation.map((item, index) => (
              <Panel key={`${index}-${item.question}`} title="Lawly response" description={item.mode === "intake_guidance" ? "Complaint intake guidance" : "Advisory response"}>
                <div className="detail-summary"><strong>Your question</strong></div>
                <p className="complaint-description">{item.question}</p>
                <div className="detail-summary"><strong>{item.response.assistant}</strong></div>
                <p className="complaint-description">{item.response.answer}</p>
                {item.response.draft && (
                  <div className="field">
                    <label htmlFor={`lawly-draft-${index}`}>Editable draft — review before use</label>
                    <textarea
                      id={`lawly-draft-${index}`}
                      rows={6}
                      maxLength={10000}
                      value={draftEdits[index] ?? item.response.draft}
                      onChange={(event) => setDraftEdits((edits) => ({ ...edits, [index]: event.target.value }))}
                    />
                  </div>
                )}
                {item.response.citations.length > 0 && (
                  <div className="content-stack">
                    <strong>Constitutional references</strong>
                    <ul>
                      {item.response.citations.map((citation) => (
                        <li key={`${citation.article}-${citation.source_url}`}>
                          <a href={citation.source_url} target="_blank" rel="noreferrer">
                            Article {citation.article}: {citation.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <small className="field-hint">Human review required. Lawly does not make decisions or file this response.</small>
              </Panel>
            ))}
          </div>
        )}
      </DashboardShell>
    </ProtectedRoute>
  );
}

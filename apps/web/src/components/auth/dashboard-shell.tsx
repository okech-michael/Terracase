"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  Bell,
  BriefcaseBusiness,
  Files,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { useAuth } from "./auth-provider";

type NavLabel = "Overview" | "Complaints" | "Cases" | "Work queue";

const roleNavigation: Record<
  string,
  Array<{ label: NavLabel; href: string; icon: typeof LayoutDashboard }>
> = {
  admin: [
    { label: "Overview", href: "/admin/dashboard", icon: LayoutDashboard },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
  registry_officer: [
    { label: "Overview", href: "/registry/dashboard", icon: LayoutDashboard },
    { label: "Complaints", href: "/registry/complaints", icon: Files },
    { label: "Cases", href: "/registry/cases", icon: BriefcaseBusiness },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
  complainant: [
    { label: "Overview", href: "/complainant/dashboard", icon: LayoutDashboard },
    { label: "Complaints", href: "/complainant/complaints", icon: Files },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
  investigator: [
    { label: "Cases", href: "/investigator/dashboard", icon: BriefcaseBusiness },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
  huduma_staff: [
    { label: "Complaints", href: "/huduma/dashboard", icon: Files },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
  adr_officer: [
    { label: "Cases", href: "/adr/dashboard", icon: BriefcaseBusiness },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
  advocate: [
    { label: "Complaints", href: "/advocate/dashboard", icon: Files },
    { label: "Work queue", href: "/workflows", icon: Files },
  ],
};

const lawlyPrompts: Record<string, string> = {
  admin: "Help me check whether this proposed account or access action follows fair, transparent and accountable administration.",
  registry_officer: "Draft the registration information needed to open a complaint file. Identify missing facts and paraphrase the relevant constitutional principles with article references.",
  complainant: "Explain the constitutional principles relevant to fair handling of a complaint and what information I should keep.",
  investigator: "Help me prepare a fair, neutral investigation checklist and explain the relevant constitutional principles.",
  huduma_staff: "Help me prepare a clear, accessible complaint intake checklist and identify missing information.",
  adr_officer: "Suggest a fair mediation preparation checklist and explain the constitutional principles relevant to alternative dispute resolution.",
  advocate: "Help me structure a clear response checklist and explain the constitutional principles relevant to fair process.",
};

function LawlyAssistant({
  role,
  authorizedRequest,
}: {
  role: string;
  authorizedRequest: (path: string, options?: RequestInit) => Promise<any>;
}) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<any>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(event: FormEvent) {
    event.preventDefault();
    setError("");
    setAnswer(null);
    setLoading(true);
    try {
      const result = await authorizedRequest("/api/v1/ai/lawly", {
        method: "POST",
        body: JSON.stringify({ question }),
      });
      setAnswer(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Lawly could not answer this request");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="lawly-assistant">
      {open && (
        <section className="lawly-panel" aria-label="Lawly constitutional assistant">
          <header className="lawly-header">
            <div><Sparkles size={16} /><strong>Lawly</strong><small>Constitution-enabled assistant</small></div>
            <button type="button" aria-label="Close Lawly" onClick={() => setOpen(false)}><X size={17} /></button>
          </header>
          <div className="lawly-content">
            <p>Ask for a constitutional paraphrase or a role-specific workflow draft. Lawly provides guidance only; a person reviews and takes every action.</p>
            <button
              type="button"
              className="lawly-suggestion"
              onClick={() => setQuestion(lawlyPrompts[role] ?? lawlyPrompts.complainant)}
            >
              Use a suggested task
            </button>
            <form onSubmit={ask}>
              <label htmlFor="lawly-question">What do you need help with?</label>
              <textarea
                id="lawly-question"
                rows={4}
                maxLength={4000}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask Lawly to explain a constitutional principle or help draft a workflow checklist..."
                required
              />
              <small>Do not include unnecessary personal or confidential case details.</small>
              <button className="solid-button" type="submit" disabled={loading || question.trim().length < 8}>
                <Sparkles size={14} />{loading ? "Lawly is working..." : "Ask Lawly"}
              </button>
            </form>
            {error && <p className="auth-error" role="alert">{error}</p>}
            {answer && (
              <div className="lawly-answer" aria-live="polite">
                <strong>Lawly's guidance</strong>
                <p>{answer.answer}</p>
                {answer.draft && <div><strong>Draft for your review</strong><p>{answer.draft}</p></div>}
                {answer.citations?.length > 0 && (
                  <div className="lawly-citations">
                    <strong>Constitution references</strong>
                    {answer.citations.map((citation: { article: string; title: string; source_url: string }) => (
                      <a key={citation.article} href={citation.source_url} target="_blank" rel="noreferrer">
                        Article {citation.article}: {citation.title}
                      </a>
                    ))}
                  </div>
                )}
                <small>Paraphrase for assistance, not legal advice or a decision.</small>
              </div>
            )}
          </div>
        </section>
      )}
      <button type="button" className="lawly-launcher" onClick={() => setOpen((current) => !current)}>
        <MessageSquareText size={17} />Ask Lawly
      </button>
    </div>
  );
}

export function DashboardShell({
  title,
  roleLabel,
  children,
  active = "Overview",
}: {
  title: string;
  roleLabel: string;
  children: React.ReactNode;
  active?: NavLabel;
}) {
  const { user, logout, authorizedRequest } = useAuth();
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);

  async function signOut() {
    await logout();
    router.replace("/login");
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const query = search.trim();
    if (query) router.push(`/workflows?q=${encodeURIComponent(query)}`);
  }

  const nav = roleNavigation[user?.role ?? ""] ?? [];

  return (
    <main className="workspace">
      <aside className="workspace-sidebar">
        <div className="workspace-brand">
          <span className="brand-mark"><ShieldCheck size={20} /></span>
          <div>
            <strong>TerraCase</strong>
            <small>ACC Case System</small>
          </div>
        </div>

        <nav className="workspace-nav" aria-label="Main navigation">
          {nav.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                className={active === item.label ? "nav-item active" : "nav-item"}
                key={item.label}
                onClick={() => router.push(item.href)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="nav-item" onClick={signOut}><LogOut size={18} /><span>Sign out</span></button>
        </div>
      </aside>

      <section className="workspace-content">
        <header className="workspace-header">
          <div>
            <p className="workspace-eyebrow">{roleLabel}</p>
            <h1>{title}</h1>
          </div>
          <div className="header-actions">
            <form className="workspace-search" onSubmit={submitSearch}>
              <Search size={17} />
              <input aria-label="Search work items" placeholder="Search work items" value={search} onChange={(event) => setSearch(event.target.value)} />
              <kbd>⌘ K</kbd>
            </form>
            <button type="button" className="icon-button" aria-label="Open work queue" onClick={() => router.push("/workflows")}><Bell size={18} /></button>
            <button type="button" className="profile-button" aria-label="Open profile" aria-expanded={profileOpen} onClick={() => setProfileOpen((open) => !open)}>
              <span className="avatar"><UserRound size={17} /></span>
              <span className="profile-copy"><strong>{user?.name ?? "TerraCase User"}</strong><small>{roleLabel}</small></span>
            </button>
            {profileOpen && (
              <div className="profile-popover" role="status">
                <strong>{user?.name ?? "TerraCase User"}</strong>
                <span>{user?.email ?? "No email available"}</span>
                <span>{roleLabel}</span>
                <button type="button" onClick={signOut}>Sign out</button>
              </div>
            )}
          </div>
        </header>
        <div className="workspace-body">{children}</div>
      </section>
      <LawlyAssistant role={user?.role ?? ""} authorizedRequest={authorizedRequest} />
    </main>
  );
}

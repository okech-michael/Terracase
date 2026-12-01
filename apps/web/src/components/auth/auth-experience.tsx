"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  FlaskConical,
  Landmark,
  ShieldCheck,
} from "lucide-react";
import { PasswordInput } from "@/components/auth/auth-card";
import { useAuth, type DemoRole } from "@/components/auth/auth-provider";
import type { UserRole } from "@/lib/api";
import { ErrorState, InlineNotice } from "@/components/workspace/ui";

type AuthMode = "signin" | "signup";

const dashboardForRole: Record<UserRole, string> = {
  complainant: "/complainant/dashboard",
  huduma_staff: "/huduma/dashboard",
  registry_officer: "/registry/dashboard",
  investigator: "/investigator/dashboard",
  adr_officer: "/adr/dashboard",
  admin: "/admin/dashboard",
  advocate: "/advocate/dashboard",
};

const demoRoles: Array<{ role: DemoRole; label: string }> = [
  { role: "registry_officer", label: "Registry officer" },
  { role: "investigator", label: "Investigator" },
  { role: "complainant", label: "Complainant" },
  { role: "huduma_staff", label: "Huduma staff" },
  { role: "adr_officer", label: "ADR officer" },
  { role: "advocate", label: "Advocate" },
];

export function AuthExperience({ initialMode }: { initialMode: AuthMode }) {
  const { login, demoLogin, register } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [signinEmail, setSigninEmail] = useState("");
  const [signinPassword, setSigninPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [demoError, setDemoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  const demoEnabled =
    process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_DEMO_AUTH_ENABLED === "true";

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setDemoError("");
  }

  async function submitSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const currentUser = await login(signinEmail.trim(), signinPassword);
      router.replace(dashboardForRole[currentUser.role]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The sign-in request could not be completed.");
    } finally {
      setBusy(false);
    }
  }

  async function submitSignUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (signupPassword !== confirmPassword) {
      setError("The passwords do not match.");
      return;
    }
    if (
      signupPassword.length < 12 ||
      !/[a-z]/.test(signupPassword) ||
      !/[A-Z]/.test(signupPassword) ||
      !/\d/.test(signupPassword)
    ) {
      setError("Use at least 12 characters with uppercase, lowercase and a number.");
      return;
    }
    setBusy(true);
    try {
      await register(signupName.trim(), signupEmail.trim(), signupPassword);
      router.replace("/complainant/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The account could not be created.");
    } finally {
      setBusy(false);
    }
  }

  async function signInAsDemo(role: DemoRole) {
    setDemoError("");
    setDemoBusy(true);
    try {
      const currentUser = await demoLogin(role);
      router.replace(dashboardForRole[currentUser.role]);
    } catch (caught) {
      setDemoError(caught instanceof Error ? caught.message : "The demo sign-in request could not be completed.");
    } finally {
      setDemoBusy(false);
    }
  }

  return (
    <main className="auth-experience-page">
      <header className="auth-experience-header">
        <Link className="brand-lockup landing-brand" href="/" aria-label="TerraCase home">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>
            <strong>TerraCase</strong>
            <small>Advocates Complaints Commission</small>
          </span>
        </Link>
        <Link className="auth-home-link" href="/">
          <ArrowLeft size={15} /> Back to home
        </Link>
      </header>

      <section className="auth-experience" aria-label="TerraCase account access">
        <aside className="auth-story">
          <div className="auth-story-orbit auth-story-orbit-one" />
          <div className="auth-story-orbit auth-story-orbit-two" />
          <div className="auth-story-content">
            <span className="auth-story-mark"><Landmark size={21} /></span>
            <p className="auth-story-eyebrow">A considered process</p>
            <h1>Every concern deserves to be heard.</h1>
            <p className="auth-story-copy">
              Access a clear, secure place to submit and follow a complaint about an advocate.
            </p>
          </div>
          <div className="auth-story-footer">
            <ShieldCheck size={16} />
            <span>Advocates Complaints Commission · Kenya</span>
          </div>
        </aside>

        <div className="auth-form-area">
          <div className="auth-mode-switch" role="group" aria-label="Choose account action">
            <button
              id="signin-tab"
              type="button"
              aria-pressed={mode === "signin"}
              aria-controls="signin-panel"
              className={mode === "signin" ? "is-active" : ""}
              onClick={() => switchMode("signin")}
            >
              Sign in
            </button>
            <button
              id="signup-tab"
              type="button"
              aria-pressed={mode === "signup"}
              aria-controls="signup-panel"
              className={mode === "signup" ? "is-active" : ""}
              onClick={() => switchMode("signup")}
            >
              Create account
            </button>
            <span className={`auth-mode-indicator ${mode === "signup" ? "is-right" : ""}`} />
          </div>

          <div className="auth-slide-window">
            <div className={`auth-slide-track ${mode === "signup" ? "is-signup" : ""}`}>
              <section
                className="auth-slide-panel"
                id="signin-panel"
                aria-labelledby="signin-tab"
                aria-hidden={mode !== "signin"}
                inert={mode !== "signin"}
              >
                <div className="auth-panel-heading">
                  <p className="auth-panel-kicker">Welcome back</p>
                  <h2>Sign in to TerraCase</h2>
                  <p>Use your authorised account to continue.</p>
                </div>
                {mode === "signin" && error && <ErrorState message={error} />}
                <form onSubmit={submitSignIn}>
                  <div className="field">
                    <label htmlFor="signin-email">Email address</label>
                    <input
                      id="signin-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      value={signinEmail}
                      onChange={(event) => setSigninEmail(event.target.value)}
                    />
                  </div>
                  <PasswordInput
                    label="Password"
                    name="signin-password"
                    value={signinPassword}
                    onChange={setSigninPassword}
                  />
                  <div className="auth-forgot-row">
                    <Link href="/forgot-password">Forgot password?</Link>
                  </div>
                  <button className="button button-primary auth-submit" type="submit" disabled={busy}>
                    {busy ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
                  </button>
                </form>

                {demoEnabled && (
                  <details className="demo-signin auth-demo" open>
                    <summary>
                      <span className="demo-signin-heading">
                        <span><FlaskConical size={16} /></span>
                        <span><strong>Demo accounts</strong><small>One-click sample workspaces</small></span>
                      </span>
                    </summary>
                    <p>Choose a sample role to sign in. Demo sessions cannot access administrator accounts.</p>
                    {mode === "signin" && demoError && <ErrorState message={demoError} />}
                    <div className="demo-role-grid">
                      {demoRoles.map(({ role, label }) => (
                        <button
                          key={role}
                          type="button"
                          disabled={demoBusy}
                          onClick={() => signInAsDemo(role)}
                        >
                          <ShieldCheck size={14} />{label}
                        </button>
                      ))}
                    </div>
                  </details>
                )}
              </section>

              <section
                className="auth-slide-panel"
                id="signup-panel"
                aria-labelledby="signup-tab"
                aria-hidden={mode !== "signup"}
                inert={mode !== "signup"}
              >
                <div className="auth-panel-heading">
                  <p className="auth-panel-kicker">A clear first step</p>
                  <h2>Create your account</h2>
                  <p>Set up a complainant account to submit and follow a complaint.</p>
                </div>
                {mode === "signup" && error && <ErrorState message={error} />}
                <InlineNotice tone="info">
                  Public registration is for complainants. Staff and advocate accounts are managed by authorised administrators.
                </InlineNotice>
                <form onSubmit={submitSignUp}>
                  <div className="field">
                    <label htmlFor="signup-name">Full name</label>
                    <input
                      id="signup-name"
                      name="name"
                      autoComplete="name"
                      minLength={2}
                      maxLength={255}
                      required
                      value={signupName}
                      onChange={(event) => setSignupName(event.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="signup-email">Email address</label>
                    <input
                      id="signup-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      value={signupEmail}
                      onChange={(event) => setSignupEmail(event.target.value)}
                    />
                  </div>
                  <PasswordInput
                    label="Password"
                    name="signup-password"
                    value={signupPassword}
                    onChange={setSignupPassword}
                  />
                  <small className="field-hint password-hint">
                    At least 12 characters, including uppercase, lowercase and a number.
                  </small>
                  <PasswordInput
                    label="Confirm password"
                    name="confirm-password"
                    value={confirmPassword}
                    onChange={setConfirmPassword}
                  />
                  <button className="button button-primary auth-submit" type="submit" disabled={busy}>
                    {busy ? "Creating account…" : "Create account"} <ArrowRight size={16} />
                  </button>
                </form>
              </section>
            </div>
          </div>

          <p className="auth-mode-prompt">
            {mode === "signin" ? "New to TerraCase?" : "Already have an account?"}{" "}
            <button type="button" onClick={() => switchMode(mode === "signin" ? "signup" : "signin")}>
              {mode === "signin" ? "Create a complainant account" : "Sign in"}
            </button>
          </p>
          <p className="auth-privacy-note">
            <ShieldCheck size={14} />
            Your account provides access only to information authorised for your role.
          </p>
        </div>
      </section>
      <footer className="auth-experience-footer">
        <span>TerraCase · Advocates Complaints Commission</span>
        <Link href="/">Return to the public information page</Link>
      </footer>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft, FlaskConical, ShieldCheck } from "lucide-react";
import { PasswordInput } from "@/components/auth/auth-card";
import { useAuth, type DemoRole } from "@/components/auth/auth-provider";
import type { UserRole } from "@/lib/api";
import { ErrorState } from "@/components/workspace/ui";

const dashboardForRole: Record<UserRole, string> = {
  complainant: "/complainant/dashboard",
  huduma_staff: "/huduma/dashboard",
  registry_officer: "/registry/dashboard",
  investigator: "/investigator/dashboard",
  adr_officer: "/adr/dashboard",
  admin: "/admin/dashboard",
  advocate: "/advocate/dashboard",
};

export default function LoginPage() {
  const { login, demoLogin } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [demoBusy, setDemoBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const currentUser = await login(email.trim(), password);
      router.replace(dashboardForRole[currentUser.role]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The sign-in request could not be completed.");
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

  const demoEnabled =
    process.env.NODE_ENV === "development" ||
    process.env.NEXT_PUBLIC_DEMO_AUTH_ENABLED === "true";
  const demoRoles: Array<{ role: DemoRole; label: string }> = [
    { role: "registry_officer", label: "Registry officer" },
    { role: "investigator", label: "Investigator" },
    { role: "complainant", label: "Complainant" },
    { role: "huduma_staff", label: "Huduma staff" },
    { role: "adr_officer", label: "ADR officer" },
    { role: "advocate", label: "Advocate" },
  ];

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <Link className="auth-back" href="/"><ArrowLeft size={15} /> TerraCase home</Link>
        <div className="auth-brand"><span className="brand-mark" aria-hidden="true">T</span><span>TerraCase<small>Advocates Complaints Commission</small></span></div>
        <h1>Sign in</h1>
        <p>Use your authorised TerraCase account.</p>
        {error && <ErrorState message={error} />}
        <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
        <PasswordInput label="Password" name="password" value={password} onChange={setPassword} />
        <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <div className="auth-links"><Link href="/forgot-password">Forgot password?</Link><Link href="/register">Create complainant account</Link></div>
        {demoEnabled && (
          <section className="demo-signin">
            <div className="demo-signin-heading">
              <span><FlaskConical size={16} /></span>
              <div><strong>Demo access</strong><small>For local demonstrations only</small></div>
            </div>
            <p>Choose a test workspace. Demo sessions cannot access administrator accounts.</p>
            {demoError && <ErrorState message={demoError} />}
            <div className="demo-role-grid">
              {demoRoles.map(({ role, label }) => (
                <button key={role} type="button" disabled={demoBusy} onClick={() => signInAsDemo(role)}>
                  <ShieldCheck size={14} />{label}
                </button>
              ))}
            </div>
          </section>
        )}
      </form>
    </main>
  );
}

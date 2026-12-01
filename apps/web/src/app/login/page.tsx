"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { DemoRole, useAuth } from "@/components/auth/auth-provider";
import { PasswordInput } from "@/components/auth/auth-card";
import { FlaskConical, ShieldCheck } from "lucide-react";

const dashboardForRole: Record<string, string> = {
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
  const [demoError, setDemoError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const user = await login(email, password);
      router.replace(dashboardForRole[user.role] ?? "/unauthorized");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to log in");
    }
  }

  async function signInAsDemo(role: DemoRole) {
    setDemoError("");
    try {
      const user = await demoLogin(role);
      router.replace(dashboardForRole[user.role] ?? "/unauthorized");
    } catch (caught) {
      setDemoError(caught instanceof Error ? caught.message : "Unable to start demo session");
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
        <h1>Sign in to TerraCase</h1>
        <p>Use your authorised TerraCase account.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        <PasswordInput label="Password" name="password" value={password} onChange={setPassword} />
        <button className="primary-button" type="submit">Sign in</button>
        <div className="auth-links"><Link href="/forgot-password">Forgot password?</Link><Link href="/register">Create account</Link></div>
        {demoEnabled && (
          <section className="demo-signin">
            <div className="demo-signin-heading"><span><FlaskConical size={16} /></span><div><strong>Demo access</strong><small>For local demonstrations only</small></div></div>
            <p>Choose a test workspace. Demo sessions cannot access administrator accounts.</p>
            {demoError && <p className="auth-error" role="alert">{demoError}</p>}
            <div className="demo-role-grid">
              {demoRoles.map(({ role, label }) => (
                <button key={role} type="button" onClick={() => signInAsDemo(role)}><ShieldCheck size={14} />{label}</button>
              ))}
            </div>
          </section>
        )}
      </form>
    </main>
  );
}

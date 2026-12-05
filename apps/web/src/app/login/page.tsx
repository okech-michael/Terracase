"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { PasswordInput } from "@/components/auth/auth-card";
import { useAuth } from "@/components/auth/auth-provider";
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
  finance_officer: "/finance",
};

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
      </form>
    </main>
  );
}

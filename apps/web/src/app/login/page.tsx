"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordInput } from "@/components/auth/auth-card";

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
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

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
      </form>
    </main>
  );
}

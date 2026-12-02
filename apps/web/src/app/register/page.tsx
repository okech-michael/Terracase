"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { PasswordInput } from "@/components/auth/auth-card";
import { useAuth } from "@/components/auth/auth-provider";
import { ErrorState, InlineNotice } from "@/components/workspace/ui";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    if (password.length < 12 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
      setError("Use at least 12 characters with uppercase, lowercase and a number.");
      return;
    }
    setBusy(true);
    try {
      await register(name.trim(), email.trim(), password);
      router.replace("/complainant/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The account could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <Link className="auth-back" href="/"><ArrowLeft size={15} /> TerraCase home</Link>
        <div className="auth-brand"><span className="brand-mark" aria-hidden="true">T</span><span>TerraCase<small>Advocates Complaints Commission</small></span></div>
        <h1>Create an account</h1>
        <p>Public registration creates a complainant account only.</p>
        <InlineNotice tone="info">Staff and advocate accounts are managed by authorised administrators. Do not register here for a staff role.</InlineNotice>
        {error && <ErrorState message={error} />}
        <div className="field"><label htmlFor="name">Full name</label><input id="name" name="name" autoComplete="name" minLength={2} maxLength={255} required value={name} onChange={(event) => setName(event.target.value)} /></div>
        <div className="field"><label htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></div>
        <PasswordInput label="Password" name="password" value={password} onChange={setPassword} />
        <small className="field-hint password-hint">At least 12 characters, including uppercase, lowercase and a number.</small>
        <PasswordInput label="Confirm password" name="confirm" value={confirm} onChange={setConfirm} />
        <button className="button button-primary auth-submit" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create account"}</button>
        <div className="auth-links"><span>Already registered?</span><Link href="/login">Sign in</Link></div>
      </form>
    </main>
  );
}

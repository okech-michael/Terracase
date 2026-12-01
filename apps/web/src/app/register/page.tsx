"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { PasswordInput } from "@/components/auth/auth-card";

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (password !== confirm) return setError("Passwords do not match");
    if (!accepted) return setError("You must acknowledge the terms and privacy notice");
    setError("");
    try {
      await register(name, email, password);
      router.replace("/complainant/dashboard");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to register");
    }
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <h1>Create a complainant account</h1>
        <p>Public registration creates a complainant account only.</p>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <div className="field"><label htmlFor="name">Full name</label><input id="name" value={name} onChange={(event) => setName(event.target.value)} required /></div>
        <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
        <PasswordInput label="Password" name="password" value={password} onChange={setPassword} />
        <PasswordInput label="Confirm password" name="confirm" value={confirm} onChange={setConfirm} />
        <div className="field" style={{ gridTemplateColumns: "18px 1fr", alignItems: "start" }}>
          <input id="terms" type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} style={{ width: 18, marginTop: 2 }} />
          <label htmlFor="terms">I acknowledge the terms and privacy notice.</label>
        </div>
        <button className="primary-button" type="submit">Create account</button>
        <div className="auth-links"><span>Already registered?</span><Link href="/login">Sign in</Link></div>
      </form>
    </main>
  );
}

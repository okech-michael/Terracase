"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitted, setSubmitted] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/api/v1/auth/password/forgot`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    setSubmitted(true);
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <h1>Reset your password</h1>
        {submitted ? (
          <p>If the account exists, reset instructions will be sent.</p>
        ) : (
          <>
            <p>Enter your account email address.</p>
            <div className="field"><label htmlFor="email">Email address</label><input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
            <button className="primary-button" type="submit">Continue</button>
          </>
        )}
        <div className="auth-links"><Link href="/login">Back to sign in</Link></div>
      </form>
    </main>
  );
}

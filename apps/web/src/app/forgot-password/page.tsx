"use client";

import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";

export default function ForgotPasswordPage() {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <Link className="auth-back" href="/login"><ArrowLeft size={15} /> Back to sign in</Link>
        <div className="auth-brand"><span className="brand-mark" aria-hidden="true"><LockKeyhole size={19} /></span><span>TerraCase<small>Account access</small></span></div>
        <h1>Password recovery</h1>
        <p>Requesting a reset is not available yet.</p>
        <div className="notice notice-warning">
          <LockKeyhole size={18} aria-hidden="true" />
          <div><strong>Reset email delivery is not operational.</strong><br />The backend stores a reset-token hash but does not send or return the token. No reset request was submitted, and no instructions will be sent.</div>
        </div>
        <p className="muted-copy">Contact your TerraCase administrator or the institution’s support channel to recover account access.</p>
        <Link className="button button-primary auth-submit" href="/login">Return to sign in</Link>
      </section>
    </main>
  );
}

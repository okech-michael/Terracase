"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { PasswordInput } from "@/components/auth/auth-card";
import { ErrorState, InlineNotice } from "@/components/workspace/ui";
import { apiRequest } from "@/lib/api";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [token, setToken] = useState(() => searchParams.get("token") ?? "");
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
      await apiRequest<void>("/api/v1/auth/password/reset", {
        method: "POST",
        body: JSON.stringify({ token, new_password: password }),
      });
      router.replace("/login?passwordReset=1");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The password could not be updated.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <Link className="auth-back" href="/login"><ArrowLeft size={15} /> Back to sign in</Link>
        <div className="auth-brand"><span className="brand-mark" aria-hidden="true"><LockKeyhole size={19} /></span><span>TerraCase<small>Account access</small></span></div>
        <h1>Choose a new password</h1>
        <p>This endpoint only works if you already have a valid reset token.</p>
        <InlineNotice tone="warning">TerraCase does not currently deliver reset tokens by email. This form does not create or retrieve a token.</InlineNotice>
        {error && <ErrorState message={error} />}
        <div className="field"><label htmlFor="reset-token">Reset token</label><input id="reset-token" autoComplete="one-time-code" required value={token} onChange={(event) => setToken(event.target.value)} /></div>
        <PasswordInput label="New password" name="new-password" value={password} onChange={setPassword} />
        <small className="field-hint password-hint">At least 12 characters, including uppercase, lowercase and a number.</small>
        <PasswordInput label="Confirm new password" name="confirm-password" value={confirm} onChange={setConfirm} />
        <button className="button button-primary auth-submit" type="submit" disabled={busy || !token}>{busy ? "Updating…" : "Update password"}</button>
        <div className="auth-links"><span>Already have access?</span><Link href="/login">Sign in</Link></div>
      </form>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="auth-shell"><p role="status">Loading password reset form…</p></main>}>
      <ResetPasswordForm />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { PasswordInput } from "@/components/auth/auth-card";

export default function ResetPasswordPage() {
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const tokenFromUrl = new URLSearchParams(window.location.search).get("token");
    if (tokenFromUrl) setToken(tokenFromUrl);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    if (password !== confirm) {
      setError("Passwords do not match");
      return;
    }
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"}/api/v1/auth/password/reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, new_password: password }),
      });
      if (!response.ok) {
        const body = await response.json();
        throw new Error(body.detail ?? "Unable to reset password");
      }
      setMessage("Your password has been updated.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to reset password");
    }
  }

  return (
    <main className="auth-shell">
      <form className="auth-card" onSubmit={submit}>
        <h1>Choose a new password</h1>
        {error && <p className="auth-error" role="alert">{error}</p>}
        {message ? <p>{message}</p> : (
          <>
            <div className="field"><label htmlFor="token">Reset token</label><input id="token" value={token} onChange={(event) => setToken(event.target.value)} required /></div>
            <PasswordInput label="New password" name="password" value={password} onChange={setPassword} />
            <PasswordInput label="Confirm password" name="confirm" value={confirm} onChange={setConfirm} />
            <button className="primary-button" type="submit">Update password</button>
          </>
        )}
        <div className="auth-links"><Link href="/login">Back to sign in</Link></div>
      </form>
    </main>
  );
}

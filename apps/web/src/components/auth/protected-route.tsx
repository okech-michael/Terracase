"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import type { UserRole } from "@/lib/api";
import { isRoleAllowed } from "@/lib/role-access.mjs";
import { useAuth } from "./auth-provider";

export function ProtectedRoute({
  role,
  children,
}: {
  role: UserRole | UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading, sessionIssue } = useAuth();
  const router = useRouter();
  const authorised = isRoleAllowed(user?.role, role);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (!authorised) router.replace("/unauthorized");
  }, [authorised, loading, router, user]);

  if (loading) {
    return (
      <main className="auth-shell">
        <p className="loading-message"><span className="spinner" /> Checking your secure session…</p>
      </main>
    );
  }
  if (sessionIssue && !user) {
    return (
      <main className="auth-shell">
        <section className="auth-card">
          <h1>Session check unavailable</h1>
          <p role="alert">{sessionIssue}</p>
          <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
            Try again
          </button>
        </section>
      </main>
    );
  }
  if (!user || !authorised) return null;
  return <>{children}</>;
}

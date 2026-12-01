"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "./auth-provider";

export function ProtectedRoute({
  role,
  children,
}: {
  role: string;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (user.role !== role) router.replace("/unauthorized");
  }, [loading, role, router, user]);

  if (loading) return <main className="auth-shell"><p>Checking session...</p></main>;
  if (!user || user.role !== role) return null;
  return <>{children}</>;
}

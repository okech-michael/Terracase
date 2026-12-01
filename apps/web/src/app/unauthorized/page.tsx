import Link from "next/link";

export default function UnauthorizedPage() {
  return (
    <main className="auth-shell">
      <section className="auth-card">
        <h1>Access restricted</h1>
        <p>You do not have permission to view this area.</p>
        <div className="auth-links"><Link href="/login">Sign in with an authorised account</Link></div>
      </section>
    </main>
  );
}

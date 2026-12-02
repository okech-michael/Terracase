import Link from "next/link";
import { ArrowRight, FileCheck2, Landmark, ShieldCheck } from "lucide-react";

export default function HomePage() {
  return (
    <main className="home-page">
      <header className="public-header">
        <Link className="brand-lockup" href="/" aria-label="TerraCase home">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span><strong>TerraCase</strong><small>Advocates Complaints Commission</small></span>
        </Link>
        <nav className="public-links" aria-label="Public navigation">
          <Link className="button button-secondary" href="/login">Staff sign in</Link>
          <Link className="button button-primary" href="/register">Create account</Link>
        </nav>
      </header>
      <section className="public-hero">
        <div>
          <p className="eyebrow">Advocates Complaints Commission · Kenya</p>
          <h1>A clear, accountable path for complaints.</h1>
          <p>TerraCase supports the careful handling of complaints about advocates—from submission and registry review to investigation, resolution and case closure.</p>
          <div className="button-row public-hero-actions">
            <Link className="button button-primary" href="/register">Submit a complaint <ArrowRight size={16} /></Link>
            <Link className="button button-secondary" href="/login">Sign in to your account</Link>
          </div>
        </div>
        <aside className="public-hero-card">
          <div className="public-feature"><span className="feature-icon"><FileCheck2 size={19} /></span><span><strong>Know where matters stand</strong><small>Review the status returned for your complaint.</small></span></div>
          <div className="public-feature"><span className="feature-icon"><ShieldCheck size={19} /></span><span><strong>Role-restricted access</strong><small>Staff and authorised participants use dedicated workspaces.</small></span></div>
          <div className="public-feature"><span className="feature-icon"><Landmark size={19} /></span><span><strong>Institutional process</strong><small>Registry and case actions are recorded by TerraCase.</small></span></div>
          <p className="public-feature-note">Document text extraction and case audio run locally when the background worker is active. External AI, email delivery and payment processing require explicit configuration.</p>
        </aside>
      </section>
      <footer className="public-footer">
        <span>TerraCase · TerraSept Solutions</span>
        <span>For official complaints and case-related communication</span>
      </footer>
    </main>
  );
}

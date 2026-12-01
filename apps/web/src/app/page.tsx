import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  FileCheck2,
  Landmark,
  Scale,
  ShieldCheck,
} from "lucide-react";

const principles = [
  {
    number: "01",
    title: "A considered beginning",
    description:
      "Share the details of your complaint and the documents that help explain your matter.",
    icon: FileCheck2,
  },
  {
    number: "02",
    title: "Review by people",
    description:
      "Registry officers assess submissions. Digital tools assist their work; they do not decide your case.",
    icon: Scale,
  },
  {
    number: "03",
    title: "A clear record",
    description:
      "Follow the progress of your matter and see the next steps as your complaint moves forward.",
    icon: ShieldCheck,
  },
];

function CourtIllustration() {
  return (
    <svg
      className="landing-court-art"
      viewBox="0 0 640 520"
      fill="none"
      role="img"
      aria-labelledby="court-art-title"
    >
      <title id="court-art-title">Classical courthouse illustration</title>
      <circle cx="323" cy="250" r="205" stroke="currentColor" strokeOpacity=".12" />
      <circle cx="323" cy="250" r="174" stroke="currentColor" strokeOpacity=".18" />
      <path d="M92 409H554M128 432H519M153 454H493" stroke="currentColor" strokeOpacity=".55" />
      <path d="M152 221 321 129l171 92H152Z" stroke="currentColor" strokeWidth="2" />
      <path d="M176 226h289M194 242h258M175 389h291" stroke="currentColor" strokeOpacity=".76" />
      <path d="M202 250v132M256 250v132M310 250v132M364 250v132M418 250v132" stroke="currentColor" strokeWidth="3" />
      <path d="m171 390 15-8h269l15 8M142 408l12-7h333l13 7" stroke="currentColor" strokeWidth="2" />
      <path d="m307 147 14-8 15 8v28h-29v-28Z" stroke="currentColor" />
      <path d="M312 147h20M321 139v36" stroke="currentColor" strokeOpacity=".8" />
      <path d="M87 129h31M102.5 113v32M491 99h44M513 77v44" stroke="currentColor" strokeOpacity=".45" />
      <circle cx="102" cy="129" r="4" fill="currentColor" />
      <circle cx="513" cy="99" r="5" fill="currentColor" />
      <path d="m129 301-23 18v41h46v-41l-23-18ZM511 276l-18 15v35h36v-35l-18-15Z" stroke="currentColor" strokeOpacity=".45" />
      <path d="M102 360h54M493 326h36" stroke="currentColor" strokeOpacity=".45" />
      <path d="M235 274v91M289 274v91M343 274v91M397 274v91" stroke="currentColor" strokeOpacity=".3" />
    </svg>
  );
}

export default function HomePage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link href="/" className="landing-brand" aria-label="TerraCase home">
          <span className="landing-brand-mark"><Landmark size={21} strokeWidth={1.6} /></span>
          <span><strong>TerraCase</strong><small>Advocates Complaints Commission</small></span>
        </Link>
        <nav className="landing-navigation" aria-label="Main navigation">
          <a href="#process">How it works</a>
          <a href="#principles">Our approach</a>
        </nav>
        <Link href="/login" className="landing-signin">Sign in <ArrowUpRight size={15} /></Link>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="landing-kicker"><span /> Advocates Complaints Commission</p>
          <h1>Justice deserves<br />a <em>clearer</em> path.</h1>
          <p className="landing-intro">
            TerraCase brings care, clarity and accountability to the handling of
            complaints about advocates.
          </p>
          <div className="landing-hero-actions">
            <Link href="/register" className="landing-primary">
              Begin a complaint <ArrowRight size={16} />
            </Link>
            <Link href="/login" className="landing-text-link">
              Access your account <ArrowUpRight size={15} />
            </Link>
          </div>
          <div className="landing-assurance">
            <ShieldCheck size={16} strokeWidth={1.6} />
            <span>Every matter is reviewed by an authorised officer.</span>
          </div>
        </div>

        <div className="landing-hero-visual">
          <div className="landing-visual-label"><span>EST.</span> A fair process. A proper record.</div>
          <CourtIllustration />
          <div className="landing-seal" aria-hidden="true">
            <span className="seal-ring">TERRA<br /><b>CASE</b></span>
            <Scale size={23} strokeWidth={1.3} />
            <small>JUSTICE · INTEGRITY</small>
          </div>
          <div className="landing-caption">A modern register for a timeless duty.</div>
        </div>
      </section>

      <section className="landing-principles" id="principles">
        <div className="landing-section-heading">
          <p className="landing-kicker"><span /> The TerraCase standard</p>
          <h2>Order in the process.<br /><em>Humanity</em> in every matter.</h2>
        </div>
        <div className="landing-principle-grid" id="process">
          {principles.map(({ number, title, description, icon: Icon }) => (
            <article className="landing-principle" key={number}>
              <div className="landing-principle-top"><span>{number}</span><Icon size={19} strokeWidth={1.5} /></div>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-brand">
          <span className="landing-brand-mark"><Landmark size={18} strokeWidth={1.6} /></span>
          <span><strong>TerraCase</strong><small>Advocates Complaints Commission</small></span>
        </div>
        <p>Careful process. Accountable outcomes.</p>
        <div className="landing-footer-links"><Link href="/login">Sign in</Link><Link href="/register">Create account</Link></div>
      </footer>
    </main>
  );
}

import Link from "next/link";
import {
  ArrowRight,
  FileCheck2,
  Landmark,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";

const highCourtImage =
  "https://upload.wikimedia.org/wikipedia/commons/thumb/4/43/Kenya_High_Court.JPG/1920px-Kenya_High_Court.JPG";
const courtroomImage =
  "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c1/Norges_lover_rettssal.jpg/1920px-Norges_lover_rettssal.jpg";

export default function HomePage() {
  return (
    <main className="landing-page">
      <header className="landing-header">
        <Link className="brand-lockup landing-brand" href="/" aria-label="TerraCase home">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>
            <strong>TerraCase</strong>
            <small>Advocates Complaints Commission</small>
          </span>
        </Link>
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#process">How it works</a>
          <a href="#principles">Our principles</a>
          <Link className="button button-secondary" href="/login">Sign in</Link>
          <Link className="button button-primary" href="/register">Start a complaint</Link>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow"><span /> Advocates Complaints Commission · Kenya</p>
          <h1>A more considered way to seek <em>accountability.</em></h1>
          <p className="landing-hero-description">
            A clear place to submit a complaint about an advocate, follow its progress,
            and understand the next step in the process.
          </p>
          <div className="landing-actions">
            <Link className="button button-primary" href="/register">
              Submit a complaint <ArrowRight size={16} />
            </Link>
            <Link className="landing-text-link" href="/login">
              Sign in to your account
            </Link>
          </div>
          <div className="landing-assurance">
            <ShieldCheck size={17} />
            <span>Handled through an accountable, human-led process</span>
          </div>
        </div>
        <figure className="landing-hero-visual">
          <img
            src={highCourtImage}
            alt="The Kenya High Court building in Nairobi"
            fetchPriority="high"
          />
          <figcaption className="landing-image-label">
            <span>JUSTICE · PROCESS · ACCOUNTABILITY</span>
            <strong>A clear path begins with being heard.</strong>
          </figcaption>
          <div className="landing-visual-note">
            <span className="landing-visual-icon"><Landmark size={18} /></span>
            <span><strong>TerraCase</strong><small>Advocates Complaints Commission</small></span>
          </div>
        </figure>
      </section>

      <section className="landing-process" id="process">
        <div className="landing-section-heading">
          <p className="landing-kicker">A process you can follow</p>
          <h2>One clear place for every next step.</h2>
          <p>
            TerraCase supports the careful handling of complaints, from the first
            submission through registry review and case handling.
          </p>
        </div>
        <div className="landing-step-grid">
          <article className="landing-step">
            <span className="landing-step-number">01</span>
            <span className="landing-step-icon"><FileCheck2 size={20} /></span>
            <h3>Make a submission</h3>
            <p>Share the details and documents needed to begin a complaint.</p>
          </article>
          <article className="landing-step">
            <span className="landing-step-number">02</span>
            <span className="landing-step-icon"><ShieldCheck size={20} /></span>
            <h3>Registry review</h3>
            <p>Authorised staff review incoming information and guide the next steps.</p>
          </article>
          <article className="landing-step">
            <span className="landing-step-number">03</span>
            <span className="landing-step-icon"><MessageSquareText size={20} /></span>
            <h3>Follow progress</h3>
            <p>Sign in to see case updates recorded for your complaint.</p>
          </article>
        </div>
      </section>

      <section className="landing-principles" id="principles">
        <figure className="landing-principles-image">
          <img
            src={courtroomImage}
            alt="A law book and gavel in a courtroom, an illustrative courtroom setting in Norway"
            loading="lazy"
          />
          <figcaption>Illustrative courtroom setting · Norway</figcaption>
        </figure>
        <div className="landing-principles-copy">
          <p className="landing-kicker">Built around people, not assumptions</p>
          <h2>Technology can organise a process. People make the decisions.</h2>
          <p>
            TerraCase helps keep complaint information and case activity in one
            place. Decisions and outcomes remain with authorised people—not an
            automated assessment.
          </p>
          <ul>
            <li><ShieldCheck size={17} /> Access is based on authorised roles.</li>
            <li><FileCheck2 size={17} /> Case activity is recorded for review.</li>
            <li><MessageSquareText size={17} /> Updates help you understand where matters stand.</li>
          </ul>
          <Link className="landing-text-link" href="/register">
            Take the first step <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <section className="landing-cta">
        <div>
          <p className="landing-kicker">Start when you are ready</p>
          <h2>Your concern deserves a clear first step.</h2>
          <p>Create a complainant account to submit and follow a complaint.</p>
        </div>
        <Link className="button button-light" href="/register">
          Create a complainant account <ArrowRight size={16} />
        </Link>
      </section>

      <footer className="landing-footer">
        <div className="landing-footer-main">
          <Link className="brand-lockup landing-brand" href="/" aria-label="TerraCase home">
            <span className="brand-mark" aria-hidden="true">T</span>
            <span>
              <strong>TerraCase</strong>
              <small>Advocates Complaints Commission</small>
            </span>
          </Link>
          <p>For official complaints and case-related communication.</p>
        </div>
        <div className="landing-image-credits">
          <span>
            Kenya High Court photo: <a href="https://commons.wikimedia.org/wiki/File:Kenya_High_Court.JPG" target="_blank" rel="noreferrer">Wing</a>,
            {" "}<a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC BY-SA 3.0</a> (cropped).
          </span>
          <span>
            Courtroom photo: <a href="https://commons.wikimedia.org/wiki/File:Norges_lover_rettssal.jpg" target="_blank" rel="noreferrer">Glennstangeland</a>,
            {" "}<a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>.
          </span>
        </div>
        <small className="landing-footer-note">
          Some services, including automated assessment, OCR, email delivery and payment processing, are not currently operational.
          TerraCase does not guarantee an outcome or replace legal advice.
        </small>
      </footer>
    </main>
  );
}

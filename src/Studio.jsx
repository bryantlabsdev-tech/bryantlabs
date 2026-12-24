import Rescue from "./Rescue";
import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Process from "./components/sections/Process";
import Support from "./components/sections/Support";
import Pricing from "./components/sections/Pricing";
import Contact from "./components/sections/Contact";
import ErrorBoundary from "./components/ui/ErrorBoundary";
import AnalyticsPageTracker from "./components/analytics/AnalyticsPageTracker";
import DeveloperAnalyticsOptOut from "./components/analytics/DeveloperAnalyticsOptOut";
import MarketingStructuredData from "./components/seo/MarketingStructuredData";
import { usePageMeta } from "./hooks/usePageMeta";
import "./Studio.css";

const projectCheckout =
  "https://bryantlabs-app-services.ferrisbryant.chatgpt.site/#collection";

const views = [
  ["Meadow & Pine", "Concept website for a landscaping business"],
  ["Stackless", "Stackless dispatch illustration with sample jobs"],
  ["Inquiry workflow", "Example of an automated quote request"],
];
function Showcase() {
  const [view, setView] = useState(0);
  return (
    <figure>
      <div className="stage">
        <div className="browser">
          <div className="bar">
            <span>● ● ●</span>
            <span>{views[view][0]}</span>
            <span>↗</span>
          </div>
          <div className="demo vista" hidden={view !== 0}>
            <div className="sky">
              <div className="brand">▲ Meadow &amp; Pine</div>
              <div className="slogan">
                Outdoor spaces,
                <br />
                made for living.
              </div>
              <a href="/websites">Explore this package ↗</a>
            </div>
            <div className="strip">
              Landscape design <b>✳</b> Garden care <b>✳</b> Seasonal cleanup
            </div>
          </div>
          <div className="demo" hidden={view !== 1}>
            <div className="paper">
              <div className="row">
                <strong>◩ Stackless</strong>
                <b>Dispatch</b>
              </div>
              <hr />
              <div className="row">
                <b>Today’s jobs</b>
                <small>3 crews</small>
              </div>
              <div className="row job">
                <b>8 AM · Roof inspection</b>
                <span>Complete</span>
              </div>
              <div className="row job">
                <b>10 AM · Fence repair</b>
                <span>On site</span>
              </div>
              <div className="row job">
                <b>2 PM · Patio estimate</b>
                <span>Scheduled</span>
              </div>
            </div>
          </div>
          <div className="demo paper" hidden={view !== 2}>
            <strong>Quote requests</strong>
            <p>New inquiry · Garden care</p>
            <div className="job">✓ &nbsp; Request received from website</div>
            <div className="job">✓ &nbsp; Customer sent a confirmation</div>
            <div className="job">✓ &nbsp; Estimate assigned to the team</div>
          </div>
        </div>
      </div>
      <div className="switch">
        {["Website", "Dispatch", "Automation"].map((label, i) => (
          <button
            key={label}
            aria-pressed={view === i}
            onClick={() => setView(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <figcaption aria-live="polite">{views[view][1]}</figcaption>
    </figure>
  );
}
function Websites() {
  return (
    <>
      <section className="hero">
        <div>
          <small>Starter website · $0 upfront</small>
          <h1>
            Turn local searches into <em>quote requests.</em>
          </h1>
          <p>
            Get a free homepage preview tailored to your business. Ask for changes or walk away at no cost. If you love it, the finished Starter site is $500, payable before launch.
          </p>
          <div className="actions">
            <a className="btn" href="/preview">
              Build my free preview ↗
            </a>
            <a href="#packages">Compare packages ↓</a>
          </div>
        </div>
        <figure>
          <div className="screen">
            <div className="mock">
              <b>✳ &nbsp; Meadow &amp; Pine</b>
              <h2>A yard to come home to.</h2>Garden care and seasonal cleanups
              in Columbus.
              <br />
              <br />
              <span>Request an estimate →</span>
              <div className="row">
                <b>Lawn care</b>
                <b>Planting</b>
                <b>Cleanups</b>
              </div>
            </div>
          </div>
          <figcaption>
            Sample design for a fictional landscaping company
          </figcaption>
        </figure>
      </section>
      <section id="packages">
        <small>Website packages</small>
        <h2>Choose your starting point.</h2>
        <div className="grid">
          <article>
            <small>Starter</small>
            <div className="price">$500</div>
            <p>Free homepage preview · $0 upfront. Pay only if you decide to launch.</p>
            <ul>
              <li>One mobile-friendly page</li>
              <li>Services and service area</li>
              <li>Contact form and tap-to-call link</li>
            </ul>
          </article>
          <article>
            <small>Professional</small>
            <div className="price">$1,000</div>
            <p>For customers who want to see your work before booking.</p>
            <ul>
              <li>Up to five responsive pages</li>
              <li>Photo gallery and basic search setup</li>
              <li>Contact form and booking integration</li>
            </ul>
          </article>
          <article>
            <small>Premium</small>
            <div className="price">From $2,000</div>
            <p>For businesses that need a custom workflow.</p>
            <ul>
              <li>Custom page layouts</li>
              <li>Online payment integration</li>
              <li>Automated confirmations or follow-ups</li>
            </ul>
          </article>
        </div>
        <p>
          The Starter build is $500. We’ll confirm any extras, hosting, domain, and
          third-party costs before you commit.
        </p>
        <div className="box">
          <h3>Optional care · From $49/month</h3>
          <p>
            Keep your site current with updates, monitoring, and support. We’ll
            agree on the included work before you sign up.
          </p>
        </div>
        <a className="btn" href="/preview">
          Free preview ↗
        </a>
      </section>
      <section>
        <h2>Before we start</h2>
        <details>
          <summary>What should I send?</summary>
          <p>
            Your business name, services, location, and what you want customers
            to do. Send a logo, photos, or a link to your existing site if you
            have them.
          </p>
        </details>
        <details>
          <summary>When do I pay?</summary>
          <p>
            Your homepage preview is free. Review it and ask for changes with no obligation. If you choose the Starter site, we’ll finish it for your approval. Pay $500 before we launch or hand over the files. Other packages have separate payment terms.
          </p>
        </details>
        <details>
          <summary>Can you work with my current site?</summary>
          <p>
            Yes. Send the link and tell us where customers get stuck. We’ll
            recommend a focused fix or a rebuild based on what you need.
          </p>
        </details>
      </section>
    </>
  );
}
function Overview() {
  return (
    <>
      <section className="hero">
        <div>
          <small>
            <i></i> Free homepage preview · $0 upfront
          </small>
          <h1>
            Websites that
            <br />
            <em>win you work.</em>
          </h1>
          <p>
            See a homepage designed for your business before you pay. Ask for changes or walk away for free. Like it? We’ll finish and launch your one-page site for $500.
          </p>
          <div className="actions">
            <a className="btn" href="/preview">
              Build my free preview ↗
            </a>
            <a className="secondary" href="#work">
              View our work ↓
            </a>
          </div>
          <a className="pricing" href="/websites">
            Website packages from $500 →
          </a>
        </div>
        <Showcase />
      </section>
      <section id="work">
        <small>Selected work</small>
        <h2>Explore our projects.</h2>
        <div className="grid">
          <article>
            <h3>Stackless</h3>
            <p>
              Contractors can assign crews, schedule jobs, and collect photos
              from the field in one place.
            </p>
            <a href="https://stack-less.vercel.app/">Visit Stackless ↗</a>
          </article>
          <article>
            <h3>TrackoraAI</h3>
            <p>
              A coaching app that helps users practice with AI-generated
              sessions and manage their subscriptions.
            </p>
            <a href="https://trackoraai.com/">Visit TrackoraAI ↗</a>
          </article>
          <article>
            <h3>Ummah</h3>
            <p>
              A community platform for sharing short videos and following
              conversations across web and mobile.
            </p>
            <a href="https://theummah.app/">Visit Ummah ↗</a>
          </article>
        </div>
      </section>
      <section id="services">
        <small>Services</small>
        <h2>What would make your day easier?</h2>
        <div className="grid">
          <article>
            <h3>More inquiries</h3>
            <p>
              Show your work and let customers request a quote or book a visit
              from their phone.
            </p>
            <a href="/websites">Compare website packages →</a>
          </article>
          <article>
            <h3>Fewer spreadsheets</h3>
            <p>
              Give your team a shared view of customers, schedules, and
              payments. Custom systems start at $3,000.
            </p>
          </article>
          <article>
            <h3>Less busywork</h3>
            <p>
              Connect your existing tools so new requests reach the right person
              and get a timely follow-up.
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
export default function Studio({ websites = false, rescue = false }) {
  const { hash, pathname } = useLocation();
  usePageMeta({
    path: pathname,
    enabled: true,
    title: rescue ? "App Rescue | Bug fixes from $99 | Bryant Labs" : websites
      ? "Small business websites from $500 | Bryant Labs"
      : "Bryant Labs | Websites, apps and automation",
    description: rescue ? "Request a free review of a login, checkout, database or deployment issue. Small fixes start at $99." : websites
      ? "Get a free homepage preview with $0 upfront. A finished one-page Starter website costs $500."
      : "Request a free homepage preview with $0 upfront. Bryant Labs builds websites, custom apps and automation.",
  });
  useEffect(() => {
    const id = hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [hash, pathname]);
  return (
    <>
      <MarketingStructuredData />
      <DeveloperAnalyticsOptOut />
      <AnalyticsPageTracker />
      <div className="studio">
        <header>
          <a className="logo" href="/">
            <b aria-hidden="true" style={{ background: "none", verticalAlign: "middle" }}>
              <svg width="100%" height="100%" viewBox="0 0 48 48" fill="none">
                <defs>
                  <linearGradient id="bryant-prism" x1="8" y1="3" x2="36" y2="43" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#9580ff" />
                    <stop offset=".48" stopColor="#489dff" />
                    <stop offset="1" stopColor="#22f0dd" />
                  </linearGradient>
                </defs>
                <g transform="translate(5 0) skewX(-12)" fill="url(#bryant-prism)">
                  <path d="M4 3H31L42 14V17L34 25H21L32 14L29 11H12Z" />
                  <path d="M13 20H31L43 32V35L33 45H4L12 37H30L33 34L27 28H5Z" />
                  <path d="M4 13H13L4 22ZM4 31H13L4 40Z" fill="#8cf4df" />
                </g>
              </svg>
            </b>
            Bryant Labs
          </a>
          <nav>
            <a href="/websites">Websites</a>
            <a href="/rescue">App Rescue</a>
            <a href="/#work">Work</a>
            <a href="/#services">Services</a>
            <a href="/client-login">Client login ↗</a>
            <a href={projectCheckout}>Pay for your project</a>
          </nav>
          <a className="btn" href={rescue ? "#review" : "/preview"}>{rescue ? "Free review ↗" : "Free preview ↗"}</a>
        </header>
        <main>{rescue ? <Rescue /> : websites ? <Websites /> : <Overview />}</main>
      </div>
      {!rescue && !websites && (
        <>
          <Process />
          <Pricing />
          <Support />
        </>
      )}
      {!rescue && <ErrorBoundary sectionName="Contact">
        <Contact />
      </ErrorBoundary>}
      <div className="studio">
        <footer>
          Bryantlabs LLC<a href="/#process">Process</a>
          <a href="/#pricing">Pricing</a>
          <a href="/#support">Support</a>
          <a href={projectCheckout}>Pay for your project</a>
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
          <a href="mailto:projects@bryantlabs.dev">projects@bryantlabs.dev</a>
        </footer>
      </div>
    </>
  );
}

import { useState } from "react";
import { ArrowUpRight, Check, CircleAlert, Terminal } from "lucide-react";
import TurnstileWidget from "./components/ui/TurnstileWidget";
import { isTurnstileConfigured } from "./lib/turnstileConfig";
import "./Rescue.css";

const issues = [
  [
    "Login",
    "Signing in sends users back to the login page.",
    "Test a fresh sign-in, refresh the page and confirm the session persists.",
  ],
  [
    "Stripe",
    "Checkout succeeds but the account stays on the free plan.",
    "Run a test payment and confirm the correct account receives access once.",
  ],
  [
    "Database",
    "A saved change disappears after refresh.",
    "Save a test record and check it again in a new session.",
  ],
  [
    "Deployment",
    "The app works locally but fails to deploy.",
    "Build from a clean checkout and open the deployed page.",
  ],
  [
    "Mobile",
    "The checkout button disappears on small screens.",
    "Check the complete flow at phone and desktop widths.",
  ],
  [
    "Other",
    "A feature stops working partway through.",
    "Repeat the failing steps and check the expected outcome.",
  ],
];
export default function Rescue() {
  const [choice, choose] = useState(0),
    [token, setToken] = useState(""),
    [reset, setReset] = useState(0),
    [status, setStatus] = useState("");
  const [area, problem, test] = issues[choice];
  async function send(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (k) => String(data.get(k) || "").trim();
    if (!value("name") || value("bug").length < 10) {
      setStatus("detail");
      return;
    }
    setStatus("sending");
    try {
      const r = await fetch("/api/submit-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intakeStage: "quick",
          intakeContext: "Web app or dashboard",
          sessionId: "app-rescue",
          sessionName: "App Rescue review",
          planningSession: "App Rescue review",
          sessionPriceCents: 0,
          sessionPriceLabel: "Free review",
          budgetRange: "Not sure yet",
          timeline: "To be discussed",
          platform: value("stack") || "Web app",
          fullName: value("name"),
          email: value("email"),
          website_url: value("website_url"),
          turnstileToken: token,
          projectSummary: ["App Rescue • " + area, value("stack"), value("bug")]
            .filter(Boolean)
            .join("\n"),
        }),
      });
      const result = await r.json();
      setStatus(
        r.ok && result.success
          ? "saved"
          : result.code === "rate_limited"
            ? "limit"
            : "error",
      );
    } catch {
      setStatus("error");
    } finally {
      setReset((x) => x + 1);
      setToken("");
    }
  }
  return (
    <div className="rescue">
      <section className="split">
        <div>
          <small>App Rescue · Fixes from $99</small>
          <h1>
            Stuck on <em>one bug?</em>
          </h1>
          <p>
            Show us where your app breaks. We’ll review the issue for free and
            quote the fix before you pay.
          </p>
          <a className="btn" href="#review">
            Request a free review <ArrowUpRight size={18} />
          </a>
          <p className="fine">
            Built with Lovable, Bolt, Replit or Cursor? We can work with your
            existing code.
          </p>
        </div>
        <div className="ticket">
          <small>
            <Terminal size={18} /> Explore a sample fix
          </small>
          <div className="chips">
            {issues.map(([item], i) => (
              <button
                type="button"
                key={item}
                onClick={() => choose(i)}
                aria-pressed={choice === i}
              >
                {item}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            <h3>
              <CircleAlert size={18} /> Reported issue
            </h3>
            <p>{problem}</p>
            <h3>
              <Check size={18} /> How we’d verify the fix
            </h3>
            <p>{test}</p>
          </div>
        </div>
      </section>
      <section id="review" className="split">
        <div>
          <small>Free initial review</small>
          <h2>What went wrong?</h2>
          <p>
            We’ll reply by email within 1–2 business days with questions or a
            proposed scope and price.
          </p>
          <h3>What does $99 cover?</h3>
          <p>
            One small, reproducible issue, a targeted code change and a check
            that the failing steps now work. We’ll explain what changed and how
            to test it.
          </p>
          <p>
            New features, rebuilds and more complex repairs get a separate
            quote. Work starts after you approve the scope and payment terms.
          </p>
        </div>
        {status === "saved" ? (
          <div className="ticket" role="status">
            <h2>Request received.</h2>
            <p>
              We’ll review the issue and reply by email. No payment was taken.
            </p>
          </div>
        ) : (
          <form className="ticket" onSubmit={send}>
            <label>
              Problem area
              <select
                value={choice}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {issues.map(([label], i) => (
                  <option key={label} value={i}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Tools used (optional)
              <input
                name="stack"
                maxLength={100}
                placeholder="Lovable, Supabase, Vercel"
              />
            </label>
            <label>
              Steps to reproduce
              <textarea
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                name="bug"
                placeholder="What did you try, what did you expect and what happened instead?"
              />
            </label>
            <p className="fine">
              Leave out passwords, API keys, customer data and private links.
            </p>
            <label>
              Name
              <input name="name" required maxLength={80} autoComplete="name" />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                required
                maxLength={254}
                autoComplete="email"
              />
            </label>
            <input hidden name="website_url" autoComplete="off" />
            <TurnstileWidget onTokenChange={setToken} resetSignal={reset} />
            <button
              className="btn"
              disabled={
                status === "sending" || (isTurnstileConfigured() && !token)
              }
            >
              {status === "sending" ? "Sending…" : "Send for free review ↗"}
            </button>
            {status === "detail" && (
              <p role="alert">
                Enter your name and at least 10 characters about the issue.
              </p>
            )}
            {status === "limit" && (
              <p role="alert">Too many requests. Please try again later.</p>
            )}
            {status === "error" && (
              <p role="alert">
                We couldn’t confirm your request. Please try again or email us.
              </p>
            )}
            <a href="mailto:projects@bryantlabs.dev?subject=App%20Rescue">
              projects@bryantlabs.dev
            </a>
          </form>
        )}
      </section>
    </div>
  );
}

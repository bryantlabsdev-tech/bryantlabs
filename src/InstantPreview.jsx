import { useState } from "react";
import {
  ArrowUpRight,
  Copy,
  Mail,
  Smartphone,
  Monitor,
  Sparkles,
} from "lucide-react";
import TurnstileWidget from "./components/ui/TurnstileWidget";
import { isTurnstileConfigured } from "./lib/turnstileConfig";
import { usePageMeta } from "./hooks/usePageMeta";
import "./InstantPreview.css";

const themes = ["Studio", "Editorial", "Bold"];
// Nearest example by cosine similarity on word counts. No remote model calls.
const examples = [
  [
    "garden landscaping lawn mowing trees landscape planting patio outdoor yard gardening hardscaping",
    "Make room for life outdoors.",
    "Plan a visit",
  ],
  [
    "car detailing cars auto ceramic polish wash vehicle mobile automotive tint",
    "Bring back that showroom shine.",
    "Book a detail",
  ],
  [
    "hair barber salon haircuts beard nails beauty spa massage styling lashes",
    "A fresh look, all yours.",
    "Book a visit",
  ],
  [
    "food restaurant catering bakery coffee brunch pizza cakes café dining",
    "Good things gather around a table.",
    "Explore the menu",
  ],
  [
    "clean cleaning house housekeeping pressure washing cleaners janitorial windows",
    "Come home to a fresh start.",
    "Get a quote",
  ],
  [
    "roof repair roofing construction plumbing electrical installation contractor remodeling painting hvac plumbing handyman",
    "Let’s get your home in shape.",
    "Request an estimate",
  ],
  [
    "photography portraits wedding photos photographer videography",
    "Keep the moments that matter.",
    "Book a session",
  ],
  [
    "fitness coaching training gym yoga wellness pilates",
    "Move at your own pace.",
    "Find a session",
  ],
  [
    "design websites consulting marketing brand software seo development agency",
    "Give your next idea a head start.",
    "Start a project",
  ],
];
function classify(value) {
  const words = value.toLowerCase().match(/[a-z]+/g) || [];
  let best = 0,
    result = ["", "Let’s make it happen.", "Get in touch"];
  for (const example of examples) {
    const terms = example[0].split(" ");
    const score =
      words.filter((w) => terms.includes(w)).length /
      Math.sqrt(terms.length * (words.length || 1));
    if (score > best) {
      best = score;
      result = example;
    }
  }
  return result;
}
function initial() {
  try {
    const [business, services, style] = JSON.parse(
      decodeURIComponent(location.hash.slice(1)),
    );
    if (
      typeof business === "string" &&
      typeof services === "string" &&
      themes.includes(style)
    )
      return {
        business: business.slice(0, 60),
        services: services.slice(0, 220),
        style,
      };
  } catch {
    /* Start with an empty editor. */
  }
  return { business: "", services: "", style: "Studio" };
}
function Delivery({ design, url }) {
  const [updates, setUpdates] = useState(false),
    [launch, setLaunch] = useState(false);
  const [token, setToken] = useState(""),
    [reset, setReset] = useState(0);
  const [status, setStatus] = useState(""),
    [copied, setCopied] = useState(false);
  const [sentUrl,setSentUrl] = useState("");
  const ready = design.business.trim() && design.services.trim();
  async function send(e) {
    e.preventDefault();
    if (!ready || status === "sending") return;
    const form = new FormData(e.currentTarget);
    setStatus("sending");
    try {
      const response = await fetch("/api/submit-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instantPreview: { ...design, updates, launch },
          email: form.get("email"),
          website_url: form.get("website_url"),
          turnstileToken: token,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw Error();
      setSentUrl(url);
      setReset(n=>n+1);
      setToken("");
      setStatus(data.customerConfirmationSent ? "sent" : "saved");
    } catch {
      setStatus("error");
      setReset((n) => n + 1);
      setToken("");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
    } catch {
      window.prompt("Copy your preview link", url);
    }
  }
  return (
    <section className="delivery">
      <div className="row">
        <h2>Keep your design</h2>
        <button type="button" disabled={!ready} onClick={copy}>
          <Copy size={15} />
          {copied === url ? "Copied" : "Copy link"}
        </button>
      </div>
      <p>
        Anyone with the link can see your business name and services. Leave out
        private details.
      </p>
      {sentUrl===url && (status === "sent" || status === "saved") ? (
        <p role="status">
          {status === "sent"
            ? "Preview sent. Check your inbox and spam folder."
            : "Request saved, but email delivery wasn’t confirmed. Copy your link above."}{" "}
          {launch && "We’ll follow up about your Starter site."}{" "}
          {updates && "Your request for email updates was recorded."}
        </p>
      ) : (
        <form onSubmit={send}>
          <input
            aria-label="Email address"
            type="email"
            name="email"
            required
            maxLength={254}
            placeholder="you@business.com"
            autoComplete="email"
          />
          <input hidden name="website_url" tabIndex={-1} autoComplete="off" />
          <label>
            <input
              type="checkbox"
              checked={launch}
              onChange={(e) => setLaunch(e.target.checked)}
            />
            Contact me about launching this site for $500.
          </label>
          <label>
            <input
              type="checkbox"
              checked={updates}
              onChange={(e) => setUpdates(e.target.checked)}
            />
            Send me Bryant Labs website tips and offers. I can reply unsubscribe
            anytime.
          </label>
          {ready && (
            <TurnstileWidget resetSignal={reset} onTokenChange={setToken} />
          )}
          <button
            className="send"
            disabled={
              !ready ||
              status === "sending" ||
              (isTurnstileConfigured() && !token)
            }
          >
            <Mail size={17} />
            {status === "sending" ? "Sending…" : "Email my free preview"}
          </button>
          {!ready && (
            <p>Add your business and services to save this preview.</p>
          )}
          {status === "error" && (
            <p role="alert">
              Couldn’t confirm delivery. Copy your link above or email
              projects@bryantlabs.dev.
            </p>
          )}
        </form>
      )}
    </section>
  );
}
export default function InstantPreview() {
  usePageMeta({
    path: "/preview",
    title: "Free instant website preview | Bryant Labs",
    description:
      "Design a homepage for your business in seconds. No deposit or signup required.",
  });
  const [design, setDesign] = useState(initial),
    [phone, setPhone] = useState(false);
  const { business, services, style } = design;
  const sample = !business.trim() && !services.trim();
  const name = business.trim() || (sample ? "Cedar & Field" : "Your business");
  const work =
    services.trim() ||
    (sample
      ? "Garden design, seasonal planting and landscape care."
      : "Describe your services to see them here.");
  const [, headline, action] = classify(
    services.trim() || (sample ? work : business),
  );
  const url =
    location.origin +
    "/preview#" +
    encodeURIComponent(
      JSON.stringify([business.trim(), services.trim(), style]),
    );
  function change(patch) {
    setDesign({ ...design, ...patch });
  }
  return (
    <div className="ip">
      <div className="wrap">
        <header className="row">
          <a href="/">Bryant Labs</a>
          <a href="/websites">
            Website packages <ArrowUpRight size={16} />
          </a>
        </header>
        <main>
          <div className="kicker">
            <Sparkles size={15} /> INSTANT PREVIEW
          </div>
          <h1>
            See your business <em>online.</em>
          </h1>
          <p>Try a homepage for free. Edit as you go. No signup required.</p>
          <div className="editor">
            <section className="controls">
              <label>
                Business name
                <input
                  maxLength={60}
                  value={business}
                  placeholder="Cedar & Field"
                  onChange={(e) => change({ business: e.target.value })}
                />
              </label>
              <label>
                What do you offer?
                <textarea
                  rows={3}
                  maxLength={220}
                  value={services}
                  placeholder="Garden design, seasonal planting and landscape care."
                  onChange={(e) => change({ services: e.target.value })}
                />
              </label>
              <fieldset>
                <legend>Design style</legend>
                <div className="styles">
                  {themes.map((t) => (
                    <button
                      key={t}
                      aria-pressed={style === t}
                      onClick={() => change({ style: t })}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </fieldset>
            </section>
            <section className="stage">
              <div className="row">
                <span>{sample ? "Sample homepage" : "Your live preview"}</span>
                <div>
                  <button
                    aria-label="Desktop"
                    aria-pressed={!phone}
                    onClick={() => setPhone(false)}
                  >
                    <Monitor size={17} />
                  </button>
                  <button
                    aria-label="Mobile"
                    aria-pressed={phone}
                    onClick={() => setPhone(true)}
                  >
                    <Smartphone size={17} />
                  </button>
                </div>
              </div>
              <article className={style + (phone ? " narrow" : "")}>
                <div className="mast">
                  <b>✳ {name}</b>
                  <span>Contact ↗</span>
                </div>
                <div className="mockhero">
                  <div>
                    <h2>{headline}</h2>
                    <p>{work}</p>
                    <strong>{action} ↗</strong>
                  </div>
                  <svg viewBox="-110 -110 220 220" aria-hidden="true">
                    {Array.from(
                      { length: style === "Bold" ? 12 : 24 },
                      (_, i) => (
                        <ellipse
                          key={i}
                          rx={style === "Editorial" ? 32 : 23}
                          ry="56"
                          cy="-44"
                          transform={`rotate(${i * (style === "Bold" ? 30 : 15)})`}
                          fill="var(--b)"
                          stroke="var(--a)"
                          strokeWidth="1.4"
                        />
                      ),
                    )}
                    <circle r="20" fill="var(--a)" />
                  </svg>
                </div>
                <div className="end">
                  01 &nbsp; / &nbsp; Our services <span>↓</span>
                </div>
              </article>
              <p>
                Design mockup only. Links and booking are added during the
                build.
              </p>
            </section>
            <Delivery design={design} url={url} />
            <section className="offer">
              <h2>Want to go live?</h2>
              <p>
                Ask for changes or walk away for free. A finished one-page
                Starter site is $500, due before launch. We’ll confirm domain
                and hosting costs first.
              </p>
              <a href="/websites#packages">See what’s included ↗</a> ·{" "}
              <a href="/#contact">Request changes ↗</a>
            </section>
          </div>
        </main>
        <footer>
          <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
        </footer>
      </div>
    </div>
  );
}

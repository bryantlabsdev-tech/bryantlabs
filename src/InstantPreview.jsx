import { useState } from "react";
import {
  ArrowUpRight,
  Copy,
  Mail,
  Smartphone,
  Monitor,
  Maximize2,
  X,
  Leaf,
  Aperture,
  Car,
  Scissors,
  Coffee,
  Utensils,
  Hammer,
  Dumbbell,
  Layers,
  Sun,
  ArrowRight,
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
    "garden gardens landscaping landscaper lawn mowing trees landscape planting patio outdoor yard gardening hardscaping",
    "Make room for life outdoors.",
    "Plan a visit",
  ],
  [
    "car detailing cars auto ceramic polish vehicle automotive tint",
    "Bring back that showroom shine.",
    "Book a detail",
  ],
  [
    "barber barbers barbershop haircuts beard haircut shaves fades",
    "A fresh look, all yours.",
    "Book a visit",
  ],
  [
    "food restaurant catering bakery brunch pizza cakes dining chef menu dinner lunch",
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
    "fitness coaching training gym workout strength weights personal crossfit",
    "Move at your own pace.",
    "Find a session",
  ],
  [
    "design websites consulting branding marketing brand software seo development agency",
    "Give your next idea a head start.",
    "Start a project",
  ],
  ["retail storefront boutique", "Discover what we do.", "Get in touch"],
  [
    "coffee café cafe espresso latte roastery beans cappuccino",
    "A better morning starts here.",
    "Plan a visit",
  ],
  [
    "hair salon nails beauty spa massage styling lashes stylist color balayage",
    "A fresh look, all yours.",
    "Book a visit",
  ],
];
function classify(value) {
  const words = value.toLowerCase().match(/[a-zé]+/g) || [];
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
const photos = [
  ["1585320806297-9794b3e4eeae", "1416879595882-3373a0480b5b"],
  ["1503376780353-7e6692767b70", "1607860108855-64acf2078ed9"],
  ["1585747860715-2ba37e788b70", "1560066984-138dadb4c035"],
  ["1517248135467-4c7edcad34c4", "1414235077428-338989a2e8c0"],
  ["1600210492486-724fe5c67fb0", "1581578731548-c64695cc6952"],
  ["1600585154340-be6161a56a0c", "1503387762-592deb58ef4e"],
  ["1452587925148-ce544e77e70d", "1516035069371-29a1b244cc32"],
  ["1534438327276-14e5300c3a48", "1517836357463-d25dfeac3438"],
  ["1497366754035-f200968a6e72", "1497366811353-6870744d04b2"],
  ["1486406146926-c627a92ad1ab", "1497366216548-37526070297c"],
  ["1442512595331-e89e73853f31", "1447933601403-0c6688de566e"],
  ["1560066984-138dadb4c035", "1522337360788-8b13dee7a37e"],
];
const identities = [
  [Leaf, "Landscape & Garden", "#d7ecaa", "#243929"],
  [Car, "Auto care", "#92cfff", "#132535"],
  [Scissors, "Barbershop", "#f9c387", "#442719"],
  [Utensils, "Food & Dining", "#ffbd8e", "#67271b"],
  [Sun, "Cleaning services", "#aff4ea", "#104948"],
  [Hammer, "Home improvement", "#ffca80", "#353129"],
  [Aperture, "Photography", "#ffe7cb", "#452f22"],
  [Dumbbell, "Fitness", "#dbff4a", "#253329"],
  [Layers, "Creative services", "#b8bbff", "#27274d"],
  [Layers, "Independent business", "#c9defc", "#183353"],
  [Coffee, "Coffee bar", "#ffd2a4", "#472c22"],
  [Scissors, "Beauty studio", "#ffd6df", "#5d243b"],
];
function MockSite({ name, work, business, services, sample, style, phone }) {
  const first = classify(sample ? work : services);
  const match = first[0] ? first : classify(business);
  const index = examples.includes(match) ? examples.indexOf(match) : 9;
  const [, headline, action] = match;
  const [Icon, category, accent, ink] = identities[index];
  const [hero, detail] = photos[index].map(
    (id) =>
      "https://images.unsplash.com/photo-" +
      id +
      "?auto=format&fit=crop&w=1100&q=82",
  );
  const items = (services.trim() || (sample ? work : category))
    .split(/,|;|\n|\s+and\s+|\s+&\s+/i)
    .map((x) => x.trim().replace(/[.]$/, ""))
    .filter(Boolean)
    .slice(0, 4);
  const [contact, setContact] = useState(false);
  const [reverse, setReverse] = useState(false);
  const jump = (e, selector) =>
    e.currentTarget
      .closest("article")
      .querySelector(selector)
      .scrollIntoView({ block: "nearest" });
  return (
    <article
      className={style + (phone ? " narrow" : "")}
      style={{ "--accent": accent, "--ink": ink }}
    >
      <div className="mast">
        <b>
          <Icon size={22} />
          {name}
        </b>
        <button className="navwork" onClick={(e) => jump(e, ".worklist")}>
          Services
        </button>
        <button className="touch" onClick={() => setContact(true)}>
          Contact <ArrowUpRight size={13} />
        </button>
      </div>
      <div className="mockhero">
        <div className="scene">
          <img
            src={reverse ? detail : hero}
            referrerPolicy="no-referrer"
            alt=""
          />
        </div>
        <div className="copy">
          <div className="eyeline">{category}</div>
          <h2>{headline}</h2>
          <p>{work}</p>
          <button className="book" onClick={() => setContact(true)}>
            {action}
            <ArrowUpRight size={16} />
          </button>
        </div>
        <button
          className="nextphoto"
          aria-label="Switch sample photo"
          onClick={() => setReverse((v) => !v)}
        >
          {reverse ? "02" : "01"} / 02 <ArrowRight size={16} />
        </button>
      </div>
      <div className="worklist">
        <div>
          <div className="eyeline">Explore</div>
          <h3>
            {index === 3 || index === 10 ? "On the menu" : "What we offer"}
          </h3>
          {items.map((item, i) => (
            <button key={i} onClick={() => setContact(true)}>
              <small>0{i + 1}</small>
              <span>{item}</span>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </div>
        <img
          referrerPolicy="no-referrer"
          src={reverse ? hero : detail}
          alt=""
        />
      </div>
      <div className="last">
        <b>
          <Icon size={18} />
          {name}
        </b>
        <button onClick={() => setContact(true)}>
          Get in touch <ArrowUpRight size={15} />
        </button>
      </div>
      {contact && (
        <div className="samplecontact">
          <div>
            <button
              aria-label="Close sample contact"
              onClick={() => setContact(false)}
            >
              <X size={20} />
            </button>
            <div className="eyeline">Preview only</div>
            <h3>{action}</h3>
            <p>
              This is where customers could contact {name}. Your booking link,
              phone number or inquiry form goes here when the site is built.
            </p>
          </div>
        </div>
      )}
    </article>
  );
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
  const [sentUrl, setSentUrl] = useState("");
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
      setReset((n) => n + 1);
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
      {sentUrl === url && (status === "sent" || status === "saved") ? (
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
  const [expanded, setExpanded] = useState(false);
  const { business, services, style } = design;
  const sample = !business.trim() && !services.trim();
  const name = business.trim() || (sample ? "Cedar & Field" : "Your business");
  const work =
    services.trim() ||
    (sample
      ? "Garden design, seasonal planting and landscape care."
      : "Describe your services to see them here.");
  const mock = { name, work, business, services, sample, style, phone };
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
                  <button
                    aria-label="Expand preview"
                    onClick={(e) => {
                      setExpanded(true);
                      e.currentTarget
                        .closest(".stage")
                        .querySelector("dialog")
                        .showModal();
                    }}
                  >
                    <Maximize2 size={17} /> Expand
                  </button>
                </div>
              </div>
              <MockSite {...mock} />
              <p>
                Sample photography from Unsplash and suggested copy. Try the
                links to explore the mockup.
              </p>
              <dialog
                className="fullSite"
                onClose={() => setExpanded(false)}
                onClick={(e) => {
                  if (e.target === e.currentTarget) e.currentTarget.close();
                }}
              >
                <div className="fullTools">
                  <span>Homepage preview</span>
                  <button
                    onClick={(e) => e.currentTarget.closest("dialog").close()}
                  >
                    Close <X size={16} />
                  </button>
                </div>
                {expanded && <MockSite {...mock} />}
              </dialog>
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

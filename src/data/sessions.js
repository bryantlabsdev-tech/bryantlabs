export const primaryCta = "Send project brief"
export const discoveryRequestCta = "Send project brief"
export const intakeSubmitCta = "Send brief — get a reply by email"
export const secondaryCta = "View Projects"

/** Post–intake-review planning options (reference / CRM). */
export const strategySessions = [
  {
    id: "discovery-30",
    name: "Paid Discovery Session",
    label: "Paid Discovery Session — $50",
    priceLabel: "$50",
    priceCents: 5000,
    duration: "30 minutes",
    stripePriceId: null,
    description:
      "Focused planning for workflows, requirements, and recommendations.",
  },
  {
    id: "strategy-60",
    name: "Product Strategy Session",
    label: "Product Strategy Session — $100",
    priceLabel: "$100",
    priceCents: 10000,
    duration: "60 minutes",
    stripePriceId: null,
    description:
      "Architecture, roadmap prioritization, scaling, and implementation strategy.",
  },
]

export const sessionIntakeSectionEyebrow = "Free project brief"

export const sessionIntakeSectionTitle = "Tell us what you're building"

export const sessionIntakeSectionDescription =
  "Websites, web apps, and internal tools — rough notes are fine. Nothing here commits you to paid work."

export const landingIntakeTitle = "Websites, apps, and systems — built with clarity"

export const landingIntakeDescription =
  "Send a short brief below. We reply by email in 1–2 business days with next steps — no sales pressure."

export const landingIntakeMobileLead =
  "Free brief · reply in 1–2 business days · websites, apps, and custom tools"

/** Intake budget bands — display labels match CRM values. */
export const intakeBudgetOptions = [
  "$500–$1,000",
  "$1k–$3k",
  "$3k–$5k",
  "$5k–$8k",
  "$8k–$10k",
  "$10k–$15k",
  "$15k+",
  "Not sure yet",
]

export const intakeBudgetFieldLabel = "Estimated budget band"

/** Reciprocal next-step promise (near form). */
export const sessionIntakeReciprocalCopy =
  "Submit a short brief first. We’ll review it and reply with the best next step—targeted clarification questions, a quick intro call when helpful, or a scoped discovery path only if the work needs deeper planning before an estimate."

/** @deprecated Prefer sessionIntakeSectionDescription. */
export const sessionIntakeHeadingDescription = sessionIntakeSectionDescription

/** @deprecated Alias. */
export const sessionValueCopy = sessionIntakeSectionDescription

/** Single line; detail lives in reciprocal + sidebar. */
export const sessionIntakeExpectationsCopy =
  "Paid discovery or strategy is introduced only after this review—never as a surprise step."

/** Primary routing — one form, project type at the top (includes websites). */
export const sessionIntakeContextTitle = "What are you building?"

export const sessionIntakeContextDescription =
  "Pick the closest fit so we can respond with the right questions."

export const intakeContextOptions = [
  { value: "Website or marketing site", label: "Website / marketing site" },
  { value: "Web app or dashboard", label: "Web app or dashboard" },
  { value: "Mobile app", label: "Mobile app" },
  { value: "New product or MVP", label: "New product or MVP" },
  { value: "Internal ops / systems", label: "Internal tool or automation" },
  { value: "Improve existing product", label: "Redesign or improve existing" },
  { value: "Ongoing / retainer", label: "Ongoing support" },
  { value: "", label: "Not sure yet" },
]

export function getProjectSummaryPlaceholder(projectType) {
  const type = String(projectType ?? "").trim()

  if (type.includes("Website")) {
    return "New site or redesign, pages needed, current URL, and goals (leads, brand, bookings, etc.)."
  }

  if (type.includes("Web app")) {
    return "Who uses it, core workflows, and what success looks like after launch."
  }

  if (type.includes("Mobile")) {
    return "Platform (iOS/Android/both), core features, and who the app is for."
  }

  return "Product, workflow, internal system, or change you need. Links can go in references below."
}

export function getPlatformHintForProjectType(projectType) {
  const type = String(projectType ?? "").trim()

  if (type.includes("Website")) {
    return "Website / marketing site"
  }

  if (type.includes("Web app")) {
    return "Web application"
  }

  if (type.includes("Mobile")) {
    return "Mobile application"
  }

  return "Stage 1 — to be clarified if needed"
}

/** Sidebar path — compact, low visual noise. */
export const sessionSidebarFlowIntro = "After your brief:"

export const sessionSidebarWhatNextTitle = "What happens next"

export const sessionPathAfterBriefLines = [
  "We read what you sent and reply by email (typically 1–2 business days).",
  "We may ask a few sharp questions—or suggest a short intro call—before any paid planning.",
  "Estimates follow milestone alignment; deeper scoping is stage 2, not a wall of fields up front.",
]

export const sessionPostSubmitBullets = sessionPathAfterBriefLines

export const sessionCreditCopy =
  "Paid discovery or strategy credits toward kickoff if you proceed with a build."

export const sessionSuccessMessage = "Received—we’ll reply by email with clear next steps."

/** Rich post-submit panel (replaces form after success). */
export const sessionPostSuccessTitle = "Brief received"

export const sessionPostSuccessIntro =
  "You’re in the queue. Here’s how Bryant Labs typically follows up—no template wall, no surprise paid steps."

export const sessionPostSuccessSteps = [
  "A human reads what you sent (not an auto-responder closing the loop).",
  "You get a direct email reply, usually within one to two business days, with specific next actions.",
  "That reply is usually a fit read plus a few clarifying questions—or a short intro invite when it genuinely helps.",
  "Stage 2 is deeper scoping only if estimates need it: async follow-ups first; paid discovery only if we both agree before a quote.",
]

export const sessionPostSuccessFooterHint =
  "Need to add detail? Reply on the same email thread—you don’t need another form submission."

/** Secondary action after success (resets the Stage 1 form). */
export const sessionSendAnotherBriefLabel = "Send another brief"

export const sessionSendAnotherBriefHint =
  "Use this only if you’re starting a separate thread—a reply on the original email is usually faster."

export const sessionTurnstileHelperCopy =
  "One quick check—keeps the inbox human-scale so first replies stay thoughtful."

export const sessionSidebarNote =
  "For teams who want product-grade software without running an in-house engineering org."

/** Stage 1 defaults to fit review first in CRM. */
export const intakePreferredNextSteps = [
  {
    id: "review-first",
    label: "Review my brief first, then advise",
  },
  {
    id: "paid-discovery-if-needed",
    label: "Open to paid discovery if you recommend it",
  },
  {
    id: "not-sure",
    label: "Not sure—guide me",
  },
]

export function getIntakeSessionPayloadFromPreferredStep(stepId) {
  const step =
    intakePreferredNextSteps.find((s) => s.id === stepId) ??
    intakePreferredNextSteps[0]

  return {
    id: step.id,
    name: step.label,
    priceCents: 0,
    priceLabel: "—",
  }
}

/** Stage 1 submissions always use default fit-review signal. */
export const stageOneSessionPayload = getIntakeSessionPayloadFromPreferredStep(
  intakePreferredNextSteps[0].id,
)

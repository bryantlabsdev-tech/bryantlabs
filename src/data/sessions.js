export const primaryCta = "Send project brief"
export const discoveryRequestCta = "Send project brief"
export const intakeSubmitCta = "Send request"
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

export const landingIntakeTitle = "Request a free preview or discuss a project"

export const landingIntakeDescription =
  "For a free homepage preview, select Website and tell us your business name, services and location. We’ll email you within 1–2 business days. No purchase required."

export const landingIntakeMobileLead =
  "For a free preview, choose Website and describe your business. We’ll reply in 1–2 business days."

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
  "Paid discovery or strategy comes only after we review your brief—never as a surprise next step."

/** Primary routing — one form, project type at the top (includes websites). */
export const sessionIntakeContextTitle = "What are you building?"

export const sessionIntakeContextDescription =
  "Pick the closest fit so we can respond with the right questions."

export const intakeContextOptions = [
  { value: "Website or marketing site", label: "Website / free homepage preview" },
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
    return "Example: I’d like a free preview for Pine Auto Care in Austin. We offer mobile detailing and want more bookings."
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
export const sessionSidebarFlowIntro = ""

export const sessionSidebarWhatNextTitle = "What happens after you send"

export const sessionPathAfterBriefLines = [
  "A real person reads your brief—not an auto-reply that closes the loop.",
  "You get a direct email with specific next steps. Clarifying questions or a short intro call only when they genuinely help.",
  "Quotes come after we understand the work. If we need more detail, we scope it in a focused follow-up—not a longer form up front.",
]

export const sessionPostSubmitBullets = sessionPathAfterBriefLines

export const sessionCreditCopy =
  "Paid discovery or strategy sessions apply as credit toward kickoff if you proceed with the build."

export const sessionSuccessMessage = "Received—we’ll reply by email with clear next steps."

/** Rich post-submit panel (replaces form after success). */
export const sessionPostSuccessTitle = "Brief received"

export const sessionPostSuccessIntro =
  "You’re in the queue. Here’s how we typically follow up—no template wall, no surprise paid steps."

export const sessionPostSuccessSteps = [
  "A real person reads what you sent—not an auto-reply that closes the loop.",
  "You get a direct email within 1–2 business days with specific next steps.",
  "That reply is usually a fit read plus a few clarifying questions—or a short intro invite when it genuinely helps.",
  "If we need more detail before a quote, we scope it in a focused follow-up. Paid discovery only if we both agree it’s needed.",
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
  "For teams who want product-quality software without standing up a full in-house engineering org."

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

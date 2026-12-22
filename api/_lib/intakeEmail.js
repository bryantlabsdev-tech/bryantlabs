export { sendIntakeEmails } from "./email/flows.js"

export function readIntakePayload(body) {
  if (body.instantPreview) {
    const { business, services, style, updates, launch } = body.instantPreview
    const clean = (value, max) => typeof value === "string"
      ? value.replace(/\p{Cc}/gu, " ").trim().slice(0, max) : ""
    const name = clean(business, 60)
    const work = clean(services, 220)
    const theme = ["Studio", "Editorial", "Bold"].includes(style) ? style : "Studio"
    const email = clean(body.email, 254)
    const stamp = new Date().toISOString()
    const intent = launch === true ? "Starter launch inquiry" : "Preview only"
    const consent = updates === true ? "Opted in" : "Not requested"
    const url = "https://bryantlabs.dev/preview#" + encodeURIComponent(JSON.stringify([name, work, theme]))
    return {
      ...readIntakePayload({
        fullName: name, company: name, email: /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ? email : "",
        website_url: body.website_url, turnstileToken: body.turnstileToken,
        sessionId: "instant-preview", sessionName: intent, sessionPriceLabel: "Free",
        intakeStage: "quick", intakeContext: "Website or marketing site",
        projectSummary: work && name ? [intent, name, work, theme, "Website tips and offers: " + consent + " at " + stamp, url].join("\n") : "",
        referenceLinks: url, budgetRange: launch === true ? "$500 Starter" : "Not sure yet",
        platform: "Website", timeline: "To be discussed", submittedAt: stamp,
        additionalNotes: "Website tips and offers: " + consent + " at " + stamp,
      }),
      previewLink: url, marketingRequested: updates === true, launchRequested: launch === true,
    }
  }
  const planningSession =
    body.planningSession ||
    body.selectedPlanningSession ||
    body.sessionName ||
    ""

  return {
    fullName: String(body.fullName ?? "").trim(),
    email: String(body.email ?? "").trim(),
    planningSession: String(planningSession).trim(),
    projectSummary: String(body.projectSummary ?? "").trim(),
    platform: String(body.platform ?? body.platformNeeded ?? "").trim(),
    budgetRange: String(body.budgetRange ?? body.budget ?? "").trim(),
    timeline: String(body.timeline ?? "").trim(),
    company: String(body.company ?? "").trim(),
    phone: String(body.phone ?? "").trim(),
    audience: String(body.audience ?? "").trim(),
    coreFeatures: String(body.coreFeatures ?? "").trim(),
    referenceLinks: String(body.referenceLinks ?? body.references ?? "").trim(),
    additionalNotes: String(body.additionalNotes ?? body.notes ?? "").trim(),
    submittedAt: String(body.submittedAt ?? new Date().toISOString()).trim(),
    leadStatus: String(body.leadStatus ?? "new").trim(),
    sessionId: String(body.sessionId ?? "").trim(),
    sessionName: String(body.sessionName ?? planningSession).trim(),
    sessionPriceCents: Number(body.sessionPriceCents ?? 0),
    sessionPriceLabel: String(body.sessionPriceLabel ?? "").trim(),
    intakeStage: String(body.intakeStage ?? "full").trim(),
    intakeContext: String(body.intakeContext ?? "").trim(),
    websiteUrl: String(body.website_url ?? body.websiteUrl ?? "").trim(),
    turnstileToken: String(body.turnstileToken ?? "").trim(),
    analyticsSessionId: String(body.analyticsSessionId ?? "").trim(),
    analyticsDisabled: Boolean(body.analyticsDisabled),
  }
}

function omitUndefined(record) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => value !== undefined),
  )
}

export const INTAKE_CONSULTATION_LEADS_INSERT_COLUMNS = [
  "full_name",
  "email",
  "phone",
  "intake_stage",
  "engagement_shape",
  "company_brand",
  "selected_session_id",
  "selected_session_name",
  "selected_session_price_cents",
  "selected_session_price_label",
  "project_summary",
  "audience",
  "core_features",
  "platform_needed",
  "desired_timeline",
  "budget_range",
  "reference_links",
  "additional_notes",
  "status",
  "stripe_customer_email",
]

export function mapIntakePayloadToLeadRow(payload) {
  const baseNotes = String(payload.additionalNotes ?? "").trim()
  const stageTag =
    String(payload.intakeStage ?? "").trim() === "quick"
      ? "[Stage 1: quick brief]\n"
      : ""
  const mergedNotes = (stageTag + baseNotes).trim()

  return omitUndefined({
    full_name: payload.fullName,
    email: payload.email,
    phone: payload.phone || null,
    intake_stage: payload.intakeStage || null,
    engagement_shape: payload.intakeContext || null,
    company_brand: payload.company || null,
    selected_session_id: payload.sessionId,
    selected_session_name: payload.sessionName,
    selected_session_price_cents: payload.sessionPriceCents,
    selected_session_price_label: payload.sessionPriceLabel,
    project_summary: payload.projectSummary,
    audience: payload.audience,
    core_features: payload.coreFeatures,
    platform_needed: payload.platform || null,
    desired_timeline: payload.timeline,
    budget_range: payload.budgetRange || null,
    reference_links: payload.referenceLinks || null,
    additional_notes: mergedNotes || null,
    status: "new",
    stripe_customer_email: payload.email,
  })
}

export function mapIntakePayloadToReducedLeadRow(payload) {
  return omitUndefined({
    full_name: payload.fullName,
    email: payload.email,
    company_brand: payload.company || null,
    selected_session_id: payload.sessionId,
    selected_session_name: payload.sessionName,
    selected_session_price_cents: payload.sessionPriceCents,
    selected_session_price_label: payload.sessionPriceLabel,
    project_summary: payload.projectSummary,
    audience: payload.audience,
    core_features: payload.coreFeatures,
    platform_needed: payload.platform || null,
    desired_timeline: payload.timeline,
    budget_range: payload.budgetRange || null,
    status: "new",
  })
}

export function mapIntakePayloadToMinimalLeadRow(payload) {
  return omitUndefined({
    full_name: payload.fullName,
    email: payload.email,
    company_brand: payload.company || null,
    project_summary: payload.projectSummary,
    platform_needed: payload.platform || null,
    budget_range: payload.budgetRange || null,
    status: "new",
  })
}

export function mapIntakePayloadToBareLeadRow(payload) {
  return omitUndefined({
    full_name: payload.fullName,
    email: payload.email,
    project_summary: payload.projectSummary,
    status: "new",
  })
}

export function buildIntakeInsertAttemptRows(payload) {
  const rows = []
  const seen = new Set()

  const add = (row) => {
    const clean = omitUndefined(row)
    const signature = JSON.stringify(Object.keys(clean).sort())

    if (seen.has(signature)) {
      return
    }

    seen.add(signature)
    rows.push(clean)
  }

  const full = mapIntakePayloadToLeadRow(payload)
  add(full)

  const withoutStripe = { ...full }
  delete withoutStripe.stripe_customer_email
  add(withoutStripe)

  add(mapIntakePayloadToReducedLeadRow(payload))
  add(mapIntakePayloadToMinimalLeadRow(payload))
  add(mapIntakePayloadToBareLeadRow(payload))

  return rows
}

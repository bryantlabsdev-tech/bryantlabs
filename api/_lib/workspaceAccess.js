export { sendWorkspaceAccessEmails } from "./email/flows.js"

export function readWorkspaceAccessPayload(body) {
  return {
    fullName: String(body.fullName ?? "").trim(),
    email: String(body.email ?? "").trim(),
    companyProject: String(body.companyProject ?? body.company ?? "").trim(),
    note: String(body.note ?? "").trim(),
    submittedAt: String(body.submittedAt ?? new Date().toISOString()).trim(),
    websiteUrl: String(body.website_url ?? body.websiteUrl ?? "").trim(),
    turnstileToken: String(body.turnstileToken ?? "").trim(),
    analyticsSessionId: String(body.analyticsSessionId ?? "").trim(),
    analyticsDisabled: Boolean(body.analyticsDisabled),
  }
}

export function buildWorkspaceAccessProjectSummary(payload) {
  const projectLine = payload.companyProject
    ? `Company / project: ${payload.companyProject}`
    : "Company / project: Not provided"
  const noteLine = payload.note ? `Request note:\n${payload.note}` : ""

  return ["[Client workspace access request]", projectLine, noteLine].filter(Boolean).join("\n\n")
}

export function mapWorkspaceAccessToIntakePayload(payload) {
  const projectSummary = buildWorkspaceAccessProjectSummary(payload)

  return {
    fullName: payload.fullName,
    email: payload.email,
    company: payload.companyProject,
    projectSummary,
    additionalNotes: payload.note || "Workspace access link request",
    intakeStage: "workspace_access",
    intakeContext: "Workspace access link request",
    sessionId: "workspace-access",
    sessionName: "Workspace access link",
    sessionPriceCents: 0,
    sessionPriceLabel: "—",
    planningSession: "Workspace access link",
    timeline: "Active engagement",
    budgetRange: "Existing client",
    platform: "Client portal",
    audience: "Existing Bryant Labs client",
    coreFeatures: "Workspace portal access",
    referenceLinks: "",
    phone: "",
    leadStatus: "new",
    submittedAt: payload.submittedAt,
  }
}

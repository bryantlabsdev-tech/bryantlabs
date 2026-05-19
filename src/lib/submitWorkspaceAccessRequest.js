import { getAnalyticsSessionId } from "./analytics"
import { isAnalyticsDisabledInStorage } from "./analytics/shouldTrack"

export class WorkspaceAccessRequestError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = "WorkspaceAccessRequestError"
    this.code = options.code
    this.cause = options.cause
  }
}

export async function submitWorkspaceAccessRequest({ formData, turnstileToken }) {
  const payload = {
    fullName: String(formData.get("fullName") ?? "").trim(),
    email: String(formData.get("email") ?? "").trim(),
    companyProject: String(formData.get("companyProject") ?? "").trim(),
    note: String(formData.get("note") ?? "").trim(),
    submittedAt: new Date().toISOString(),
    website_url: String(formData.get("website_url") ?? "").trim(),
    turnstileToken: String(turnstileToken ?? "").trim(),
    analyticsSessionId: getAnalyticsSessionId(),
    analyticsDisabled: isAnalyticsDisabledInStorage(),
  }

  const response = await fetch("/api/request-workspace-access", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  })

  const details = await response.json().catch(() => ({}))

  if (response.ok) {
    return { success: true }
  }

  throw new WorkspaceAccessRequestError(
    details.error ?? "We couldn’t send your request. Please try again.",
    {
      code: details.code,
      cause: details,
    },
  )
}

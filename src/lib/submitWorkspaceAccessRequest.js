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

const ERROR_MESSAGES = {
  turnstile_verification_failed:
    "Verification failed or expired. Complete the security check and submit again.",
  turnstile_failed:
    "Verification failed or expired. Complete the security check and submit again.",
  db_insert_failed:
    "We couldn’t save your request right now. Please try again or email projects@bryantlabs.dev.",
  config_missing:
    "This form is temporarily unavailable. Email projects@bryantlabs.dev with your company and project name.",
  rate_limited: "Too many attempts. Please wait a few minutes and try again.",
  validation_error: "Please fill in all required fields.",
  server_error: "Something went wrong on our side. Please try again shortly.",
}

function resolveErrorMessage(details, response) {
  if (details?.code && ERROR_MESSAGES[details.code]) {
    return ERROR_MESSAGES[details.code]
  }

  if (typeof details?.error === "string" && details.error.trim()) {
    return details.error
  }

  if (response.status === 502) {
    return ERROR_MESSAGES.db_insert_failed
  }

  if (response.status === 503) {
    return ERROR_MESSAGES.config_missing
  }

  return "We couldn’t send your request. Please try again."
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

  if (response.ok && details.success) {
    return {
      success: true,
      code: details.code ?? "submitted",
      warning: details.warning ?? null,
      customerConfirmationSent: details.customerConfirmationSent ?? null,
      internalNotificationSent: details.internalNotificationSent ?? null,
    }
  }

  throw new WorkspaceAccessRequestError(resolveErrorMessage(details, response), {
    code: details.code ?? (response.ok ? "unknown" : `http_${response.status}`),
    cause: details,
  })
}

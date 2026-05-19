import {
  mapWorkspaceAccessToLeadRow,
  readWorkspaceAccessPayload,
  sendWorkspaceAccessEmails,
} from "./_lib/workspaceAccess.js"
import { logMissingEnvForRoute, routeEnvRequirements } from "./_lib/envCheck.js"
import { logAppError } from "./_lib/logError.js"
import {
  checkIntakeRateLimit,
  getIntakeRateLimitKey,
} from "./_lib/rateLimit.js"
import {
  extractIntakeInsertFailureHint,
  getServerSupabaseClient,
  serializeSupabaseInsertError,
  stripUndefinedDeep,
  trackServerSiteEvent,
} from "./_lib/supabaseServer.js"
import { getRequestIp, verifyTurnstileToken } from "./_lib/turnstile.js"

const TURNSTILE_FAILURE_MESSAGE =
  "We couldn’t verify the submission. Please try again."
const RATE_LIMIT_MESSAGE =
  "Too many attempts. Please wait a few minutes and try again."
const SAVE_FAILURE_MESSAGE =
  "We couldn’t save your request. Please try again or email projects@bryantlabs.dev."

function getRequestUserAgent(req) {
  return String(req.headers["user-agent"] ?? "").slice(0, 512)
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

async function safeLogAppError(entry) {
  try {
    await logAppError(entry)
  } catch (logFailure) {
    console.error("[Bryant Labs] request-workspace-access logAppError failed", logFailure)
  }
}

async function insertWorkspaceAccessLead(payload) {
  const supabase = getServerSupabaseClient()

  if (!supabase) {
    return {
      ok: false,
      error: new Error("Supabase is not configured."),
    }
  }

  const primary = stripUndefinedDeep(mapWorkspaceAccessToLeadRow(payload))
  const fallbacks = [
    primary,
    stripUndefinedDeep({
      full_name: primary.full_name,
      email: primary.email,
      company_brand: primary.company_brand,
      project_summary: primary.project_summary,
      status: primary.status,
    }),
    stripUndefinedDeep({
      full_name: primary.full_name,
      email: primary.email,
      project_summary: primary.project_summary,
      status: primary.status,
    }),
  ]

  let lastError = null

  for (const row of fallbacks) {
    const { error } = await supabase.from("consultation_leads").insert([row])

    if (!error) {
      return { ok: true, error: null }
    }

    lastError = error
  }

  return { ok: false, error: lastError }
}

async function handleRequestWorkspaceAccess(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST")
    return res.status(405).json({ error: "Method not allowed" })
  }

  await logMissingEnvForRoute({
    source: "request-workspace-access",
    keys: routeEnvRequirements["request-workspace-access"],
    severity: "warn",
  })

  const body = req.body ?? {}
  const payload = readWorkspaceAccessPayload(body)
  const userAgent = getRequestUserAgent(req)

  const analyticsContext = {
    sessionId: payload.analyticsSessionId,
    userAgent,
    email: payload.email,
    analyticsDisabled: payload.analyticsDisabled,
  }

  if (payload.websiteUrl) {
    await trackServerSiteEvent({
      eventName: "workspace_access_blocked_honeypot",
      pagePath: "/client-login",
      metadata: { reason: "honeypot_filled" },
      ...analyticsContext,
    })

    return res.status(200).json({ success: true })
  }

  const rateLimitKey = getIntakeRateLimitKey(req, body)
  const rateLimit = checkIntakeRateLimit(rateLimitKey)

  if (!rateLimit.allowed) {
    await trackServerSiteEvent({
      eventName: "workspace_access_blocked_rate_limit",
      pagePath: "/client-login",
      metadata: { reason: "rate_limited" },
      ...analyticsContext,
    })

    return res.status(429).json({
      error: RATE_LIMIT_MESSAGE,
      code: "rate_limited",
    })
  }

  const turnstileResult = await verifyTurnstileToken(
    payload.turnstileToken,
    getRequestIp(req),
  )

  if (!turnstileResult.success) {
    await trackServerSiteEvent({
      eventName: "workspace_access_blocked_turnstile",
      pagePath: "/client-login",
      metadata: { reason: "turnstile_failed" },
      ...analyticsContext,
    })

    return res.status(400).json({
      error: TURNSTILE_FAILURE_MESSAGE,
      code: "turnstile_failed",
    })
  }

  const missingFields = []

  if (!payload.fullName) {
    missingFields.push("fullName")
  }

  if (!payload.email) {
    missingFields.push("email")
  } else if (!isValidEmail(payload.email)) {
    return res.status(400).json({
      error: "Enter a valid email address.",
      code: "invalid_email",
    })
  }

  if (!payload.companyProject) {
    missingFields.push("companyProject")
  }

  if (missingFields.length > 0) {
    return res.status(400).json({
      error: "Please fill in all required fields.",
      missingFields,
    })
  }

  const insertResult = await insertWorkspaceAccessLead(payload)

  if (!insertResult.ok) {
    const supabaseErr = serializeSupabaseInsertError(insertResult.error)
    const failureHint = extractIntakeInsertFailureHint(insertResult.error)

    await safeLogAppError({
      source: "request-workspace-access",
      message: "Workspace access lead insert failed.",
      details: {
        reason: "supabase_insert_failed",
        supabase: supabaseErr,
        failureHint,
        email: payload.email,
      },
    })

    return res.status(502).json({
      error: SAVE_FAILURE_MESSAGE,
      code: "save_failed",
    })
  }

  try {
    const emailResult = await sendWorkspaceAccessEmails(payload)

    await trackServerSiteEvent({
      eventName: "workspace_access_submitted",
      pagePath: "/client-login",
      metadata: {
        companyProject: payload.companyProject,
        customerConfirmationSent: emailResult.customerConfirmationSent,
        internalNotificationSent: emailResult.internalNotificationSent,
      },
      ...analyticsContext,
    })

    return res.status(200).json({
      success: true,
      customerConfirmationSent: emailResult.customerConfirmationSent,
      internalNotificationSent: emailResult.internalNotificationSent,
    })
  } catch (error) {
    await safeLogAppError({
      source: "request-workspace-access",
      message: "Workspace access email dispatch failed after lead save.",
      details: {
        reason: "smtp_dispatch_failed",
        error: error?.message ?? String(error),
        email: payload.email,
      },
    })

    await trackServerSiteEvent({
      eventName: "workspace_access_submitted",
      pagePath: "/client-login",
      metadata: { emailDispatchFailed: true },
      ...analyticsContext,
    })

    return res.status(200).json({
      success: true,
      customerConfirmationSent: false,
      internalNotificationSent: false,
    })
  }
}

export default async function handler(req, res) {
  try {
    return await handleRequestWorkspaceAccess(req, res)
  } catch (fatal) {
    console.error("[Bryant Labs] request-workspace-access unhandled exception", fatal)

    await safeLogAppError({
      source: "request-workspace-access",
      message: "request-workspace-access unhandled exception.",
      details: {
        reason: "unhandled",
        message: fatal?.message ?? String(fatal),
      },
    })

    if (!res.headersSent) {
      return res.status(500).json({
        error: SAVE_FAILURE_MESSAGE,
        code: "server_error",
      })
    }
  }
}

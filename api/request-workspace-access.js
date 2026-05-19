import {
  mapWorkspaceAccessToIntakePayload,
  readWorkspaceAccessPayload,
  sendWorkspaceAccessEmails,
} from "./_lib/workspaceAccess.js"
import {
  getMissingEnvKeys,
  getTransactionalEmailMissingKeys,
  routeEnvRequirements,
} from "./_lib/envCheck.js"
import { getEmailConfig } from "./_lib/email/config.js"
import { logAppError } from "./_lib/logError.js"
import {
  checkIntakeRateLimit,
  getIntakeRateLimitKey,
} from "./_lib/rateLimit.js"
import {
  extractIntakeInsertFailureHint,
  insertIntakeConsultationLead,
  serializeSupabaseInsertError,
  trackServerSiteEvent,
} from "./_lib/supabaseServer.js"
import { getRequestIp, verifyTurnstileToken } from "./_lib/turnstile.js"
import { logWorkspaceAccess, logWorkspaceAccessError } from "./_lib/workspaceAccessLog.js"

const TURNSTILE_FAILURE_MESSAGE =
  "Verification failed. Please complete the security check and try again."
const RATE_LIMIT_MESSAGE =
  "Too many attempts. Please wait a few minutes and try again."
const SAVE_FAILURE_MESSAGE =
  "We couldn’t save your request. Please try again or email projects@bryantlabs.dev."
const CONFIG_FAILURE_MESSAGE =
  "This form is temporarily unavailable. Please email projects@bryantlabs.dev."

function isProductionRuntime() {
  const nodeEnv = String(process.env.NODE_ENV ?? "").toLowerCase()
  const vercelEnv = String(process.env.VERCEL_ENV ?? "").toLowerCase()
  return nodeEnv === "production" || vercelEnv === "production"
}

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
    logWorkspaceAccessError("log_app_error_failed", {
      error: logFailure?.message ?? String(logFailure),
    })
  }
}

function getConfigStatus() {
  const required = routeEnvRequirements["request-workspace-access"]
  const missing = getMissingEnvKeys(required)
  const criticalMissing = getMissingEnvKeys(["SUPABASE_URL", "SUPABASE_ANON_KEY"])

  return {
    missing,
    criticalMissing,
    hasEmail: getEmailConfig().isConfigured,
    hasTurnstileSecret: Boolean(String(process.env.TURNSTILE_SECRET_KEY ?? "").trim()),
    hasFrontendTurnstileSiteKey: Boolean(
      String(process.env.VITE_TURNSTILE_SITE_KEY ?? "").trim(),
    ),
  }
}

async function handleRequestWorkspaceAccess(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST")
    return res.status(405).json({
      error: "Method not allowed",
      code: "method_not_allowed",
    })
  }

  const config = getConfigStatus()
  logWorkspaceAccess("request_start", {
    configMissing: config.missing,
    criticalMissing: config.criticalMissing,
    hasTurnstileSecret: config.hasTurnstileSecret,
    isProduction: isProductionRuntime(),
  })

  if (config.criticalMissing.length > 0) {
    logWorkspaceAccessError("config_missing", { missing: config.criticalMissing })
    await safeLogAppError({
      source: "request-workspace-access",
      severity: "error",
      message: "Workspace access route missing critical Supabase configuration.",
      details: { missing: config.criticalMissing },
    })

    return res.status(503).json({
      error: CONFIG_FAILURE_MESSAGE,
      code: "config_missing",
      missing: config.criticalMissing,
    })
  }

  if (isProductionRuntime() && !config.hasTurnstileSecret) {
    logWorkspaceAccessError("config_missing", { missing: ["TURNSTILE_SECRET_KEY"] })
    return res.status(503).json({
      error: CONFIG_FAILURE_MESSAGE,
      code: "config_missing",
      missing: ["TURNSTILE_SECRET_KEY"],
    })
  }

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
    logWorkspaceAccess("honeypot_triggered", analyticsContext)
    await trackServerSiteEvent({
      eventName: "workspace_access_blocked_honeypot",
      pagePath: "/client-login",
      metadata: { reason: "honeypot_filled" },
      ...analyticsContext,
    })

    return res.status(200).json({ success: true, code: "honeypot_ok" })
  }

  const rateLimitKey = getIntakeRateLimitKey(req, body)
  const rateLimit = checkIntakeRateLimit(rateLimitKey)

  if (!rateLimit.allowed) {
    logWorkspaceAccess("rate_limited", { retryAfterMs: rateLimit.retryAfterMs })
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

  logWorkspaceAccess("turnstile_verify_start", {
    hasToken: Boolean(payload.turnstileToken),
    skippedCheck: !config.hasTurnstileSecret && !isProductionRuntime(),
  })

  const turnstileResult = await verifyTurnstileToken(
    payload.turnstileToken,
    getRequestIp(req),
  )

  logWorkspaceAccess("turnstile_verify_result", {
    success: turnstileResult.success,
    skipped: Boolean(turnstileResult.skipped),
    error: turnstileResult.error ?? null,
    errorCodes: turnstileResult.errorCodes ?? null,
  })

  if (!turnstileResult.success) {
    await trackServerSiteEvent({
      eventName: "workspace_access_blocked_turnstile",
      pagePath: "/client-login",
      metadata: {
        reason: "turnstile_failed",
        error: turnstileResult.error ?? null,
        errorCodes: turnstileResult.errorCodes ?? null,
      },
      ...analyticsContext,
    })

    return res.status(400).json({
      error: TURNSTILE_FAILURE_MESSAGE,
      code: "turnstile_verification_failed",
      ...(turnstileResult.error ? { detail: turnstileResult.error } : {}),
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
      code: "validation_error",
      field: "email",
    })
  }

  if (!payload.companyProject) {
    missingFields.push("companyProject")
  }

  if (missingFields.length > 0) {
    logWorkspaceAccess("validation_failed", { missingFields })
    return res.status(400).json({
      error: "Please fill in all required fields.",
      code: "validation_error",
      missingFields,
    })
  }

  const intakePayload = mapWorkspaceAccessToIntakePayload(payload)

  logWorkspaceAccess("db_insert_start", {
    intakeStage: intakePayload.intakeStage,
    sessionId: intakePayload.sessionId,
  })

  const insertResult = await insertIntakeConsultationLead(intakePayload)

  if (!insertResult.ok) {
    const supabaseErr = serializeSupabaseInsertError(insertResult.error)
    const failureHint = extractIntakeInsertFailureHint(insertResult.error)

    logWorkspaceAccessError("db_insert_failed", {
      supabase: supabaseErr,
      failureHint,
      attemptCount: insertResult.attemptLog?.length ?? 0,
    })

    await safeLogAppError({
      source: "request-workspace-access",
      message: "Workspace access lead insert failed.",
      details: {
        reason: "db_insert_failed",
        supabase: supabaseErr,
        failureHint,
        attemptLog: insertResult.attemptLog,
        email: payload.email,
      },
    })

    return res.status(502).json({
      error: SAVE_FAILURE_MESSAGE,
      code: "db_insert_failed",
    })
  }

  logWorkspaceAccess("db_insert_ok", {
    attemptIndex: insertResult.attemptIndex,
    attemptKeys: insertResult.attemptKeys,
  })

  if (!config.hasEmail) {
    logWorkspaceAccessError("config_missing", {
      missing: getTransactionalEmailMissingKeys(),
    })
    await trackServerSiteEvent({
      eventName: "workspace_access_submitted",
      pagePath: "/client-login",
      metadata: { saved: true, emailSkipped: true },
      ...analyticsContext,
    })

    return res.status(200).json({
      success: true,
      code: "submitted",
      customerConfirmationSent: false,
      internalNotificationSent: false,
      warning: "email_not_configured",
    })
  }

  let emailResult

  try {
    emailResult = await sendWorkspaceAccessEmails(payload)
  } catch (error) {
    logWorkspaceAccessError("email_send_failed", {
      error: error?.message ?? String(error),
      code: error?.code ?? null,
    })

    await safeLogAppError({
      source: "request-workspace-access",
      message: "Workspace access email dispatch failed after lead save.",
      details: {
        reason: "email_send_failed",
        error: error?.message ?? String(error),
        email: payload.email,
      },
    })

    await trackServerSiteEvent({
      eventName: "workspace_access_submitted",
      pagePath: "/client-login",
      metadata: { saved: true, emailDispatchFailed: true },
      ...analyticsContext,
    })

    return res.status(200).json({
      success: true,
      code: "submitted",
      customerConfirmationSent: false,
      internalNotificationSent: false,
      warning: "email_send_failed",
    })
  }

  const emailsOk =
    emailResult.customerConfirmationSent && emailResult.internalNotificationSent

  logWorkspaceAccess("request_complete", {
    customerConfirmationSent: emailResult.customerConfirmationSent,
    internalNotificationSent: emailResult.internalNotificationSent,
    emailsOk,
  })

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

  if (!emailsOk) {
    await safeLogAppError({
      source: "request-workspace-access",
      severity: "warn",
      message: "Workspace access saved but one or more emails failed.",
      details: {
        reason: "email_send_failed",
        emailErrors: emailResult.emailErrors,
        customerConfirmationSent: emailResult.customerConfirmationSent,
        internalNotificationSent: emailResult.internalNotificationSent,
      },
    })
  }

  return res.status(200).json({
    success: true,
    code: emailsOk ? "submitted" : "submitted",
    customerConfirmationSent: emailResult.customerConfirmationSent,
    internalNotificationSent: emailResult.internalNotificationSent,
    ...(!emailsOk ? { warning: "email_send_failed" } : {}),
  })
}

export default async function handler(req, res) {
  try {
    return await handleRequestWorkspaceAccess(req, res)
  } catch (fatal) {
    logWorkspaceAccessError("unhandled_exception", {
      message: fatal?.message ?? String(fatal),
    })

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

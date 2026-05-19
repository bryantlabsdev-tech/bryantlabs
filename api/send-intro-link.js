import { createClient } from "@supabase/supabase-js"
import { sendIntroLinkEmail } from "./_lib/email/flows.js"
import { getEmailConfig } from "./_lib/email/config.js"
import { verifyEmailTransport } from "./_lib/email/send.js"
import { getServerAdminEmail, isServerApprovedAdminEmail } from "./_lib/adminIdentity.js"
import { logMissingEnvForRoute, routeEnvRequirements } from "./_lib/envCheck.js"
import { logAppError } from "./_lib/logError.js"

const isDevelopment = process.env.NODE_ENV !== "production"

function getApprovedAdminEmail() {
  return getServerAdminEmail()
}

function getSupabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY,
  }
}

function readAccessToken(req) {
  const authHeader = String(req.headers.authorization ?? "")

  if (!authHeader.startsWith("Bearer ")) {
    return ""
  }

  return authHeader.slice(7).trim()
}

function readPayload(body) {
  const fullName = String(body.fullName ?? body.name ?? "").trim()
  const email = String(body.email ?? "").trim()
  const leadId = String(body.leadId ?? body.lead_id ?? "").trim()

  return {
    leadId,
    fullName,
    email,
  }
}

function serializeError(error) {
  if (!error) {
    return { message: "Unknown error" }
  }

  const plain = {
    name: String(error.name ?? "Error"),
    message: String(error.message ?? error),
    code: error.code != null ? String(error.code) : undefined,
    status: error.status != null ? Number(error.status) : undefined,
    stack: typeof error.stack === "string" ? error.stack : undefined,
  }

  return Object.fromEntries(
    Object.entries(plain).filter(([, value]) => value !== undefined),
  )
}

function devErrorPayload(error) {
  return isDevelopment ? { debug: serializeError(error) } : {}
}

function respondJson(res, status, payload) {
  try {
    res.setHeader("Content-Type", "application/json; charset=utf-8")
    return res.status(status).json(payload)
  } catch (responseError) {
    console.error("[Bryant Labs] send-intro-link failed to send JSON response", {
      status,
      payload,
      responseError: serializeError(responseError),
    })
    return res.status(500).end(
      JSON.stringify({
        error: "Internal server error",
      }),
    )
  }
}

function readRequestBody(req) {
  if (req.body == null) {
    return {}
  }

  if (typeof req.body === "string") {
    return JSON.parse(req.body)
  }

  if (typeof req.body === "object") {
    return req.body
  }

  return {}
}

function maskEmail(value) {
  const email = String(value ?? "").trim()
  const atIndex = email.indexOf("@")

  if (!email || atIndex < 1) {
    return email
  }

  return `${email.slice(0, 2)}***${email.slice(atIndex)}`
}

function validateIntroPayload(payload) {
  const missing = []

  if (!payload.email) {
    missing.push("email")
  }

  if (!payload.fullName) {
    missing.push("fullName")
  }

  if (!payload.leadId) {
    missing.push("leadId")
  }

  return missing
}

async function verifyAdminRequest(req) {
  const accessToken = readAccessToken(req)

  if (!accessToken) {
    await logAppError({
      source: "send-intro-link",
      severity: "warn",
      message: "Intro link request missing admin access token.",
      details: { reason: "missing_access_token" },
    })

    return { ok: false, status: 401, error: "Unauthorized" }
  }

  const { url, anonKey } = getSupabaseConfig()

  if (!url || !anonKey) {
    await logAppError({
      source: "send-intro-link",
      message: "Intro link auth environment is not configured.",
      details: { reason: "supabase_auth_env_missing" },
    })

    return { ok: false, status: 503, error: "Auth service is not configured." }
  }

  const adminEmail = getApprovedAdminEmail()

  if (!adminEmail) {
    await logAppError({
      source: "send-intro-link",
      message: "Approved admin email is not configured.",
      details: { reason: "admin_email_missing" },
    })

    return { ok: false, status: 503, error: "Admin access is not configured." }
  }

  let user

  try {
    const supabase = createClient(url, anonKey)
    const { data, error } = await supabase.auth.getUser(accessToken)

    user = data?.user ?? null

    if (error || !user?.email) {
      await logAppError({
        source: "send-intro-link",
        severity: "warn",
        message: "Intro link admin authentication failed.",
        details: {
          reason: "admin_auth_failed",
          error: error?.message ?? "missing_user_email",
        },
      })

      return { ok: false, status: 401, error: "Unauthorized" }
    }
  } catch (error) {
    await logAppError({
      source: "send-intro-link",
      message: "Intro link admin verification threw an unexpected error.",
      details: {
        reason: "admin_verification_exception",
        error: serializeError(error),
      },
    })

    return {
      ok: false,
      status: 503,
      error: "Admin verification service is temporarily unavailable.",
      details: devErrorPayload(error),
    }
  }

  if (!isServerApprovedAdminEmail(user?.email)) {
    await logAppError({
      source: "send-intro-link",
      severity: "warn",
      message: "Intro link request rejected for non-approved admin.",
      details: {
        reason: "admin_forbidden",
        adminEmail,
      },
    })

    return { ok: false, status: 403, error: "Forbidden" }
  }

  return { ok: true, user, details: {} }
}

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST")
      return respondJson(res, 405, { error: "Method not allowed" })
    }

    let rawBody = {}

    try {
      rawBody = readRequestBody(req)
    } catch (error) {
      console.error("[Bryant Labs] send-intro-link request body parse failed", {
        error: serializeError(error),
        bodyType: typeof req.body,
      })
      return respondJson(res, 400, {
        error: "Invalid JSON request body.",
        ...devErrorPayload(error),
      })
    }

    const payload = readPayload(rawBody)

    console.info("[Bryant Labs] send-intro-link request received", {
      leadId: payload.leadId || null,
      requestBodyKeys:
        rawBody && typeof rawBody === "object" ? Object.keys(rawBody) : [],
      requestBodyPreview: {
        leadId: payload.leadId || null,
        fullName: payload.fullName || null,
        email: maskEmail(payload.email),
      },
    })

    const authResult = await verifyAdminRequest(req)

    if (!authResult.ok) {
      return respondJson(res, authResult.status, {
        error: authResult.error,
        ...(authResult.details ?? {}),
      })
    }

    const missingEnv = await logMissingEnvForRoute({
      source: "send-intro-link",
      keys: routeEnvRequirements["send-intro-link"],
    })

    if (missingEnv.length > 0) {
      console.error("[Bryant Labs] send-intro-link missing required env vars", {
        missingEnv,
      })
    }

    const missingPayloadFields = validateIntroPayload(payload)

    if (missingPayloadFields.length > 0) {
      return respondJson(res, 400, {
        error: "Missing required lead fields.",
        missingFields: missingPayloadFields,
      })
    }

    const emailConfig = getEmailConfig()
    const calendlyIntroUrl = String(process.env.CALENDLY_INTRO_URL ?? "").trim()
    const missingCriticalEnv = []

    if (!emailConfig.isConfigured) {
      missingCriticalEnv.push(
        emailConfig.provider === "resend" ? "RESEND_API_KEY" : "EMAIL_USER/EMAIL_PASSWORD",
      )
    }

    if (!calendlyIntroUrl) {
      missingCriticalEnv.push("CALENDLY_INTRO_URL")
    }

    if (missingCriticalEnv.length > 0) {
      return respondJson(res, 503, {
        error: "Required intro-link email configuration is missing.",
        ...(isDevelopment ? { missingEnv: missingCriticalEnv } : {}),
      })
    }

    const transportCheck = await verifyEmailTransport()

    if (!transportCheck.ok) {
      await logAppError({
        source: "send-intro-link",
        message: "Email transport verification failed before intro link dispatch.",
        details: {
          reason: "email_transport_verify_failed",
          leadId: payload.leadId,
          email: payload.email,
          transportCheck,
        },
      })

      return respondJson(res, 503, {
        error: "Email service is temporarily unavailable.",
        ...devErrorPayload(transportCheck),
      })
    }

    console.info("[Bryant Labs] Intro link email dispatch started", {
      leadId: payload.leadId,
      recipient: maskEmail(payload.email),
      calendlyIntroUrl,
      adminEmail: authResult.user?.email ?? null,
      provider: emailConfig.provider,
    })

    const sendResult = await sendIntroLinkEmail(payload, calendlyIntroUrl)

    console.info("[Bryant Labs] Intro link email sent successfully", {
      leadId: payload.leadId,
      recipient: maskEmail(payload.email),
      calendlyIntroUrl,
      adminEmail: authResult.user?.email ?? null,
      provider: sendResult.provider,
      messageId: sendResult.messageId,
    })

    return respondJson(res, 200, {
      success: true,
      leadId: payload.leadId,
      introLinkSent: true,
    })
  } catch (error) {
    console.error("[Bryant Labs] send-intro-link unhandled failure", {
      error: serializeError(error),
      stack: error?.stack,
    })

    await logAppError({
      source: "send-intro-link",
      message: "Intro link email failed to send.",
      details: {
        reason: "send_intro_link_unhandled_exception",
        error: serializeError(error),
      },
    })

    return respondJson(res, 503, {
      error: "Intro call email could not be sent.",
      introLinkSent: false,
      ...devErrorPayload(error),
    })
  }
}

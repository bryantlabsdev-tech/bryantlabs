import crypto from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import nodemailer from "nodemailer"
import { getServerAdminEmail, isServerApprovedAdminEmail } from "./_lib/adminIdentity.js"
import { logAppError } from "./_lib/logError.js"

const smtpHost = "mail.privateemail.com"
const smtpPort = 587
const emailSubject = "Your BryantLabs Client Portal Access"
const isDevelopment = process.env.NODE_ENV !== "production"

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
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  return res.status(status).json(payload)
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

function readAccessToken(req) {
  const authHeader = String(req.headers.authorization ?? "")
  if (!authHeader.startsWith("Bearer ")) {
    return ""
  }
  return authHeader.slice(7).trim()
}

function getAuthSupabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY,
  }
}

function getServiceSupabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
    serviceRoleKey:
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SECRET_KEY ||
      process.env.SUPABASE_SERVICE_KEY,
  }
}

function createSmtpTransport() {
  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  })
}

function generatePortalToken(length = 32) {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  const bytes = crypto.randomBytes(length)
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")
}

function normalizeBaseUrl(value) {
  const raw = String(value ?? "").trim()
  if (!raw) {
    return ""
  }

  return raw.replace(/\/+$/, "")
}

function inferBaseUrlFromRequest(req) {
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").trim()
  if (!host) {
    return ""
  }
  const proto = String(req.headers["x-forwarded-proto"] || "https").trim() || "https"
  return normalizeBaseUrl(`${proto}://${host}`)
}

function getPortalBaseUrl(req) {
  return (
    normalizeBaseUrl(process.env.APP_PUBLIC_URL) ||
    normalizeBaseUrl(process.env.CLIENT_PORTAL_BASE_URL) ||
    normalizeBaseUrl(process.env.BRYANTLABS_BASE_URL) ||
    inferBaseUrlFromRequest(req) ||
    "https://bryantlabs.dev"
  )
}

function buildPortalEmailText({ fullName, portalUrl }) {
  const greeting = fullName || "there"
  return `Hi ${greeting},

Your BryantLabs workspace is now available.

Use your secure portal link:
${portalUrl}

Inside your workspace you can review project updates, milestone progress, payment tracking, and next actions as we coordinate delivery.

If you need support or onboarding assistance, reply to this email and our team will help.

— Bryant Labs
projects@bryantlabs.dev`
}

function buildPortalEmailHtml({ fullName, portalUrl }) {
  const greeting = String(fullName || "there")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
  const safePortalUrl = String(portalUrl)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")

  return `
    <div style="font-family:Inter,Segoe UI,sans-serif;line-height:1.65;color:#111827;max-width:640px;">
      <p style="margin:0 0 16px;">Hi ${greeting},</p>
      <p style="margin:0 0 16px;">Your BryantLabs workspace is now available.</p>
      <p style="margin:0 0 16px;">
        Use your secure portal link:<br />
        <a href="${safePortalUrl}">${safePortalUrl}</a>
      </p>
      <p style="margin:0 0 16px;">
        Inside your workspace you can review project updates, milestone progress, payment tracking, and next actions as we coordinate delivery.
      </p>
      <p style="margin:0 0 16px;">
        If you need support or onboarding assistance, reply to this email and our team will help.
      </p>
      <p style="margin:0;">— Bryant Labs<br />projects@bryantlabs.dev</p>
    </div>
  `
}

async function verifyAdminRequest(req) {
  const accessToken = readAccessToken(req)
  if (!accessToken) {
    return { ok: false, status: 401, error: "Unauthorized" }
  }

  const { url, anonKey } = getAuthSupabaseConfig()
  const approvedAdminEmail = getServerAdminEmail()
  if (!url || !anonKey || !approvedAdminEmail) {
    return { ok: false, status: 503, error: "Admin verification is not configured." }
  }

  try {
    const supabase = createClient(url, anonKey)
    const { data, error } = await supabase.auth.getUser(accessToken)
    const user = data?.user ?? null

    if (error || !user?.email) {
      return { ok: false, status: 401, error: "Unauthorized" }
    }

    if (!isServerApprovedAdminEmail(user.email)) {
      return { ok: false, status: 403, error: "Forbidden" }
    }

    return { ok: true, user }
  } catch (error) {
    return {
      ok: false,
      status: 503,
      error: "Admin verification service is temporarily unavailable.",
      details: devErrorPayload(error),
    }
  }
}

export default async function handler(req, res) {
  try {
    if (req.method !== "POST") {
      res.setHeader("Allow", "POST")
      return respondJson(res, 405, { error: "Method not allowed" })
    }

    const auth = await verifyAdminRequest(req)
    if (!auth.ok) {
      return respondJson(res, auth.status, {
        error: auth.error,
        ...(auth.details ?? {}),
      })
    }

    const body = readRequestBody(req)
    const leadId = String(body.leadId ?? body.lead_id ?? "").trim()
    if (!leadId) {
      return respondJson(res, 400, { error: "Missing leadId." })
    }

    const emailUser = String(process.env.EMAIL_USER ?? "").trim()
    const emailPassword = String(process.env.EMAIL_PASSWORD ?? "").trim()
    const { url, serviceRoleKey } = getServiceSupabaseConfig()
    if (!emailUser || !emailPassword || !url || !serviceRoleKey) {
      return respondJson(res, 503, {
        error: "Portal email service is not configured.",
      })
    }

    const supabase = createClient(url, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: lead, error: leadError } = await supabase
      .from("consultation_leads")
      .select("id, full_name, email, portal_enabled, portal_token")
      .eq("id", leadId)
      .maybeSingle()

    if (leadError) {
      console.error("[Bryant Labs] send-client-portal-link lead query failed", {
        leadId,
        error: serializeError(leadError),
      })
      return respondJson(res, 500, { error: "Could not load lead details." })
    }

    if (!lead) {
      return respondJson(res, 404, { error: "Lead not found." })
    }

    const clientEmail = String(lead.email ?? "").trim()
    if (!clientEmail) {
      return respondJson(res, 400, { error: "Lead is missing an email address." })
    }

    const token = String(lead.portal_token ?? "").trim() || generatePortalToken()
    const portalEnabled = Boolean(lead.portal_enabled)
    if (!portalEnabled || !lead.portal_token) {
      const now = new Date().toISOString()
      const { error: updateError } = await supabase
        .from("consultation_leads")
        .update({
          portal_enabled: true,
          portal_token: token,
          updated_at: now,
        })
        .eq("id", lead.id)

      if (updateError) {
        console.error("[Bryant Labs] send-client-portal-link portal enable failed", {
          leadId,
          error: serializeError(updateError),
        })
        return respondJson(res, 500, { error: "Could not enable client portal access." })
      }
    }

    const portalBaseUrl = getPortalBaseUrl(req)
    const portalUrl = `${portalBaseUrl}/portal/${token}`

    const transport = createSmtpTransport()
    await transport.verify()
    await transport.sendMail({
      from: `Bryant Labs <${emailUser}>`,
      replyTo: emailUser,
      to: clientEmail,
      subject: emailSubject,
      text: buildPortalEmailText({
        fullName: lead.full_name,
        portalUrl,
      }),
      html: buildPortalEmailHtml({
        fullName: lead.full_name,
        portalUrl,
      }),
    })

    const activityNow = new Date().toISOString()
    const { error: activityError } = await supabase.from("lead_activities").insert([
      {
        lead_id: lead.id,
        event_type: "client_portal_link_sent",
        summary: "Client portal link sent",
        metadata: {
          timestamp: activityNow,
          recipient_email: clientEmail,
          sender_admin_email: auth.user?.email ?? null,
        },
      },
    ])

    if (activityError) {
      console.warn("[Bryant Labs] send-client-portal-link activity insert failed", {
        leadId,
        error: serializeError(activityError),
      })
    }

    console.info("[Bryant Labs] send-client-portal-link success", {
      leadId,
      recipient: clientEmail,
      sender: auth.user?.email ?? null,
      portalEnabled: true,
      tokenPrefix: token.slice(0, 8),
    })

    return respondJson(res, 200, {
      success: true,
      leadId: lead.id,
      portalEnabled: true,
      portalToken: token,
      portalUrl,
    })
  } catch (error) {
    console.error("[Bryant Labs] send-client-portal-link unhandled failure", {
      error: serializeError(error),
    })

    await logAppError({
      source: "send-client-portal-link",
      message: "send-client-portal-link failed.",
      details: {
        reason: "unhandled",
        error: serializeError(error),
      },
    })

    return respondJson(res, 503, {
      error: "Client portal email could not be sent.",
      ...devErrorPayload(error),
    })
  }
}

import { createClient } from "@supabase/supabase-js"
import { buildTestEmail } from "./_lib/email/templates.js"
import { getEmailConfig } from "./_lib/email/config.js"
import { sendTransactionalEmail, verifyEmailTransport } from "./_lib/email/send.js"
import { getServerAdminEmail, isServerApprovedAdminEmail } from "./_lib/adminIdentity.js"
import { getTransactionalEmailMissingKeys } from "./_lib/envCheck.js"

function readAccessToken(req) {
  const authHeader = String(req.headers.authorization ?? "")

  if (!authHeader.startsWith("Bearer ")) {
    return ""
  }

  return authHeader.slice(7).trim()
}

async function verifyAdminRequest(req) {
  const accessToken = readAccessToken(req)

  if (!accessToken) {
    return { ok: false, status: 401, error: "Unauthorized" }
  }

  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  const approvedAdminEmail = getServerAdminEmail()

  if (!url || !anonKey || !approvedAdminEmail) {
    return { ok: false, status: 503, error: "Admin verification is not configured." }
  }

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
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST")
    return res.status(405).json({ error: "Method not allowed", code: "method_not_allowed" })
  }

  const auth = await verifyAdminRequest(req)

  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error, code: "unauthorized" })
  }

  const emailConfig = getEmailConfig()
  const missingEmail = getTransactionalEmailMissingKeys()

  if (missingEmail.length > 0) {
    return res.status(503).json({
      error: "Email service is not configured.",
      code: "config_missing",
      missing: missingEmail,
    })
  }

  const body = req.body ?? {}
  const to = String(body.to ?? auth.user.email ?? emailConfig.replyToDefault).trim()
  const template = buildTestEmail({
    recipientEmail: to,
    provider: emailConfig.provider,
  })

  const transportCheck = await verifyEmailTransport()

  if (!transportCheck.ok) {
    return res.status(503).json({
      error: "Email transport verification failed.",
      code: "email_transport_failed",
      transportCheck,
    })
  }

  try {
    const result = await sendTransactionalEmail({
      to,
      subject: template.subject,
      html: template.html,
      text: template.text,
      replyTo: emailConfig.replyToDefault,
      category: "email_test",
      tags: [{ name: "flow", value: "admin_test" }],
    })

    return res.status(200).json({
      success: true,
      provider: result.provider,
      messageId: result.messageId,
      to,
    })
  } catch (error) {
    return res.status(502).json({
      error: error?.message || "Test email could not be sent.",
      code: error?.code || "email_send_failed",
    })
  }
}

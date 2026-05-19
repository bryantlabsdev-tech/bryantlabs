import { randomUUID } from "node:crypto"
import { extractEmailAddress, getEmailConfig } from "./config.js"
import { htmlToPlainText } from "./html.js"
import { logEmailError, logEmailEvent } from "./logger.js"
import { sendViaResend } from "./providers/resend.js"
import { sendViaSmtp } from "./providers/smtp.js"

const RETRY_DELAY_MS = 600

function sleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function shouldRetry(error) {
  const status = Number(error?.status ?? 0)

  if (status >= 500) {
    return true
  }

  const message = String(error?.message ?? "").toLowerCase()

  return (
    message.includes("timeout") ||
    message.includes("econnreset") ||
    message.includes("etimedout") ||
    message.includes("network") ||
    message.includes("temporarily")
  )
}

function buildDeliverabilityHeaders({ category, messageRef }) {
  const replyTo = getEmailConfig().replyToDefault

  return {
    "X-Entity-Ref-ID": messageRef,
    "X-Transaction-Category": category,
    "List-Unsubscribe": `<mailto:${replyTo}?subject=unsubscribe>`,
  }
}

async function dispatch(message, provider) {
  if (provider === "resend") {
    return sendViaResend(message)
  }

  return sendViaSmtp(message)
}

/**
 * @param {object} options
 * @param {string} options.to
 * @param {string} options.subject
 * @param {string} options.html
 * @param {string} [options.text]
 * @param {string} [options.replyTo]
 * @param {string} [options.category]
 * @param {Array<{name:string,value:string}>} [options.tags]
 */
export async function sendTransactionalEmail({
  to,
  subject,
  html,
  text,
  replyTo,
  category = "transactional",
  tags = [],
}) {
  const config = getEmailConfig()

  if (!config.isConfigured) {
    const error = new Error("Email service is not configured.")
    error.code = "config_missing"
    throw error
  }

  const recipient = String(to ?? "").trim()

  if (!recipient) {
    throw new Error("Email recipient is required.")
  }

  const messageRef = randomUUID()
  const plainText = String(text ?? "").trim() || htmlToPlainText(html)
  const resolvedReplyTo = String(replyTo ?? "").trim() || config.replyToDefault

  const message = {
    from: config.from,
    to: recipient,
    replyTo: resolvedReplyTo,
    subject: String(subject ?? "").trim(),
    html,
    text: plainText,
    headers: buildDeliverabilityHeaders({ category, messageRef }),
    tags: [{ name: "category", value: category }, ...tags],
  }

  logEmailEvent("send_start", {
    provider: config.provider,
    category,
    subject: message.subject,
    to: recipient,
    replyTo: resolvedReplyTo,
    messageRef,
  })

  let lastError = null

  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const result = await dispatch(message, config.provider)

      logEmailEvent("send_success", {
        provider: result.provider,
        category,
        attempt,
        messageRef,
        messageId: result.messageId,
        to: recipient,
      })

      return {
        success: true,
        provider: result.provider,
        messageId: result.messageId,
        attempt,
        messageRef,
      }
    } catch (error) {
      lastError = error

      logEmailError("send_failed", {
        provider: config.provider,
        category,
        attempt,
        messageRef,
        to: recipient,
        error: error?.message ?? String(error),
        status: error?.status ?? null,
        willRetry: attempt === 1 && shouldRetry(error),
      })

      if (attempt === 1 && shouldRetry(error)) {
        await sleep(RETRY_DELAY_MS)
        continue
      }

      break
    }
  }

  const failure = new Error(lastError?.message || "Email could not be sent.")
  failure.code = "email_send_failed"
  failure.cause = lastError
  throw failure
}

export async function verifyEmailTransport() {
  const config = getEmailConfig()

  if (!config.isConfigured) {
    return { ok: false, reason: "not_configured" }
  }

  if (config.provider === "resend") {
    return { ok: true, provider: "resend", verified: "api_key_present" }
  }

  try {
    const transporter = (await import("./providers/smtp.js")).createSmtpTransport()
    await transporter.verify()
    return { ok: true, provider: "smtp", verified: "smtp_connection" }
  } catch (error) {
    return {
      ok: false,
      provider: "smtp",
      reason: error?.message ?? String(error),
    }
  }
}

export function getTransactionalFromAddress() {
  return getEmailConfig().from
}

export function getDefaultReplyToAddress() {
  return getEmailConfig().replyToDefault
}

export function getInboxAddress() {
  return extractEmailAddress(getEmailConfig().from)
}

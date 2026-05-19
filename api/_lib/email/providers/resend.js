import { getEmailConfig } from "../config.js"

const RESEND_API_URL = "https://api.resend.com/emails"

export async function sendViaResend(message) {
  const { resend } = getEmailConfig()

  if (!resend.configured) {
    throw new Error("Resend is not configured.")
  }

  const body = {
    from: message.from,
    to: [message.to],
    subject: message.subject,
    html: message.html,
    text: message.text,
    reply_to: message.replyTo,
    headers: message.headers,
  }

  if (message.tags?.length) {
    body.tags = message.tags
  }

  const response = await fetch(RESEND_API_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resend.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const error = new Error(payload?.message || `Resend HTTP ${response.status}`)
    error.status = response.status
    error.providerResponse = payload
    throw error
  }

  return {
    provider: "resend",
    messageId: payload?.id ?? null,
    response: payload,
    accepted: [message.to],
    rejected: [],
  }
}

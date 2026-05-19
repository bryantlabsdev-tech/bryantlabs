import nodemailer from "nodemailer"
import { getEmailConfig } from "../config.js"

export function createSmtpTransport() {
  const { smtp } = getEmailConfig()

  if (!smtp.configured) {
    throw new Error("SMTP is not configured.")
  }

  return nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: false,
    auth: {
      user: smtp.user,
      pass: smtp.password,
    },
  })
}

export async function sendViaSmtp(message) {
  const transporter = createSmtpTransport()

  const info = await transporter.sendMail({
    from: message.from,
    to: message.to,
    replyTo: message.replyTo,
    subject: message.subject,
    html: message.html,
    text: message.text,
    headers: message.headers,
  })

  return {
    provider: "smtp",
    messageId: info.messageId ?? null,
    response: info.response ?? null,
    accepted: info.accepted ?? [],
    rejected: info.rejected ?? [],
  }
}

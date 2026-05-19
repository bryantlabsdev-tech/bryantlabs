const DEFAULT_FROM_ADDRESS = "projects@bryantlabs.dev"
const DEFAULT_SENDER_NAME = "Bryant Labs"
const SMTP_HOST = "mail.privateemail.com"
const SMTP_PORT = 587

function trim(value) {
  return String(value ?? "").trim()
}

export function formatFromAddress(emailOrFrom) {
  const value = trim(emailOrFrom)

  if (!value) {
    return `${DEFAULT_SENDER_NAME} <${DEFAULT_FROM_ADDRESS}>`
  }

  if (value.includes("<") && value.includes(">")) {
    return value
  }

  return `${DEFAULT_SENDER_NAME} <${value}>`
}

export function extractEmailAddress(fromFormatted) {
  const match = String(fromFormatted).match(/<([^>]+)>/)
  return match?.[1] ? trim(match[1]) : trim(fromFormatted)
}

function resolveProvider() {
  const explicit = trim(process.env.EMAIL_PROVIDER).toLowerCase()

  if (explicit === "smtp" || explicit === "nodemailer") {
    return "smtp"
  }

  if (explicit === "resend") {
    return "resend"
  }

  if (trim(process.env.RESEND_API_KEY)) {
    return "resend"
  }

  return "smtp"
}

export function getEmailConfig() {
  const fromEmail = trim(process.env.EMAIL_FROM) || trim(process.env.EMAIL_USER) || DEFAULT_FROM_ADDRESS
  const replyTo =
    trim(process.env.EMAIL_REPLY_TO) || trim(process.env.EMAIL_USER) || fromEmail
  const smtpUser = trim(process.env.EMAIL_USER)
  const smtpPassword = trim(process.env.EMAIL_PASSWORD)
  const resendApiKey = trim(process.env.RESEND_API_KEY)
  const provider = resolveProvider()

  return {
    provider,
    from: formatFromAddress(fromEmail),
    fromEmail,
    replyToDefault: replyTo,
    smtp: {
      host: SMTP_HOST,
      port: SMTP_PORT,
      user: smtpUser,
      password: smtpPassword,
      configured: Boolean(smtpUser && smtpPassword),
    },
    resend: {
      apiKey: resendApiKey,
      configured: Boolean(resendApiKey),
    },
    isConfigured:
      provider === "resend" ? Boolean(resendApiKey) : Boolean(smtpUser && smtpPassword),
  }
}

export function getEmailStatusForHealth() {
  const config = getEmailConfig()

  return {
    provider: config.provider,
    configured: config.isConfigured,
    hasResendApiKey: config.resend.configured,
    hasSmtpCredentials: config.smtp.configured,
    hasFrom: Boolean(config.fromEmail),
    hasReplyTo: Boolean(config.replyToDefault),
  }
}

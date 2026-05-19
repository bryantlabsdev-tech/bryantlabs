import { getEmailConfig } from "./email/config.js"
import { logAppError } from "./logError.js"

const ENV_KEYS = [
  "EMAIL_FROM",
  "EMAIL_REPLY_TO",
  "EMAIL_USER",
  "EMAIL_PASSWORD",
  "RESEND_API_KEY",
  "SUPABASE_URL",
  "SUPABASE_ANON_KEY",
  "CALENDLY_INTRO_URL",
  "TURNSTILE_SECRET_KEY",
]

function readEnvValue(key) {
  if (key === "SUPABASE_URL") {
    return process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  }

  if (key === "SUPABASE_ANON_KEY") {
    return process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
  }

  return process.env[key]
}

export function getEnvStatus() {
  const email = getEmailConfig()

  return {
    ...Object.fromEntries(
      ENV_KEYS.map((key) => [key, Boolean(String(readEnvValue(key) ?? "").trim())]),
    ),
    emailConfigured: email.isConfigured,
    emailProvider: email.provider,
  }
}

export function getTransactionalEmailMissingKeys() {
  const email = getEmailConfig()

  if (email.isConfigured) {
    return []
  }

  if (email.provider === "resend") {
    return ["RESEND_API_KEY"]
  }

  return ["EMAIL_USER", "EMAIL_PASSWORD"]
}

export function getMissingEnvKeys(keys = ENV_KEYS) {
  return keys.filter((key) => !String(readEnvValue(key) ?? "").trim())
}

export async function logMissingEnvForRoute({
  source,
  keys = ENV_KEYS,
  severity = "error",
}) {
  const missing = getMissingEnvKeys(keys)

  if (missing.length === 0) {
    return []
  }

  await logAppError({
    source,
    severity,
    message: `Missing required environment variables: ${missing.join(", ")}`,
    details: {
      missing,
    },
  })

  return missing
}

export const routeEnvRequirements = {
  "submit-intake": [
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "TURNSTILE_SECRET_KEY",
  ],
  "send-intake-confirmation": [],
  "send-intro-link": [
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "CALENDLY_INTRO_URL",
  ],
  "request-workspace-access": [
    "SUPABASE_URL",
    "SUPABASE_ANON_KEY",
    "TURNSTILE_SECRET_KEY",
  ],
  "send-test-email": [],
  "send-client-portal-link": ["SUPABASE_URL", "SUPABASE_ANON_KEY"],
}

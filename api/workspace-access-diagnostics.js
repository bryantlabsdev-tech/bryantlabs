import { getMissingEnvKeys, routeEnvRequirements } from "./_lib/envCheck.js"
import { getServerSupabaseClient } from "./_lib/supabaseServer.js"
import { mapWorkspaceAccessToIntakePayload, readWorkspaceAccessPayload } from "./_lib/workspaceAccess.js"

function isProductionRuntime() {
  const nodeEnv = String(process.env.NODE_ENV ?? "").toLowerCase()
  const vercelEnv = String(process.env.VERCEL_ENV ?? "").toLowerCase()
  return nodeEnv === "production" || vercelEnv === "production"
}

export default async function handler(req, res) {
  const requestId = `ws_diag_${Date.now()}`

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET")
    return res.status(405).json({
      ok: false,
      code: "method_not_allowed",
      requestId,
    })
  }

  const required = routeEnvRequirements["request-workspace-access"]
  const missing = getMissingEnvKeys(required)
  const hasTurnstileSecret = Boolean(String(process.env.TURNSTILE_SECRET_KEY ?? "").trim())
  const hasTurnstileSiteKey = Boolean(String(process.env.VITE_TURNSTILE_SITE_KEY ?? "").trim())
  const supabase = getServerSupabaseClient()

  let supabasePing = { ok: false, error: null }

  if (supabase) {
    const { error } = await supabase.from("consultation_leads").select("id").limit(1)
    supabasePing = {
      ok: !error,
      error: error
        ? {
            message: error.message,
            code: error.code ?? null,
          }
        : null,
    }
  }

  const samplePayload = readWorkspaceAccessPayload({
    fullName: "Diagnostics",
    email: "diagnostics@example.com",
    companyProject: "Diagnostics",
    note: "Dry-run shape only — not inserted",
  })
  const sampleIntake = mapWorkspaceAccessToIntakePayload(samplePayload)

  return res.status(200).json({
    ok: missing.length === 0 && supabasePing.ok,
    requestId,
    runtime: {
      vercelEnv: process.env.VERCEL_ENV ?? "unknown",
      nodeEnv: process.env.NODE_ENV ?? "unknown",
      isProduction: isProductionRuntime(),
    },
    turnstile: {
      hasSecretKey: hasTurnstileSecret,
      hasSiteKeyEnv: hasTurnstileSiteKey,
      keysAligned: hasTurnstileSecret === hasTurnstileSiteKey,
      sendRemoteIp: process.env.TURNSTILE_SEND_REMOTE_IP === "true",
    },
    config: {
      missing,
      required,
    },
    supabase: {
      configured: Boolean(supabase),
      ping: supabasePing,
    },
    intakeShape: {
      sessionId: sampleIntake.sessionId,
      intakeStage: sampleIntake.intakeStage,
      fieldCount: Object.keys(sampleIntake).length,
    },
  })
}

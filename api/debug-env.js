import { createClient } from "@supabase/supabase-js"

const EXPECTED_PORTAL_COLUMNS = [
  "portal_token",
  "portal_enabled",
  "id",
  "full_name",
  "company_brand",
  "project_status",
  "next_step",
  "intro_link_sent_at",
  "project_summary",
  "platform_needed",
  "desired_timeline",
  "budget_range",
  "payment_status",
  "total_project_amount",
  "deposit_percent",
  "deposit_amount",
  "deposit_status",
  "deposit_paid_at",
  "amount_paid",
  "current_milestone",
  "milestone_payment_status",
  "milestone_notes",
  "milestones",
  "selected_session_name",
  "selected_session_price_label",
  "portal_expires_at",
]

function keyPrefix(value) {
  const text = String(value ?? "").trim()
  if (!text) {
    return "missing"
  }
  return `${text.slice(0, 8)}…`
}

function decodeJwtRole(jwt) {
  try {
    const parts = String(jwt ?? "").split(".")
    if (parts.length < 2) {
      return null
    }
    const payload = JSON.parse(Buffer.from(parts[1], "base64").toString("utf8"))
    return typeof payload?.role === "string" ? payload.role : null
  } catch {
    return null
  }
}

function decodeJwtProjectRef(jwt) {
  try {
    const parts = String(jwt ?? "").split(".")
    if (parts.length < 2) {
      return null
    }
    const payload = JSON.parse(Buffer.from(parts[1], "base64").toString("utf8"))
    const issuer = String(payload?.iss ?? "").trim()
    if (!issuer) {
      return null
    }
    const parsed = new URL(issuer)
    return parsed.hostname.split(".")[0] || null
  } catch {
    return null
  }
}

function serializeError(error) {
  if (!error) {
    return null
  }
  return {
    message: String(error.message ?? error),
    code: error.code != null ? String(error.code) : null,
    details: error.details != null ? String(error.details) : null,
    hint: error.hint != null ? String(error.hint) : null,
  }
}

function isLikelyMissingColumnError(error) {
  const message = String(error?.message ?? "").toLowerCase()
  const details = String(error?.details ?? "").toLowerCase()
  const code = String(error?.code ?? "").toUpperCase()
  return (
    message.includes("could not find") ||
    message.includes("column") ||
    details.includes("column") ||
    code === "42703" ||
    code === "PGRST204" ||
    code === "PGRST205"
  )
}

function extractMissingColumn(error) {
  const message = String(error?.message ?? "")
  let match = message.match(/Could not find the '([^']+)' column/i)
  if (match?.[1]) {
    return match[1]
  }
  match = message.match(/column "([^"]+)"/i)
  if (match?.[1]) {
    return match[1]
  }
  return ""
}

function getSupabaseServerUrl() {
  return process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || ""
}

function getSupabaseServiceKey() {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    ""
  )
}

function getProjectRef(url) {
  const text = String(url ?? "").trim()
  if (!text) {
    return null
  }
  try {
    const parsed = new URL(text)
    return parsed.hostname.split(".")[0] || null
  } catch {
    return null
  }
}

async function runSchemaCheck(supabase) {
  const fields = [...EXPECTED_PORTAL_COLUMNS]
  const missingColumns = []

  while (fields.length > 0) {
    const { error } = await supabase
      .from("consultation_leads")
      .select(fields.join(","))
      .limit(1)
      .maybeSingle()

    if (!error) {
      return {
        ok: true,
        missingColumns,
        finalFieldCount: fields.length,
        error: null,
      }
    }

    if (!isLikelyMissingColumnError(error)) {
      return {
        ok: false,
        missingColumns,
        finalFieldCount: fields.length,
        error: serializeError(error),
      }
    }

    const missingColumn = extractMissingColumn(error)
    if (!missingColumn || !fields.includes(missingColumn)) {
      return {
        ok: false,
        missingColumns,
        finalFieldCount: fields.length,
        error: serializeError(error),
      }
    }

    missingColumns.push(missingColumn)
    fields.splice(fields.indexOf(missingColumn), 1)
  }

  return {
    ok: false,
    missingColumns,
    finalFieldCount: 0,
    error: { message: "No fields left to validate." },
  }
}

export default async function handler(req, res) {
  const requestId = `debug_env_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET")
    return res.status(405).json({
      error: "Method not allowed",
      debug_code: "debug_env_method_not_allowed",
      request_id: requestId,
    })
  }

  try {
    const url = getSupabaseServerUrl()
    const serviceKey = getSupabaseServiceKey()
    const hasUrl = Boolean(url)
    const hasServiceKey = Boolean(serviceKey)
    const projectRef = getProjectRef(url)
    const serviceKeyProjectRef = decodeJwtProjectRef(serviceKey)
    const envStatus = {
      hasSupabaseUrl: hasUrl,
      hasServiceRoleKey: hasServiceKey,
      supabaseProjectRef: projectRef,
      serviceKeyPrefix: keyPrefix(serviceKey),
      serviceKeyRole: decodeJwtRole(serviceKey),
      serviceKeyProjectRef,
      serviceKeyMatchesSupabaseUrl:
        Boolean(serviceKeyProjectRef) &&
        Boolean(projectRef) &&
        serviceKeyProjectRef === projectRef,
      vercelEnv: process.env.VERCEL_ENV || "unknown",
      isVercelRuntime: Boolean(process.env.VERCEL),
    }

    let supabaseInitOk = false
    let connectionCheck = { ok: false, error: null }
    let schemaCheck = { ok: false, missingColumns: [], finalFieldCount: 0, error: null }

    if (hasUrl && hasServiceKey) {
      const supabase = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      })
      supabaseInitOk = true

      const { error: connectionError } = await supabase.from("consultation_leads").select("id").limit(1)
      connectionCheck = {
        ok: !connectionError,
        error: serializeError(connectionError),
      }

      schemaCheck = await runSchemaCheck(supabase)
    }

    return res.status(200).json({
      ok: true,
      request_id: requestId,
      debug_code: "debug_env_ok",
      env: envStatus,
      supabase: {
        initialized: supabaseInitOk,
        connection: connectionCheck,
      },
      schema: {
        expectedColumnsCount: EXPECTED_PORTAL_COLUMNS.length,
        expectedColumns: EXPECTED_PORTAL_COLUMNS,
        missing_columns: schemaCheck.missingColumns ?? [],
        ...schemaCheck,
      },
    })
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: "Debug route failed.",
      debug_code: "debug_env_unhandled_failure",
      request_id: requestId,
      details: serializeError(error),
    })
  }
}

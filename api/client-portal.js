import { createClient } from "@supabase/supabase-js"

const PORTAL_SELECT_FIELDS = [
  "id",
  "full_name",
  "company_brand",
  "status",
  "project_status",
  "next_step",
  "intro_link_sent_at",
  "project_summary",
  "platform_needed",
  "desired_timeline",
  "budget_range",
  "audience",
  "core_features",
  "reference_links",
  "additional_notes",
  "proposal_amount",
  "proposal_notes",
  "payment_status",
  "total_project_amount",
  "deposit_percent",
  "deposit_amount",
  "amount_paid",
  "current_milestone",
  "milestone_payment_status",
  "milestone_notes",
  "milestones",
  "selected_session_name",
  "selected_session_price_label",
].join(",")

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

function getSupabaseServerUrl() {
  return (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ""
  )
}

function getSupabaseServiceKey() {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.SUPABASE_SERVICE_KEY ||
    ""
  )
}

function getServiceSupabaseClient() {
  const url = getSupabaseServerUrl()
  const serviceRoleKey = getSupabaseServiceKey()

  if (!url || !serviceRoleKey) {
    return null
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

function readPortalToken(req) {
  const tokenValue = req.query?.token
  const queryToken =
    typeof tokenValue === "string"
      ? tokenValue
      : Array.isArray(tokenValue)
        ? tokenValue[0]
        : ""
  return String(queryToken ?? "").trim()
}

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET")
    return res.status(405).json({ error: "Method not allowed" })
  }

  const token = readPortalToken(req)
  const url = getSupabaseServerUrl()
  const serviceKey = getSupabaseServiceKey()
  const runtimeInfo = {
    hasSupabaseUrl: Boolean(url),
    hasServiceKey: Boolean(serviceKey),
    serviceKeyPrefix: keyPrefix(serviceKey),
    serviceKeyRole: decodeJwtRole(serviceKey),
    vercelEnv: process.env.VERCEL_ENV || "unknown",
    isVercelRuntime: Boolean(process.env.VERCEL),
  }

  console.info("[Bryant Labs] client-portal request", {
    tokenPrefix: keyPrefix(token),
    tokenLength: token.length,
    runtimeInfo,
  })

  if (!token || token.length < 24) {
    return res.status(404).json({ error: "Portal not available" })
  }

  if (!url || !serviceKey) {
    console.error("[Bryant Labs] client-portal missing server config", runtimeInfo)
    return res.status(503).json({
      error: "Portal service is not configured.",
      code: "portal_config_missing",
    })
  }

  if (runtimeInfo.serviceKeyRole && runtimeInfo.serviceKeyRole !== "service_role") {
    console.error("[Bryant Labs] client-portal key role is not service_role", runtimeInfo)
  }

  const supabase = getServiceSupabaseClient()
  const { data, error } = await supabase
    .from("consultation_leads")
    .select(PORTAL_SELECT_FIELDS)
    .eq("portal_token", token)
    .eq("portal_enabled", true)
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error("[Bryant Labs] client-portal query failed", {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      runtimeInfo,
      tokenPrefix: keyPrefix(token),
    })
    return res.status(500).json({
      error: "Portal is temporarily unavailable.",
      code: "portal_query_failed",
    })
  }

  console.info("[Bryant Labs] client-portal query result", {
    found: Boolean(data),
    tokenPrefix: keyPrefix(token),
    portalEnabled: data?.portal_enabled ?? null,
  })

  if (!data) {
    return res.status(404).json({ error: "Portal not available" })
  }

  return res.status(200).json({ lead: data })
}

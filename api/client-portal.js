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
  "selected_session_name",
  "selected_session_price_label",
].join(",")

function getServiceSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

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

  if (!token || token.length < 24) {
    return res.status(404).json({ error: "Portal not available" })
  }

  const supabase = getServiceSupabaseClient()

  if (!supabase) {
    return res.status(503).json({ error: "Portal service is not configured." })
  }

  const { data, error } = await supabase
    .from("consultation_leads")
    .select(PORTAL_SELECT_FIELDS)
    .eq("portal_token", token)
    .eq("portal_enabled", true)
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error("[Bryant Labs] client-portal lookup failed", {
      code: error.code,
      message: error.message,
    })
    return res.status(503).json({ error: "Portal is temporarily unavailable." })
  }

  if (!data) {
    return res.status(404).json({ error: "Portal not available" })
  }

  return res.status(200).json({ lead: data })
}

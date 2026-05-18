import { createClient } from "@supabase/supabase-js"

const PORTAL_SELECT_FIELDS = [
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
].join(",")

const PROJECT_STATUS_LABELS = {
  intake_received: "Intake Received",
  in_review: "Proposal In Review",
  proposal_sent: "Proposal Sent",
  active_build: "Delivery In Progress",
  awaiting_approval: "Awaiting Approval",
  completed: "Completed",
  on_hold: "On Hold",
  archived: "Archived",
  closed_lost: "On Hold",
}

const PAYMENT_STATUS_LABELS = {
  pending: "Payment Pending",
  invoice_sent: "Invoice Sent",
  deposit_paid: "Deposit Paid",
  paid_in_full: "Paid in Full",
  overdue: "Overdue",
}

const DEPOSIT_STATUS_LABELS = {
  pending: "Deposit Pending",
  due: "Deposit Required",
  paid: "Deposit Paid",
}

const MILESTONE_STATUS_LABELS = {
  pending: "Payment Pending",
  due: "Next Payment Due",
  paid: "Paid",
  completed: "Completed",
}

const MILESTONE_PAYMENT_STATUS_LABELS = {
  pending: "Pending",
  due: "Due",
  paid: "Paid",
  completed: "Completed",
}

function toNumberOrNull(value) {
  if (value == null || value === "") {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function getLabel(value, map, fallback) {
  const key = String(value ?? "").trim().toLowerCase()
  return map[key] || fallback
}

function normalizeClientMilestones(value) {
  if (!Array.isArray(value)) {
    return []
  }
  return value
    .map((entry, index) => ({
      id: String(entry?.id ?? `ms_${index + 1}`),
      title: String(entry?.title ?? "").trim(),
      description: String(entry?.description ?? "").trim(),
      amount: toNumberOrNull(entry?.amount) ?? 0,
      status: String(entry?.status ?? "pending").trim().toLowerCase() || "pending",
      status_label: getLabel(entry?.status, MILESTONE_STATUS_LABELS, "Payment Pending"),
      due_date: String(entry?.due_date ?? "").trim() || null,
      deliverable_note: String(entry?.deliverable_note ?? "").trim() || null,
      client_visible: entry?.client_visible !== false,
      sort_order: toNumberOrNull(entry?.sort_order) ?? index + 1,
      completed_at: String(entry?.completed_at ?? "").trim() || null,
      paid_at: String(entry?.paid_at ?? "").trim() || null,
    }))
    .filter((entry) => entry.client_visible)
    .sort((a, b) => a.sort_order - b.sort_order)
}

function toClientSafeLeadRow(row) {
  const totalProjectAmount = toNumberOrNull(row.total_project_amount) ?? 0
  const depositPercent = toNumberOrNull(row.deposit_percent) ?? 25
  const amountPaid = toNumberOrNull(row.amount_paid) ?? 0
  const depositAmount =
    toNumberOrNull(row.deposit_amount) ?? Number(((totalProjectAmount * depositPercent) / 100).toFixed(2))
  const remainingBalance = Number((Math.max(totalProjectAmount - amountPaid, 0)).toFixed(2))
  const milestones = normalizeClientMilestones(row.milestones)

  return {
    id: row.id,
    full_name: row.full_name,
    company_brand: row.company_brand,
    project_status: row.project_status,
    project_status_label: getLabel(row.project_status, PROJECT_STATUS_LABELS, "Intake Received"),
    next_step: row.next_step,
    intro_link_sent_at: row.intro_link_sent_at,
    project_summary: row.project_summary,
    platform_needed: row.platform_needed,
    desired_timeline: row.desired_timeline,
    budget_range: row.budget_range,
    selected_session_name: row.selected_session_name,
    selected_session_price_label: row.selected_session_price_label,
    payment_status_label: getLabel(row.payment_status, PAYMENT_STATUS_LABELS, "Payment Pending"),
    deposit_status: row.deposit_status,
    deposit_status_label: getLabel(row.deposit_status, DEPOSIT_STATUS_LABELS, "Deposit Pending"),
    deposit_paid_at: row.deposit_paid_at,
    total_project_amount: totalProjectAmount,
    deposit_percent: depositPercent,
    deposit_amount: depositAmount,
    amount_paid: amountPaid,
    remaining_balance: remainingBalance,
    current_milestone: row.current_milestone,
    milestone_payment_status_label: getLabel(
      row.milestone_payment_status,
      MILESTONE_PAYMENT_STATUS_LABELS,
      "Pending",
    ),
    milestone_notes: row.milestone_notes,
    milestones,
  }
}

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

  return res.status(200).json({ lead: toClientSafeLeadRow(data) })
}

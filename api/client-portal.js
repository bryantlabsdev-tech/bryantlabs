import { createClient } from "@supabase/supabase-js"

const PORTAL_SELECT_FIELD_LIST = [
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
  // Optional in some environments; query fallback removes if missing.
  "portal_expires_at",
]

const REQUIRED_PORTAL_QUERY_COLUMNS = ["portal_token", "portal_enabled"]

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
  draft: "Draft",
  in_progress: "In Progress",
  awaiting_client_review: "Awaiting Client Review",
  approved: "Approved",
  payment_requested: "Payment Due",
  payment_submitted: "Payment Submitted",
  payment_verified: "Payment Verified",
  completed: "Completed",
  blocked: "Blocked",
}

const MILESTONE_PAYMENT_STATUS_LABELS = {
  draft: "Not Requested",
  in_progress: "Not Requested",
  awaiting_client_review: "Not Requested",
  approved: "Ready for Payment",
  payment_requested: "Payment Due",
  payment_submitted: "Payment Submitted",
  payment_verified: "Payment Verified",
  completed: "Payment Verified",
  blocked: "Blocked",
}

const MILESTONE_DELIVERY_STATUS_LABELS = {
  draft: "Work Not Started",
  in_progress: "In Progress",
  awaiting_client_review: "Pending Client Review",
  approved: "Approved",
  payment_requested: "Approved",
  payment_submitted: "Approved",
  payment_verified: "Approved",
  completed: "Completed",
  blocked: "Blocked",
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
      status: String(entry?.status ?? "draft").trim().toLowerCase() || "draft",
      status_label: getLabel(entry?.status, MILESTONE_STATUS_LABELS, "Draft"),
      payment_stage_label: getLabel(entry?.status, MILESTONE_PAYMENT_STATUS_LABELS, "Not Requested"),
      delivery_stage_label: getLabel(entry?.status, MILESTONE_DELIVERY_STATUS_LABELS, "Work Not Started"),
      due_date: String(entry?.due_date ?? "").trim() || null,
      deliverable_note: String(entry?.deliverable_note ?? "").trim() || null,
      client_visible: entry?.client_visible !== false,
      sort_order: toNumberOrNull(entry?.sort_order) ?? index + 1,
      started_at: String(entry?.started_at ?? "").trim() || null,
      delivered_at: String(entry?.delivered_at ?? "").trim() || null,
      approved_at: String(entry?.approved_at ?? "").trim() || null,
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

function serializeError(error) {
  if (!error) {
    return { message: "Unknown error" }
  }
  return {
    message: String(error.message ?? error),
    code: error.code != null ? String(error.code) : null,
    details: error.details != null ? String(error.details) : null,
    hint: error.hint != null ? String(error.hint) : null,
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

function getMissingEnvKeys() {
  const missing = []
  if (!getSupabaseServerUrl()) {
    missing.push("SUPABASE_URL|VITE_SUPABASE_URL")
  }
  if (!getSupabaseServiceKey()) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|SUPABASE_SERVICE_KEY")
  }
  return missing
}

function getSupabaseProjectRef(url) {
  const text = String(url ?? "").trim()
  if (!text) {
    return ""
  }
  try {
    const parsed = new URL(text)
    return parsed.hostname.split(".")[0] || ""
  } catch {
    return ""
  }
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

function isPortalExpired(row) {
  const raw = row?.portal_expires_at
  if (!raw) {
    return false
  }
  const expiresAt = new Date(raw).getTime()
  if (Number.isNaN(expiresAt)) {
    return false
  }
  return Date.now() > expiresAt
}

async function queryPortalLeadWithFallback({
  supabase,
  token,
  requestId,
}) {
  const fields = [...PORTAL_SELECT_FIELD_LIST]
  const removedMissingColumns = []

  while (fields.length > 0) {
    const { data, error } = await supabase
      .from("consultation_leads")
      .select(fields.join(","))
      .eq("portal_token", token)
      .eq("portal_enabled", true)
      .limit(1)
      .maybeSingle()

    if (!error) {
      return { data, error: null, attemptedFields: fields, removedMissingColumns }
    }

    if (!isLikelyMissingColumnError(error)) {
      return { data: null, error, attemptedFields: fields, removedMissingColumns }
    }

    const missingColumn = extractMissingColumn(error)
    if (!missingColumn || !fields.includes(missingColumn)) {
      return { data: null, error, attemptedFields: fields, removedMissingColumns }
    }

    console.warn("[Bryant Labs] client-portal query fallback removing missing column", {
      requestId,
      missingColumn,
      tokenPrefix: keyPrefix(token),
    })
    removedMissingColumns.push(missingColumn)
    fields.splice(fields.indexOf(missingColumn), 1)
  }

  return {
    data: null,
    error: new Error("No selectable columns remained for client portal query."),
    attemptedFields: [],
    removedMissingColumns,
  }
}

async function runSupabaseConnectionCheck(supabase) {
  try {
    const { error } = await supabase.from("consultation_leads").select("id").limit(1)
    if (error) {
      return { ok: false, error }
    }
    return { ok: true, error: null }
  } catch (error) {
    return { ok: false, error }
  }
}

function respondError(res, status, { message, code, requestId }) {
  return res.status(status).json({
    error: message,
    code,
    debug_code: code,
    request_id: requestId,
  })
}

export default async function handler(req, res) {
  const requestId =
    String(req.headers["x-request-id"] || "").trim() ||
    `portal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`

  try {
    if (req.method !== "GET") {
      res.setHeader("Allow", "GET")
      return res.status(405).json({ error: "Method not allowed" })
    }

    const token = readPortalToken(req)
    const url = getSupabaseServerUrl()
    const serviceKey = getSupabaseServiceKey()
    const serviceKeyProjectRef = decodeJwtProjectRef(serviceKey)
    const runtimeInfo = {
      hasSupabaseUrl: Boolean(url),
      hasServiceKey: Boolean(serviceKey),
      missingEnvKeys: getMissingEnvKeys(),
      supabaseProjectRef: getSupabaseProjectRef(url) || null,
      serviceKeyPrefix: keyPrefix(serviceKey),
      serviceKeyRole: decodeJwtRole(serviceKey),
      serviceKeyProjectRef,
      serviceKeyMatchesSupabaseUrl:
        Boolean(serviceKeyProjectRef) &&
        Boolean(getSupabaseProjectRef(url)) &&
        serviceKeyProjectRef === getSupabaseProjectRef(url),
      vercelEnv: process.env.VERCEL_ENV || "unknown",
      isVercelRuntime: Boolean(process.env.VERCEL),
    }

    console.info("[Bryant Labs] client-portal request", {
      requestId,
      tokenPrefix: keyPrefix(token),
      tokenLength: token.length,
      runtimeInfo,
    })

    if (!token || token.length < 24) {
      return respondError(res, 404, {
        message: "Portal not available",
        code: "portal_not_available",
        requestId,
      })
    }

    if (!url || !serviceKey) {
      console.error("[Bryant Labs] client-portal missing server config", {
        requestId,
        runtimeInfo,
      })
      return respondError(res, 503, {
        message: "Portal service is not configured.",
        code: "portal_config_missing",
        requestId,
      })
    }

    if (runtimeInfo.serviceKeyRole && runtimeInfo.serviceKeyRole !== "service_role") {
      console.error("[Bryant Labs] client-portal key role is not service_role", {
        requestId,
        runtimeInfo,
      })
    }

    const supabase = getServiceSupabaseClient()
    if (!supabase) {
      console.error("[Bryant Labs] client-portal Supabase client creation failed", {
        requestId,
        runtimeInfo,
      })
      return respondError(res, 503, {
        message: "Portal service is not configured.",
        code: "portal_config_missing",
        requestId,
      })
    }

    const connectionCheck = await runSupabaseConnectionCheck(supabase)
    console.info("[Bryant Labs] client-portal supabase connection check", {
      requestId,
      ok: connectionCheck.ok,
      error: connectionCheck.error ? serializeError(connectionCheck.error) : null,
      runtimeInfo,
    })

    const { data, error, attemptedFields, removedMissingColumns } = await queryPortalLeadWithFallback({
      supabase,
      token,
      requestId,
    })

    if (error) {
      const serialized = serializeError(error)
      const code = String(error.code ?? "").toUpperCase()
      const loweredMessage = String(error.message ?? "").toLowerCase()
      const isPermissionIssue =
        code === "42501" ||
        loweredMessage.includes("row-level security") ||
        loweredMessage.includes("permission denied")
      const missingColumn = extractMissingColumn(error)
      const isSchemaMismatch =
        isLikelyMissingColumnError(error) ||
        removedMissingColumns.length > 0 ||
        Boolean(missingColumn)

      console.error("[Bryant Labs] client-portal query failed", {
        requestId,
        tokenPrefix: keyPrefix(token),
        attemptedFields,
        removedMissingColumns,
        missingColumn: missingColumn || null,
        runtimeInfo,
        error: serialized,
      })

      if (isSchemaMismatch) {
        return res.status(503).json({
          error: "Portal schema mismatch detected in consultation_leads.",
          code: "portal_schema_mismatch",
          debug_code: "portal_schema_mismatch",
          request_id: requestId,
          missing_columns: Array.from(
            new Set([
              ...removedMissingColumns,
              ...(missingColumn ? [missingColumn] : []),
            ]),
          ),
          required_query_columns: REQUIRED_PORTAL_QUERY_COLUMNS,
        })
      }

      if (isPermissionIssue) {
        return respondError(res, 503, {
          message: "Portal service is temporarily unavailable.",
          code: "portal_permission_issue",
          requestId,
        })
      }

      return respondError(res, 500, {
        message: "Portal is temporarily unavailable.",
        code: "portal_query_failed",
        requestId,
      })
    }

    console.info("[Bryant Labs] client-portal query result", {
      requestId,
      found: Boolean(data),
      tokenPrefix: keyPrefix(token),
      attemptedFieldsCount: attemptedFields.length,
    })

    if (!data || isPortalExpired(data)) {
      return respondError(res, 404, {
        message: "Portal not available",
        code: "portal_not_available",
        requestId,
      })
    }

    return res.status(200).json({ lead: toClientSafeLeadRow(data) })
  } catch (error) {
    console.error("[Bryant Labs] client-portal unhandled failure", {
      requestId,
      error: serializeError(error),
    })
    return respondError(res, 500, {
      message: "Portal is temporarily unavailable.",
      code: "portal_unhandled_failure",
      requestId,
    })
  }
}

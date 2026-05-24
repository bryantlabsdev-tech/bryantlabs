export const PROJECT_STATUS_LABELS = {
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

export const PAYMENT_STATUS_LABELS = {
  pending: "Payment Pending",
  invoice_sent: "Invoice Sent",
  deposit_paid: "Deposit Paid",
  paid_in_full: "Paid in Full",
  overdue: "Overdue",
}

export const MILESTONE_STATUS_VALUES = [
  "draft",
  "in_progress",
  "awaiting_client_review",
  "approved",
  "payment_requested",
  "payment_submitted",
  "payment_verified",
  "completed",
  "blocked",
]
export const DEPOSIT_STATUS_VALUES = ["pending", "due", "paid"]
export const DEPOSIT_STATUS_LABELS = {
  pending: "Deposit Pending",
  due: "Deposit Required",
  paid: "Deposit Paid",
}
export const MILESTONE_PAYMENT_STATUS_LABELS = {
  draft: "Not Requested",
  in_progress: "Not Requested",
  awaiting_client_review: "Not Requested",
  approved: "Ready for Payment",
  payment_requested: "Payment Due",
  payment_submitted: "Payment Sent",
  payment_verified: "Paid / Verified",
  completed: "Paid / Verified",
  blocked: "On Hold",
}

export const MILESTONE_LIFECYCLE_LABELS = {
  draft: "Draft",
  in_progress: "In Progress",
  awaiting_client_review: "Client Review",
  approved: "Approved",
  payment_requested: "Payment Due",
  payment_submitted: "Payment Sent",
  payment_verified: "Paid / Verified",
  completed: "Completed",
  blocked: "On Hold",
}

export const MILESTONE_DELIVERY_STAGE_LABELS = {
  draft: "Not Started",
  in_progress: "In Progress",
  awaiting_client_review: "Client Review",
  approved: "Approved",
  payment_requested: "Payment Due",
  payment_submitted: "Payment Sent",
  payment_verified: "Paid / Verified",
  completed: "Completed",
  blocked: "On Hold",
}

/** Horizontal stepper labels (admin + client UX). */
export const MILESTONE_STEPPER_STEPS = [
  { id: "draft", label: "Draft", statuses: ["draft"] },
  { id: "in_progress", label: "In Progress", statuses: ["in_progress"] },
  { id: "client_review", label: "Client Review", statuses: ["awaiting_client_review"] },
  { id: "approved", label: "Approved", statuses: ["approved"] },
  { id: "payment_due", label: "Payment Due", statuses: ["payment_requested"] },
  { id: "paid", label: "Paid", statuses: ["payment_submitted", "payment_verified"] },
  { id: "completed", label: "Completed", statuses: ["completed"] },
]

const LEGACY_STATUS_ALIAS = {
  pending: "draft",
  due: "payment_requested",
  paid: "payment_verified",
}

const ALLOWED_TRANSITIONS = {
  draft: ["in_progress", "blocked"],
  in_progress: ["awaiting_client_review", "blocked"],
  awaiting_client_review: ["approved", "in_progress", "blocked"],
  approved: ["payment_requested", "blocked"],
  payment_requested: ["payment_submitted", "blocked"],
  payment_submitted: ["payment_verified", "payment_requested", "blocked"],
  payment_verified: ["completed", "blocked"],
  completed: ["in_progress", "blocked"],
  blocked: [
    "draft",
    "in_progress",
    "awaiting_client_review",
    "approved",
    "payment_requested",
    "payment_submitted",
    "payment_verified",
  ],
}

export function toNumberOrNull(value) {
  if (value == null || value === "") {
    return null
  }
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function calculateDepositAmount(totalProjectAmount, depositPercent = 25) {
  const total = toNumberOrNull(totalProjectAmount)
  const percent = toNumberOrNull(depositPercent)
  if (total == null || percent == null) {
    return null
  }
  return Number(((total * percent) / 100).toFixed(2))
}

export function calculateRemainingBalance(totalProjectAmount, amountPaid = 0) {
  const total = toNumberOrNull(totalProjectAmount)
  const paid = toNumberOrNull(amountPaid) ?? 0
  if (total == null) {
    return null
  }
  return Number((total - paid).toFixed(2))
}

export function getStatusLabel(value, labels, fallback = "Pending") {
  const key = String(value ?? "").trim().toLowerCase()
  return labels[key] ?? fallback
}

export function normalizeMilestoneStatus(value) {
  const key = String(value ?? "")
    .trim()
    .toLowerCase()
  const mapped = LEGACY_STATUS_ALIAS[key] ?? key
  return MILESTONE_STATUS_VALUES.includes(mapped) ? mapped : "draft"
}

export function normalizeMilestones(value) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((entry, index) => ({
    id: String(entry?.id ?? `ms_${index + 1}`),
    title: String(entry?.title ?? "").trim(),
    description: String(entry?.description ?? "").trim(),
    amount: toNumberOrNull(entry?.amount) ?? 0,
    status: normalizeMilestoneStatus(entry?.status),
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
}

export function getMilestoneLifecycleLabel(status) {
  return getStatusLabel(status, MILESTONE_LIFECYCLE_LABELS, "Draft")
}

export function getMilestonePaymentLabel(status) {
  return getStatusLabel(status, MILESTONE_PAYMENT_STATUS_LABELS, "Not Requested")
}

export function getMilestoneDeliveryLabel(status) {
  return getStatusLabel(status, MILESTONE_DELIVERY_STAGE_LABELS, "Work Not Started")
}

export function isMilestoneLocked(status) {
  return normalizeMilestoneStatus(status) === "completed"
}

export function canTransitionMilestone({ fromStatus, toStatus, depositStatus = "pending" }) {
  const from = normalizeMilestoneStatus(fromStatus)
  const to = normalizeMilestoneStatus(toStatus)
  if (from === to) {
    return { ok: true, reason: "" }
  }
  const allowed = ALLOWED_TRANSITIONS[from] ?? []
  if (!allowed.includes(to)) {
    return { ok: false, reason: `Invalid transition from ${getMilestoneLifecycleLabel(from)} to ${getMilestoneLifecycleLabel(to)}.` }
  }
  if (to === "in_progress" && String(depositStatus ?? "").toLowerCase() !== "paid") {
    return { ok: false, reason: "Start deposit must be paid before work can begin." }
  }
  return { ok: true, reason: "" }
}

export function applyMilestoneTransition({
  milestone,
  toStatus,
  depositStatus = "pending",
  nowIso = new Date().toISOString(),
}) {
  const to = normalizeMilestoneStatus(toStatus)
  const check = canTransitionMilestone({
    fromStatus: milestone?.status,
    toStatus: to,
    depositStatus,
  })
  if (!check.ok) {
    return { ok: false, reason: check.reason, milestone }
  }

  const next = {
    ...milestone,
    status: to,
    started_at: milestone?.started_at || null,
    delivered_at: milestone?.delivered_at || null,
    approved_at: milestone?.approved_at || null,
    paid_at: milestone?.paid_at || null,
    completed_at: milestone?.completed_at || null,
  }

  if (to === "in_progress") {
    next.started_at = next.started_at || nowIso
    next.completed_at = null
  }
  if (to === "awaiting_client_review") {
    next.started_at = next.started_at || nowIso
    next.delivered_at = next.delivered_at || nowIso
  }
  if (to === "approved") {
    next.started_at = next.started_at || nowIso
    next.delivered_at = next.delivered_at || nowIso
    next.approved_at = next.approved_at || nowIso
  }
  if (to === "payment_requested") {
    next.started_at = next.started_at || nowIso
    next.delivered_at = next.delivered_at || nowIso
    next.approved_at = next.approved_at || nowIso
  }
  if (to === "payment_submitted") {
    next.started_at = next.started_at || nowIso
    next.delivered_at = next.delivered_at || nowIso
    next.approved_at = next.approved_at || nowIso
  }
  if (to === "payment_verified") {
    next.started_at = next.started_at || nowIso
    next.delivered_at = next.delivered_at || nowIso
    next.approved_at = next.approved_at || nowIso
    next.paid_at = next.paid_at || nowIso
  }
  if (to === "completed") {
    next.started_at = next.started_at || nowIso
    next.delivered_at = next.delivered_at || nowIso
    next.approved_at = next.approved_at || nowIso
    next.paid_at = next.paid_at || nowIso
    next.completed_at = next.completed_at || nowIso
  }
  if (to === "draft") {
    next.started_at = null
    next.delivered_at = null
    next.approved_at = null
    next.paid_at = null
    next.completed_at = null
  }
  if (to === "blocked") {
    next.completed_at = null
  }

  return { ok: true, reason: "", milestone: next }
}

export function recalculateAmountPaid({ milestones, depositStatus = "pending", depositAmount = 0 }) {
  const normalizedMilestones = normalizeMilestones(milestones)
  const paidMilestoneTotal = normalizedMilestones
    .filter((milestone) => ["payment_verified", "completed"].includes(milestone.status))
    .reduce((sum, milestone) => sum + (toNumberOrNull(milestone.amount) ?? 0), 0)

  const includeDeposit = String(depositStatus ?? "").toLowerCase() === "paid"
  const deposit = includeDeposit ? toNumberOrNull(depositAmount) ?? 0 : 0
  return Number((paidMilestoneTotal + deposit).toFixed(2))
}

export function getMilestoneStepperIndex(status) {
  const normalized = normalizeMilestoneStatus(status)

  if (normalized === "blocked") {
    return -1
  }

  for (let index = 0; index < MILESTONE_STEPPER_STEPS.length; index += 1) {
    if (MILESTONE_STEPPER_STEPS[index].statuses.includes(normalized)) {
      return index
    }
  }

  return 0
}

export function findFocusMilestone(milestones) {
  const sorted = normalizeMilestones(milestones).sort((a, b) => a.sort_order - b.sort_order)

  if (sorted.length === 0) {
    return null
  }

  return (
    sorted.find((milestone) =>
      ["blocked", "in_progress", "awaiting_client_review", "approved", "payment_requested", "payment_submitted", "payment_verified"].includes(
        milestone.status,
      ),
    ) ??
    sorted.find((milestone) => milestone.status === "draft") ??
    null
  )
}

export function deriveCurrentMilestone(milestones) {
  const normalizedMilestones = normalizeMilestones(milestones).sort(
    (a, b) => a.sort_order - b.sort_order,
  )

  if (normalizedMilestones.length === 0) {
    return "Not Started"
  }

  const active = normalizedMilestones.find((milestone) =>
    [
      "blocked",
      "in_progress",
      "awaiting_client_review",
      "approved",
      "payment_requested",
      "payment_submitted",
      "payment_verified",
    ].includes(milestone.status),
  )

  if (active) {
    return active.title?.trim() || getMilestoneLifecycleLabel(active.status)
  }

  const draft = normalizedMilestones.find((milestone) => milestone.status === "draft")
  if (draft) {
    return draft.title?.trim() || "Draft"
  }

  return "Not Started"
}

export function findNextPaymentDue(milestones) {
  return (
    normalizeMilestones(milestones)
      .sort((a, b) => a.sort_order - b.sort_order)
      .find((milestone) =>
        milestone.client_visible && ["payment_requested", "payment_submitted"].includes(milestone.status),
      ) ||
    null
  )
}

export function deriveMilestoneProgress(milestones) {
  const list = normalizeMilestones(milestones).filter((milestone) => milestone.client_visible)
  const total = list.length
  if (total === 0) {
    return { total: 0, completed: 0, percent: 0 }
  }
  const completed = list.filter((milestone) => milestone.status === "completed").length
  return {
    total,
    completed,
    percent: Math.round((completed / total) * 100),
  }
}

export function validateMilestonePaymentModel({
  totalProjectAmount,
  depositPercent,
  depositStatus = "pending",
  amountPaid,
  milestones,
  projectStatus = "",
}) {
  const errors = []
  const warnings = []
  const total = toNumberOrNull(totalProjectAmount)
  const percent = toNumberOrNull(depositPercent) ?? 25
  const normalizedDepositStatus = String(depositStatus ?? "pending").trim().toLowerCase()
  const paid = toNumberOrNull(amountPaid) ?? 0
  const normalizedMilestones = normalizeMilestones(milestones)
  const remainingBalance = calculateRemainingBalance(total, paid)

  if (total == null || total <= 0) {
    errors.push("Project investment must be greater than 0.")
  }
  if (percent < 0) {
    errors.push("Deposit percent cannot be negative.")
  }
  if (percent > 100) {
    errors.push("Deposit percent cannot exceed 100.")
  }
  if (!DEPOSIT_STATUS_VALUES.includes(normalizedDepositStatus)) {
    errors.push("Deposit status is invalid.")
  }
  if (paid < 0) {
    errors.push("Amount paid cannot be negative.")
  }
  if (total != null && paid > total) {
    errors.push("Amount paid cannot exceed project investment.")
  }
  if (
    String(projectStatus ?? "").toLowerCase() === "active_build" &&
    normalizedDepositStatus !== "paid"
  ) {
    warnings.push("Project is set to Active Build but deposit is not marked paid.")
  }

  for (const milestone of normalizedMilestones) {
    if (!MILESTONE_STATUS_VALUES.includes(milestone.status)) {
      errors.push(`Invalid milestone status for "${milestone.title || "Untitled milestone"}".`)
    }
    if (milestone.amount < 0) {
      errors.push(`Milestone amount cannot be negative for "${milestone.title || "Untitled milestone"}".`)
    }
    if (!milestone.title) {
      warnings.push("One or more milestones are missing a title.")
    }
    if (
      ["payment_verified", "completed"].includes(milestone.status) &&
      !String(milestone.paid_at ?? "").trim()
    ) {
      warnings.push(`"${milestone.title || "Untitled milestone"}" is paid but missing paid timestamp.`)
    }
    if (
      ["awaiting_client_review", "approved", "payment_requested", "payment_submitted", "payment_verified", "completed"].includes(
        milestone.status,
      ) &&
      !String(milestone.started_at ?? "").trim()
    ) {
      warnings.push(`"${milestone.title || "Untitled milestone"}" appears delivered/approved without work started timestamp.`)
    }
    if (
      ["approved", "payment_requested", "payment_submitted", "payment_verified", "completed"].includes(
        milestone.status,
      ) &&
      !String(milestone.delivered_at ?? "").trim()
    ) {
      warnings.push(`"${milestone.title || "Untitled milestone"}" is approved/payment-stage without delivered timestamp.`)
    }
    if (
      ["payment_requested", "payment_submitted", "payment_verified", "completed"].includes(milestone.status) &&
      !String(milestone.approved_at ?? "").trim()
    ) {
      warnings.push(`"${milestone.title || "Untitled milestone"}" entered payment flow without approval timestamp.`)
    }
  }

  const remainingMilestoneTotal = normalizedMilestones.reduce(
    (sum, milestone) => sum + (milestone.amount || 0),
    0,
  )

  if (remainingBalance != null && Math.abs(remainingMilestoneTotal - Math.max(remainingBalance, 0)) > 1) {
    warnings.push(
      "Milestone totals do not reconcile with remaining balance. Review milestone amounts.",
    )
  }

  return {
    errors,
    warnings,
    normalizedMilestones,
    total,
    percent,
    paid,
    depositAmount: calculateDepositAmount(total, percent),
    remainingBalance,
    nextPaymentDue: findNextPaymentDue(normalizedMilestones),
    progress: deriveMilestoneProgress(normalizedMilestones),
    suggestedAmountPaid: recalculateAmountPaid({
      milestones: normalizedMilestones,
      depositStatus: normalizedDepositStatus,
      depositAmount: calculateDepositAmount(total, percent) ?? 0,
    }),
    suggestedCurrentMilestone: deriveCurrentMilestone(normalizedMilestones),
  }
}

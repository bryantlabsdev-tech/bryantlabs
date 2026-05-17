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

export const MILESTONE_STATUS_VALUES = ["pending", "due", "paid", "completed"]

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

export function normalizeMilestones(value) {
  if (!Array.isArray(value)) {
    return []
  }

  return value.map((entry, index) => ({
    id: String(entry?.id ?? `ms_${index + 1}`),
    title: String(entry?.title ?? "").trim(),
    description: String(entry?.description ?? "").trim(),
    amount: toNumberOrNull(entry?.amount) ?? 0,
    status: MILESTONE_STATUS_VALUES.includes(String(entry?.status ?? "").toLowerCase())
      ? String(entry.status).toLowerCase()
      : "pending",
    due_date: String(entry?.due_date ?? "").trim() || null,
    deliverable_note: String(entry?.deliverable_note ?? "").trim() || null,
    client_visible: entry?.client_visible !== false,
    sort_order: toNumberOrNull(entry?.sort_order) ?? index + 1,
    completed_at: String(entry?.completed_at ?? "").trim() || null,
    paid_at: String(entry?.paid_at ?? "").trim() || null,
  }))
}

export function findNextPaymentDue(milestones) {
  return (
    normalizeMilestones(milestones)
      .sort((a, b) => a.sort_order - b.sort_order)
      .find((milestone) => milestone.client_visible && ["pending", "due"].includes(milestone.status)) ||
    null
  )
}

export function validateMilestonePaymentModel({
  totalProjectAmount,
  depositPercent,
  amountPaid,
  milestones,
}) {
  const errors = []
  const warnings = []
  const total = toNumberOrNull(totalProjectAmount)
  const percent = toNumberOrNull(depositPercent) ?? 25
  const paid = toNumberOrNull(amountPaid) ?? 0
  const normalizedMilestones = normalizeMilestones(milestones)
  const remainingBalance = calculateRemainingBalance(total, paid)

  if (total == null || total <= 0) {
    errors.push("Project investment must be greater than 0.")
  }
  if (percent < 0) {
    errors.push("Deposit percent cannot be negative.")
  }
  if (paid < 0) {
    errors.push("Amount paid cannot be negative.")
  }
  if (total != null && paid > total) {
    errors.push("Amount paid cannot exceed project investment.")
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
  }
}

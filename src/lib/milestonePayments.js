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
export const DEPOSIT_STATUS_VALUES = ["pending", "due", "paid"]
export const DEPOSIT_STATUS_LABELS = {
  pending: "Deposit Pending",
  due: "Deposit Required",
  paid: "Deposit Paid",
}
export const MILESTONE_PAYMENT_STATUS_LABELS = {
  pending: "Pending",
  due: "Due",
  paid: "Paid",
  completed: "Completed",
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

export function recalculateAmountPaid({ milestones, depositStatus = "pending", depositAmount = 0 }) {
  const normalizedMilestones = normalizeMilestones(milestones)
  const paidMilestoneTotal = normalizedMilestones
    .filter((milestone) => ["paid", "completed"].includes(milestone.status))
    .reduce((sum, milestone) => sum + (toNumberOrNull(milestone.amount) ?? 0), 0)

  const includeDeposit = String(depositStatus ?? "").toLowerCase() === "paid"
  const deposit = includeDeposit ? toNumberOrNull(depositAmount) ?? 0 : 0
  return Number((paidMilestoneTotal + deposit).toFixed(2))
}

export function deriveCurrentMilestone(milestones) {
  const normalizedMilestones = normalizeMilestones(milestones).sort(
    (a, b) => a.sort_order - b.sort_order,
  )
  const due = normalizedMilestones.find((milestone) => milestone.status === "due")
  if (due?.title) {
    return due.title
  }

  const pending = normalizedMilestones.find((milestone) => milestone.status === "pending")
  if (pending?.title) {
    return pending.title
  }

  const completed = normalizedMilestones.find((milestone) => milestone.status === "completed")
  if (completed?.title) {
    return completed.title
  }

  return "Completed"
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
  depositStatus = "pending",
  amountPaid,
  milestones,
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
    suggestedAmountPaid: recalculateAmountPaid({
      milestones: normalizedMilestones,
      depositStatus: normalizedDepositStatus,
      depositAmount: calculateDepositAmount(total, percent) ?? 0,
    }),
    suggestedCurrentMilestone: deriveCurrentMilestone(normalizedMilestones),
  }
}

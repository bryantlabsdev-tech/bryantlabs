import {
  deriveMilestoneProgress,
  getMilestoneLifecycleLabel,
  getMilestonePaymentLabel,
  isMilestoneLocked,
  normalizeMilestoneStatus,
} from "../../lib/milestonePayments"
import { isMilestoneWaitingOnClient } from "./clientMilestoneHelpers"

const STATUS_PROGRESS = {
  draft: 5,
  in_progress: 28,
  awaiting_client_review: 52,
  approved: 62,
  payment_requested: 72,
  payment_submitted: 82,
  payment_verified: 92,
  completed: 100,
  blocked: 0,
}

const SYSTEM_STATE_LABELS = {
  draft: { label: "Queued", tone: "muted" },
  in_progress: { label: "Build in progress", tone: "active" },
  awaiting_client_review: { label: "Awaiting review", tone: "action" },
  approved: { label: "Approved", tone: "success" },
  payment_requested: { label: "Payment due", tone: "action" },
  payment_submitted: { label: "Payment submitted", tone: "pending" },
  payment_verified: { label: "Payment verified", tone: "success" },
  completed: { label: "Delivered", tone: "success" },
  blocked: { label: "On hold", tone: "danger" },
}

export function getMilestoneProgressPercent(status) {
  const key = normalizeMilestoneStatus(status)
  return STATUS_PROGRESS[key] ?? 10
}

function parseTime(value) {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

export function formatRelativeTime(iso) {
  const date = parseTime(iso)
  if (!date) return null
  const diffMs = Date.now() - date.getTime()
  const abs = Math.abs(diffMs)
  const minutes = Math.floor(abs / 60000)
  const hours = Math.floor(abs / 3600000)
  const days = Math.floor(abs / 86400000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`
  if (hours < 48) return `${hours}h ago`
  if (days < 14) return `${days}d ago`
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date)
}

export function formatTimestamp(iso) {
  const date = parseTime(iso)
  if (!date) return null
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date)
}

function pushActivity(events, { at, type, title, detail, milestoneId }) {
  const date = parseTime(at)
  if (!date) return
  events.push({
    id: `${type}-${milestoneId || ""}-${at}`,
    at: date.toISOString(),
    type,
    title,
    detail,
    milestoneId,
    relative: formatRelativeTime(at),
    absolute: formatTimestamp(at),
  })
}

export function buildActivityFeed(lead, milestones) {
  const events = []

  if (lead?.intro_link_sent_at) {
    pushActivity(events, {
      at: lead.intro_link_sent_at,
      type: "onboarding",
      title: "Intro link delivered",
      detail: "Strategy session scheduling enabled for your project.",
    })
  }

  if (lead?.deposit_paid_at) {
    pushActivity(events, {
      at: lead.deposit_paid_at,
      type: "payment",
      title: "Start deposit verified",
      detail: "Kickoff deposit recorded — delivery operations unlocked.",
    })
  }

  for (const milestone of milestones) {
    const name = milestone.title || "Milestone"
    if (milestone.started_at) {
      pushActivity(events, {
        at: milestone.started_at,
        type: "delivery",
        title: `Sprint started · ${name}`,
        detail: "Bryant Labs delivery team began active work on this phase.",
        milestoneId: milestone.id,
      })
    }
    if (milestone.delivered_at) {
      pushActivity(events, {
        at: milestone.delivered_at,
        type: "delivery",
        title: `QA package submitted · ${name}`,
        detail: "Deliverables uploaded and queued for your review.",
        milestoneId: milestone.id,
      })
    }
    if (milestone.approved_at) {
      pushActivity(events, {
        at: milestone.approved_at,
        type: "approval",
        title: `Milestone approved · ${name}`,
        detail: "Client approval recorded in the delivery ledger.",
        milestoneId: milestone.id,
      })
    }
    if (milestone.paid_at) {
      pushActivity(events, {
        at: milestone.paid_at,
        type: "payment",
        title: `Payment verified · ${name}`,
        detail: getMilestonePaymentLabel(milestone.status),
        milestoneId: milestone.id,
      })
    }
    if (milestone.completed_at) {
      pushActivity(events, {
        at: milestone.completed_at,
        type: "complete",
        title: `Milestone completed · ${name}`,
        detail: "Phase closed — next milestone unlocked in sequence.",
        milestoneId: milestone.id,
      })
    }
  }

  return events.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 12)
}

export function buildWorkspaceModel({
  lead,
  milestones,
  statusLabel,
  depositStatusLabel,
  milestonePaymentStatus,
}) {
  const progress = deriveMilestoneProgress(milestones)
  const pendingApprovals = milestones.filter(
    (m) => normalizeMilestoneStatus(m.status) === "awaiting_client_review",
  )
  const pendingPayments = milestones.filter((m) =>
    ["payment_requested", "payment_submitted"].includes(normalizeMilestoneStatus(m.status)),
  )
  const paymentVerification = milestones.find(
    (m) => normalizeMilestoneStatus(m.status) === "payment_submitted",
  )
  const deliveryQueue = milestones.filter((m) => {
    const s = normalizeMilestoneStatus(m.status)
    return ["in_progress", "awaiting_client_review", "approved", "payment_requested", "payment_submitted", "payment_verified"].includes(s)
  })
  const deliverableFiles = milestones
    .filter((m) => String(m.deliverable_note ?? "").trim())
    .map((m) => ({
      id: m.id,
      title: m.title || "Deliverable package",
      status: normalizeMilestoneStatus(m.status),
      statusLabel: getMilestoneLifecycleLabel(m.status),
      updatedAt: m.delivered_at || m.completed_at || m.started_at,
      excerpt: String(m.deliverable_note).trim().slice(0, 120),
    }))

  const sprintFocus =
    milestones.find((m) => normalizeMilestoneStatus(m.status) === "in_progress") ??
    milestones.find((m) => isMilestoneWaitingOnClient(m.status)) ??
    milestones.find((m) => !isMilestoneLocked(m.status) && normalizeMilestoneStatus(m.status) !== "draft")

  const activeMilestone =
    milestones.find((m) => isMilestoneWaitingOnClient(m.status)) ?? sprintFocus

  const systemStates = milestones
    .filter((m) => normalizeMilestoneStatus(m.status) !== "draft")
    .map((m) => {
      const key = normalizeMilestoneStatus(m.status)
      const meta = SYSTEM_STATE_LABELS[key] ?? SYSTEM_STATE_LABELS.in_progress
      return {
        id: m.id,
        milestoneTitle: m.title || "Milestone",
        ...meta,
        status: key,
      }
    })
    .slice(0, 6)

  const lastActivityAt =
    buildActivityFeed(lead, milestones)[0]?.at ??
    lead?.deposit_paid_at ??
    lead?.intro_link_sent_at ??
    null

  const projectRef = lead?.id ? String(lead.id).slice(-8).toUpperCase() : "—"
  const deliverableCount = deliverableFiles.length
  const inReviewCount = pendingApprovals.length
  const paidMilestones = milestones.filter((m) =>
    ["payment_verified", "completed"].includes(normalizeMilestoneStatus(m.status)),
  ).length

  return {
    progress,
    pendingApprovals,
    pendingPayments,
    paymentVerification,
    deliveryQueue,
    deliverableFiles,
    deliverableCount,
    sprintFocus,
    activeMilestone,
    systemStates,
    activityFeed: buildActivityFeed(lead, milestones),
    lastActivityAt,
    projectRef,
    inReviewCount,
    paidMilestones,
    statusLabel,
    depositStatusLabel,
    milestonePaymentStatus,
    opsSummary: {
      completionPercent: progress.percent,
      milestonesTotal: progress.total,
      milestonesCompleted: progress.completed,
      awaitingClient: milestones.filter((m) => isMilestoneWaitingOnClient(m.status)).length,
      activeBuild: milestones.filter((m) => normalizeMilestoneStatus(m.status) === "in_progress").length,
    },
  }
}

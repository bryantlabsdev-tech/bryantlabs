import { motion } from "framer-motion"
import { Check, CreditCard, FileText, Mail, MessageSquare, Shield, User } from "lucide-react"
import { ProgressBar } from "./ClientPortalShell"
import {
  formatRelativeTime,
  getMilestoneProgressPercent,
} from "./clientPortalWorkspaceModel"
import { siteSeo } from "../../config/seo"
import {
  getMilestoneDeliveryLabel,
  getMilestonePaymentLabel,
  isMilestoneLocked,
  normalizeMilestoneStatus,
} from "../../lib/milestonePayments"
import { isMilestoneWaitingOnClient } from "./clientMilestoneHelpers"

const CLIENT_MILESTONE_STATUS_LABELS = {
  draft: "Draft",
  in_progress: "In Progress",
  awaiting_client_review: "Awaiting Your Review",
  approved: "Approved",
  payment_requested: "Payment Due",
  payment_submitted: "Payment Submitted",
  payment_verified: "Payment Verified",
  completed: "Completed",
  blocked: "Blocked",
}

const CLIENT_TIMELINE_STEPS = [
  { key: "draft", label: "Draft", statuses: ["draft"] },
  { key: "in_progress", label: "In Progress", statuses: ["in_progress"] },
  { key: "review", label: "Review", statuses: ["awaiting_client_review"] },
  { key: "approved", label: "Approved", statuses: ["approved"] },
  { key: "payment", label: "Payment", statuses: ["payment_requested", "payment_submitted"] },
  { key: "verified", label: "Verified", statuses: ["payment_verified"] },
  { key: "complete", label: "Complete", statuses: ["completed", "blocked"] },
]

function formatCurrency(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatMaybe(value, fallback) {
  const text = String(value ?? "").trim()
  return text || fallback
}

function buildClientMailto({ subject, body }) {
  const params = new URLSearchParams()
  if (subject) params.set("subject", subject)
  if (body) params.set("body", body)
  const query = params.toString()
  return `mailto:${siteSeo.contactEmail}${query ? `?${query}` : ""}`
}

function getClientMilestoneLabel(status) {
  const key = normalizeMilestoneStatus(status)
  return CLIENT_MILESTONE_STATUS_LABELS[key] ?? "In Progress"
}

function getClientMilestoneBadgeClass(status) {
  const key = normalizeMilestoneStatus(status)
  const map = {
    draft: "border-white/15 bg-white/5 text-white/70",
    in_progress: "border-violet-300/25 bg-violet-500/10 text-violet-100",
    awaiting_client_review: "border-amber-300/30 bg-amber-500/12 text-amber-100",
    approved: "border-blue-300/30 bg-blue-500/12 text-blue-100",
    payment_requested: "border-cyan-300/35 bg-cyan-500/12 text-cyan-100",
    payment_submitted: "border-indigo-300/30 bg-indigo-500/12 text-indigo-100",
    payment_verified: "border-emerald-300/30 bg-emerald-500/12 text-emerald-100",
    completed: "border-emerald-300/35 bg-emerald-500/15 text-emerald-100",
    blocked: "border-rose-300/30 bg-rose-500/12 text-rose-100",
  }
  return map[key] ?? map.in_progress
}

function getClientTimelineStepIndex(status) {
  const key = normalizeMilestoneStatus(status)
  const index = CLIENT_TIMELINE_STEPS.findIndex((step) => step.statuses.includes(key))
  return index >= 0 ? index : 0
}

function isPreviousMilestoneComplete(milestones, index) {
  if (index === 0) return true
  return normalizeMilestoneStatus(milestones[index - 1]?.status) === "completed"
}

function isMilestoneSequenceLocked(milestones, index) {
  if (index === 0) return false
  return !isPreviousMilestoneComplete(milestones, index)
}

function getClientNextStepGuidance({ milestone, locked, waitingOnTeam }) {
  if (locked) {
    return {
      tone: "muted",
      title: "Locked",
      body: "This milestone unlocks after the previous milestone is complete.",
    }
  }
  if (waitingOnTeam) {
    return {
      tone: "waiting",
      title: "Waiting on Bryant Labs",
      body: "Your team is preparing the next deliverable. No action needed right now.",
    }
  }

  const status = normalizeMilestoneStatus(milestone?.status)
  const map = {
    draft: {
      tone: "waiting",
      title: "Not started yet",
      body: "Bryant Labs will begin this phase once prior milestones and kickoff requirements are met.",
    },
    in_progress: {
      tone: "waiting",
      title: "Work in progress",
      body: "Your team is building this milestone. You will be notified when it is ready for review.",
    },
    awaiting_client_review: {
      tone: "action",
      title: "Your review is needed",
      body: "Review the deliverables below. Approve when everything looks correct, or contact us with feedback.",
    },
    approved: {
      tone: "waiting",
      title: "Approved — payment coming",
      body: "Thank you for approving. Bryant Labs will send payment instructions when billing is ready.",
    },
    payment_requested: {
      tone: "action",
      title: "Payment due",
      body: "Submit your payment using the instructions below, then confirm payment so we can verify and continue.",
    },
    payment_submitted: {
      tone: "waiting",
      title: "Payment submitted",
      body: "We received your confirmation and are verifying payment. Delivery continues once verified.",
    },
    payment_verified: {
      tone: "waiting",
      title: "Payment verified",
      body: "Payment is verified. Bryant Labs is wrapping up final delivery for this milestone.",
    },
    completed: {
      tone: "complete",
      title: "Complete",
      body: "This milestone is finished. Your next milestone is now in focus.",
    },
    blocked: {
      tone: "muted",
      title: "On hold",
      body: "This milestone is paused. Contact Bryant Labs if you have questions.",
    },
  }

  return map[status] ?? map.in_progress
}

function ClientMilestoneTimeline({ status }) {
  const currentIndex = getClientTimelineStepIndex(status)
  const normalized = normalizeMilestoneStatus(status)

  return (
    <ol className="mt-3 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-7">
      {CLIENT_TIMELINE_STEPS.map((step, index) => {
        const isCurrent = step.statuses.includes(normalized)
        const isComplete = index < currentIndex
        return (
          <li
            key={step.key}
            className={`rounded-lg border px-2 py-1.5 text-center text-[10px] leading-tight sm:text-[11px] ${
              isCurrent
                ? "border-cyan-300/35 bg-cyan-500/12 text-cyan-100 shadow-[0_0_20px_-14px_rgba(34,211,238,0.9)]"
                : isComplete
                  ? "border-emerald-300/30 bg-emerald-500/10 text-emerald-100"
                  : "border-white/10 bg-black/20 text-white/55"
            }`}
          >
            {step.label}
          </li>
        )
      })}
    </ol>
  )
}

export function ApprovalConfirmModal({ milestone, onClose, onConfirm }) {
  if (!milestone) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="w-full max-w-md rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.1] to-black/50 p-6 shadow-[0_24px_50px_-28px_rgba(0,0,0,0.95)]"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-cyan-100/80">Confirm approval</p>
        <h2 className="mt-2 text-xl font-semibold text-white">
          Approve {milestone.title || "this milestone"}?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-white/75">
          By approving, you confirm deliverables for this milestone meet expectations. Bryant Labs will
          follow up with payment instructions when billing is ready.
        </p>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"
        >
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-5 py-2.5 text-sm font-medium text-white/85 transition hover:border-white/30 hover:text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-white/90"
          >
            <Check className="h-4 w-4" />
            Confirm approval
          </button>
        </motion.div>
      </motion.div>
    </div>
  )
}

function ClientMilestoneCard({ milestone, index, milestones, clientName, companyName, onRequestApprove }) {
  const status = normalizeMilestoneStatus(milestone.status)
  const locked = isMilestoneSequenceLocked(milestones, index) || status === "blocked"
  const completed = isMilestoneLocked(status)
  const waitingOnTeam = !locked && !isMilestoneWaitingOnClient(status) && !completed
  const guidance = getClientNextStepGuidance({ milestone, locked, waitingOnTeam })
  const canApprove = !locked && status === "awaiting_client_review"
  const canSubmitPayment = !locked && status === "payment_requested"
  const paymentLabel = formatMaybe(milestone.payment_stage_label, getMilestonePaymentLabel(status))
  const deliveryLabel = formatMaybe(milestone.delivery_stage_label, getMilestoneDeliveryLabel(status))

  const guidanceToneClass =
    guidance.tone === "action"
      ? "border-amber-400/20 bg-amber-500/10"
      : guidance.tone === "complete"
        ? "border-emerald-400/20 bg-emerald-500/10"
        : guidance.tone === "waiting"
          ? "border-cyan-400/15 bg-cyan-500/8"
          : "border-white/10 bg-black/20"

  const guidanceTextClass =
    guidance.tone === "action"
      ? "text-amber-100/90"
      : guidance.tone === "complete"
        ? "text-emerald-100/90"
        : guidance.tone === "waiting"
          ? "text-cyan-100/85"
          : "text-white/65"

  const mailtoSubjectBase = `[Portal] ${companyName || clientName || "Client"} — ${milestone.title || `Milestone ${index + 1}`}`

  return (
    <article
      className={`rounded-2xl border p-4 transition ${
        locked
          ? "border-white/8 bg-black/15 opacity-75"
          : isMilestoneWaitingOnClient(status)
            ? "border-cyan-300/25 bg-cyan-500/[0.06] shadow-[0_0_32px_-22px_rgba(34,211,238,0.85)]"
            : "border-white/10 bg-black/20"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
        >
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Milestone {index + 1}</p>
          <h3 className="mt-1 text-base font-semibold text-white sm:text-lg">
            {milestone.title || `Milestone ${index + 1}`}
          </h3>
        </motion.div>
        <span
          className={`inline-flex shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] ${getClientMilestoneBadgeClass(status)}`}
        >
          {getClientMilestoneLabel(status)}
        </span>
      </div>

      <div className="mt-2 flex flex-wrap gap-2">
        <span className="rounded-full border border-cyan-300/20 bg-cyan-500/10 px-2 py-0.5 text-[10px] text-cyan-100/90">
          Payment: {paymentLabel}
        </span>
        <span className="rounded-full border border-indigo-300/20 bg-indigo-500/10 px-2 py-0.5 text-[10px] text-indigo-100/90">
          Delivery: {deliveryLabel}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-white/50">
        <span className="inline-flex items-center gap-1 text-white/70">
          <User className="h-3 w-3" />
          Bryant Labs Delivery
        </span>
        <span className="inline-flex items-center gap-1">
          <Shield className="h-3 w-3 text-indigo-300/80" />
          Approval:{" "}
          {status === "awaiting_client_review"
            ? "Pending"
            : ["approved", "payment_requested", "payment_submitted", "payment_verified", "completed"].includes(
                  status,
                )
              ? "Complete"
              : "—"}
        </span>
        <span>{milestone.deliverable_note ? "1 deliverable" : "0 deliverables"}</span>
      </div>

      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-[10px] text-white/45">
          <span>Phase completion</span>
          <span className="font-medium text-white/75">{getMilestoneProgressPercent(status)}%</span>
        </div>
        <ProgressBar percent={getMilestoneProgressPercent(status)} />
      </div>

      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {milestone.started_at ? (
          <li className="rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1.5 text-[10px] text-white/55">
            <span className="text-white/40">Started · </span>
            {formatRelativeTime(milestone.started_at)}
          </li>
        ) : null}
        {milestone.delivered_at ? (
          <li className="rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1.5 text-[10px] text-white/55">
            <span className="text-white/40">Delivered · </span>
            {formatRelativeTime(milestone.delivered_at)}
          </li>
        ) : null}
        {milestone.approved_at ? (
          <li className="rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1.5 text-[10px] text-white/55">
            <span className="text-white/40">Approved · </span>
            {formatRelativeTime(milestone.approved_at)}
          </li>
        ) : null}
        {milestone.paid_at ? (
          <li className="rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1.5 text-[10px] text-white/55">
            <span className="text-white/40">Paid · </span>
            {formatRelativeTime(milestone.paid_at)}
          </li>
        ) : null}
        {milestone.completed_at ? (
          <li className="rounded-lg border border-white/[0.08] bg-black/20 px-2.5 py-1.5 text-[10px] text-white/55">
            <span className="text-white/40">Completed · </span>
            {formatRelativeTime(milestone.completed_at)}
          </li>
        ) : null}
      </ul>

      <ClientMilestoneTimeline status={status} />

      <div className={`mt-3 rounded-2xl border px-3 py-2.5 ${guidanceToneClass}`}>
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/55">Next step</p>
        <p className="mt-1 text-sm font-medium text-white">{guidance.title}</p>
        <p className={`mt-1 text-xs leading-relaxed ${guidanceTextClass}`}>{guidance.body}</p>
      </div>

      {milestone.description ? (
        <p className="mt-3 text-xs leading-relaxed text-white/65">{milestone.description}</p>
      ) : null}

      {milestone.deliverable_note ? (
        <div
          id={`milestone-${milestone.id}-deliverables`}
          className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] p-3"
        >
          <p className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
            <FileText className="h-3.5 w-3.5" />
            Deliverables
          </p>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-white/75">
            {milestone.deliverable_note}
          </p>
        </div>
      ) : null}

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60"
      >
        <span className="font-medium text-cyan-100/90">{formatCurrency(milestone.amount)}</span>
        {milestone.due_date ? (
          <span>
            Due{" "}
            {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
              new Date(milestone.due_date),
            )}
          </span>
        ) : null}
      </motion.div>

      <div className="mt-4 flex flex-wrap gap-2">
        {canApprove ? (
          <button
            type="button"
            onClick={() => onRequestApprove(milestone)}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-ink transition hover:bg-white/90 sm:text-sm"
          >
            <Check className="h-3.5 w-3.5" />
            Approve milestone
          </button>
        ) : null}
        {canSubmitPayment ? (
          <a
            href={buildClientMailto({
              subject: `${mailtoSubjectBase} — Payment confirmation`,
              body: `Hi Bryant Labs,\n\nI submitted payment for "${milestone.title || `Milestone ${index + 1}`}" (${formatCurrency(milestone.amount)}).\n\nPayment method / reference:\n\nDate paid:\n\nThank you,\n${clientName || "Client"}`,
            })}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-cyan-300/35 bg-cyan-500/15 px-4 py-2 text-xs font-medium text-cyan-50 transition hover:border-cyan-200/50 hover:bg-cyan-500/25 sm:text-sm"
          >
            <CreditCard className="h-3.5 w-3.5" />
            Confirm payment sent
          </a>
        ) : null}
        {milestone.deliverable_note ? (
          <a
            href={`#milestone-${milestone.id}-deliverables`}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-white/85 transition hover:border-white/30 hover:text-white sm:text-sm"
          >
            <FileText className="h-3.5 w-3.5" />
            View deliverables
          </a>
        ) : null}
        <a
          href={buildClientMailto({
            subject: `${mailtoSubjectBase} — Question`,
            body: `Hi Bryant Labs,\n\nI have a question about "${milestone.title || `Milestone ${index + 1}`}":\n\n`,
          })}
          className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs font-medium text-white/85 transition hover:border-white/30 hover:text-white sm:text-sm"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          Contact Bryant Labs
        </a>
      </div>
    </article>
  )
}

export function PaymentDueSection({ milestone, clientName, companyName, SurfaceCard }) {
  if (!milestone || normalizeMilestoneStatus(milestone.status) !== "payment_requested") {
    return null
  }

  const mailto = buildClientMailto({
    subject: `[Portal] ${companyName || clientName || "Client"} — Payment for ${milestone.title || "milestone"}`,
    body: `Hi Bryant Labs,\n\nI submitted payment for "${milestone.title}" (${formatCurrency(milestone.amount)}).\n\nPayment method / reference:\n\nDate paid:\n\nThank you,\n${clientName || "Client"}`,
  })

  return (
    <SurfaceCard delay={0.2} className="mt-4 border-cyan-300/20">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cyan-300/30 bg-cyan-500/15 text-cyan-100">
          <CreditCard className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100/80">Payment due</p>
          <h2 className="mt-1 text-xl font-semibold text-white">{milestone.title || "Milestone payment"}</h2>
          <p className="mt-2 text-3xl font-semibold text-white">{formatCurrency(milestone.amount)}</p>
          <p className="mt-3 text-sm leading-relaxed text-white/75">
            Bryant Labs has requested payment for this milestone. Use your agreed payment method, then
            confirm below so we can verify and continue delivery.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-white/70">
            <li className="flex gap-2">
              <span className="text-cyan-200/90">1.</span>
              Send payment for the amount shown above.
            </li>
            <li className="flex gap-2">
              <span className="text-cyan-200/90">2.</span>
              Include your project name in the payment memo when possible.
            </li>
            <li className="flex gap-2">
              <span className="text-cyan-200/90">3.</span>
              Click confirm payment sent so Bryant Labs can verify.
            </li>
          </ul>
          <a
            href={mailto}
            className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-medium text-ink transition hover:bg-white/90"
          >
            <Mail className="h-4 w-4" />
            Confirm payment sent
          </a>
        </div>
      </div>
    </SurfaceCard>
  )
}

export function ClientMilestonesPanel({
  milestones,
  milestoneNotes,
  milestoneNotesFallback,
  clientName,
  companyName,
  onRequestApprove,
  SurfaceCard,
}) {
  return (
    <SurfaceCard delay={0.27} className="mt-4">
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">Delivery ledger</p>
      <h2 className="mt-1 text-base font-semibold text-white">Milestone operations</h2>
      <p className="mt-2 text-xs text-white/55">
        Progress, timestamps, approval state, and payment status for each delivery phase.
      </p>
      {milestoneNotes !== milestoneNotesFallback ? (
        <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/10 bg-black/20 p-3 text-sm leading-relaxed text-white/80">
          {milestoneNotes}
        </p>
      ) : null}
      <div className="mt-4 grid gap-4">
        {milestones.length === 0 ? (
          <p className="text-sm text-white/60">
            Your milestone schedule will appear once delivery phases are finalized.
          </p>
        ) : (
          milestones.map((milestone, index) => (
            <div key={milestone.id || `${milestone.title}-${index}`} id={`milestone-${milestone.id}`}>
              <ClientMilestoneCard
                milestone={milestone}
                index={index}
                milestones={milestones}
                clientName={clientName}
                companyName={companyName}
                onRequestApprove={onRequestApprove}
              />
            </div>
          ))
        )}
      </div>
    </SurfaceCard>
  )
}

export function ClientActionBanner({ milestone, SurfaceCard }) {
  if (!milestone || !isMilestoneWaitingOnClient(milestone.status)) {
    return null
  }

  const isPayment = normalizeMilestoneStatus(milestone.status) === "payment_requested"

  return (
    <SurfaceCard className="mt-5 border-amber-300/20" delay={0.04}>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-100/80">Action needed</p>
      <p className="mt-2 text-lg font-semibold text-white">
        {isPayment
          ? `Payment due: ${milestone.title || "Milestone"}`
          : `Review ready: ${milestone.title || "Milestone"}`}
      </p>
      <p className="mt-2 text-sm text-white/75">
        {isPayment
          ? "Submit and confirm your milestone payment to keep delivery on schedule."
          : "Review deliverables and approve when everything looks correct."}
      </p>
    </SurfaceCard>
  )
}

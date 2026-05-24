import { motion } from "framer-motion"
import {
  canTransitionMilestone,
  findFocusMilestone,
  getMilestoneLifecycleLabel,
  getMilestoneStepperIndex,
  isMilestoneLocked,
  MILESTONE_STEPPER_STEPS,
} from "../../lib/milestonePayments"
import Button from "../ui/Button"

const PORTAL_PAYMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "invoice_sent", label: "Invoice Sent" },
  { value: "deposit_paid", label: "Deposit Paid" },
  { value: "paid_in_full", label: "Paid in Full" },
  { value: "overdue", label: "Overdue" },
]

const DEPOSIT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "due", label: "Due" },
  { value: "paid", label: "Paid" },
]

const MILESTONE_FORM_LABEL =
  "text-[11px] font-medium uppercase tracking-[0.14em] text-white/50"
const MILESTONE_FORM_INPUT =
  "mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-cyan-400/40"
const MILESTONE_FORM_INPUT_READONLY =
  "mt-2 min-h-11 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/90 outline-none"

const MILESTONE_ACTIONS = [
  { id: "send_review", label: "Send for client review", nextStatus: "awaiting_client_review" },
  { id: "approve", label: "Mark approved", nextStatus: "approved" },
  { id: "request_payment", label: "Mark payment due", nextStatus: "payment_requested" },
  { id: "payment_submitted", label: "Mark payment sent", nextStatus: "payment_submitted" },
  { id: "verify_payment", label: "Mark paid / verified", nextStatus: "payment_verified" },
  { id: "complete", label: "Complete milestone", nextStatus: "completed" },
  { id: "start_work", label: "Start work", nextStatus: "in_progress" },
  { id: "reopen", label: "Reopen milestone", nextStatus: "in_progress" },
]

function formatCurrency(amount) {
  const parsed = Number(amount)
  if (!Number.isFinite(parsed)) {
    return "—"
  }

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(parsed)
}

function formatDueDate(value) {
  if (!value) {
    return "No due date"
  }

  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) {
    return "No due date"
  }

  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(date)
}

function getMilestoneNextStepCopy(status) {
  const key = String(status ?? "").trim().toLowerCase()
  const map = {
    draft: "Start work when this milestone is ready and the deposit is paid.",
    in_progress: "Finish implementation, then send this milestone to the client for review.",
    awaiting_client_review: "Client feedback is pending. Mark approved once the client confirms.",
    approved: "Client approved this milestone. Mark payment due before completion.",
    payment_requested: "Payment is due. Confirm once the client has sent it.",
    payment_submitted: "Payment was sent. Verify funds before marking paid.",
    payment_verified: "Payment is verified. You can complete this milestone.",
    completed: "Milestone is complete. The next phase can begin.",
    blocked: "This milestone is on hold. Resolve blockers before continuing.",
  }
  return map[key] || "Move this milestone to the next stage when requirements are met."
}

function getVisibleMilestoneActions({ status, depositStatus, previousComplete }) {
  const items = []
  const normalizedStatus = String(status ?? "").toLowerCase()
  const lockedByDependency =
    !previousComplete && normalizedStatus !== "completed" && normalizedStatus !== "draft"

  if (lockedByDependency) {
    return items
  }

  for (const action of MILESTONE_ACTIONS) {
    const transition = canTransitionMilestone({
      fromStatus: normalizedStatus,
      toStatus: action.nextStatus,
      depositStatus,
    })

    if (!transition.ok) {
      continue
    }

    if (action.id === "start_work" && normalizedStatus !== "draft" && normalizedStatus !== "blocked") {
      continue
    }
    if (action.id === "send_review" && normalizedStatus !== "in_progress") {
      continue
    }
    if (action.id === "approve" && normalizedStatus !== "awaiting_client_review") {
      continue
    }
    if (action.id === "request_payment" && normalizedStatus !== "approved") {
      continue
    }
    if (action.id === "payment_submitted" && normalizedStatus !== "payment_requested") {
      continue
    }
    if (action.id === "verify_payment" && normalizedStatus !== "payment_submitted") {
      continue
    }
    if (action.id === "complete" && normalizedStatus !== "payment_verified") {
      continue
    }
    if (action.id === "reopen" && normalizedStatus !== "completed") {
      continue
    }

    items.push(action)
  }

  return items
}

function InvestmentSummaryCard({ label, value, detail }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.07] to-black/35 p-4 sm:p-5">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/50">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-[1.65rem]">{value}</p>
      {detail ? <p className="mt-1.5 text-xs text-white/45">{detail}</p> : null}
    </div>
  )
}

function MilestoneWorkflowStepper({ focusStatus = "draft" }) {
  const normalized = String(focusStatus ?? "draft").toLowerCase()
  const activeIndex = getMilestoneStepperIndex(normalized)
  const isOnHold = normalized === "blocked"

  return (
    <motion.div className="rounded-2xl border border-white/10 bg-black/20 px-3 py-4 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-white/50">
          Milestone workflow
        </p>
        {isOnHold ? (
          <span className="rounded-full border border-amber-300/30 bg-amber-500/12 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-amber-100">
            On Hold
          </span>
        ) : null}
      </div>
      <ol className="mt-4 flex gap-1 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {MILESTONE_STEPPER_STEPS.map((step, index) => {
          const isComplete = activeIndex >= 0 && index < activeIndex
          const isCurrent = activeIndex >= 0 && index === activeIndex

          return (
            <li
              key={step.id}
              className="flex min-w-[4.25rem] flex-1 flex-col items-center gap-2 text-center sm:min-w-[4.75rem]"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                  isCurrent
                    ? "border-cyan-300/50 bg-cyan-500/20 text-cyan-50"
                    : isComplete
                      ? "border-emerald-300/35 bg-emerald-500/15 text-emerald-100"
                      : "border-white/12 bg-black/30 text-white/45"
                }`}
                aria-current={isCurrent ? "step" : undefined}
              >
                {isComplete ? "✓" : index + 1}
              </span>
              <span
                className={`text-[10px] font-medium leading-tight sm:text-[11px] ${
                  isCurrent
                    ? "text-cyan-100"
                    : isComplete
                      ? "text-emerald-100/90"
                      : "text-white/45"
                }`}
              >
                {step.label}
              </span>
            </li>
          )
        })}
      </ol>
    </motion.div>
  )
}

function MilestoneRoadmapRow({
  milestone,
  index,
  milestones,
  depositStatus,
  showAdvanced,
  onUpdate,
  onTransition,
  onRemove,
}) {
  const status = String(milestone.status ?? "draft").toLowerCase()
  const locked =
    index > 0 && milestones[index - 1]?.status !== "completed" && status !== "completed"
  const statusLabel = getMilestoneLifecycleLabel(status)
  const actions = getVisibleMilestoneActions({
    status,
    depositStatus,
    previousComplete: index === 0 || milestones[index - 1]?.status === "completed",
  })

  return (
    <article className="rounded-2xl border border-white/10 bg-black/25 p-3 sm:p-4">
      {locked ? (
        <p className="mb-3 text-xs text-amber-100/90">
          Unlocks when the previous milestone is completed.
        </p>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <label className={MILESTONE_FORM_LABEL}>Phase</label>
            <input
              type="text"
              value={milestone.title}
              onChange={(event) => onUpdate(index, "title", event.target.value)}
              placeholder="e.g. Dashboard MVP delivery"
              disabled={isMilestoneLocked(milestone.status)}
              className={MILESTONE_FORM_INPUT}
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className={MILESTONE_FORM_LABEL}>Amount</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={milestone.amount}
                onChange={(event) => onUpdate(index, "amount", event.target.value)}
                placeholder="0"
                disabled={isMilestoneLocked(milestone.status)}
                className={MILESTONE_FORM_INPUT}
              />
            </div>
            <div>
              <label className={MILESTONE_FORM_LABEL}>Due date</label>
              <input
                type="date"
                value={milestone.due_date || ""}
                onChange={(event) => onUpdate(index, "due_date", event.target.value)}
                disabled={isMilestoneLocked(milestone.status)}
                className={MILESTONE_FORM_INPUT}
              />
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end sm:pt-6">
          <span className="inline-flex min-h-9 items-center justify-center rounded-full border border-white/12 bg-white/5 px-3 text-xs font-medium text-white/85">
            {statusLabel}
          </span>
          <p className="text-center text-[11px] text-white/45 sm:text-right">
            {formatDueDate(milestone.due_date)}
          </p>
        </div>
      </div>

      {actions.length > 0 ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {actions.map((action) => (
            <Button
              key={action.id}
              variant="secondary"
              className="min-h-11 w-full px-3 py-2.5 text-xs sm:w-auto"
              onClick={() => onTransition(index, action.nextStatus, action.label)}
            >
              {action.label}
            </Button>
          ))}
        </div>
      ) : null}

      {showAdvanced ? (
        <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Advanced milestone details</p>
          <p className="text-xs leading-relaxed text-white/60">{getMilestoneNextStepCopy(status)}</p>
          <textarea
            rows={2}
            value={milestone.description}
            onChange={(event) => onUpdate(index, "description", event.target.value)}
            placeholder="What is being delivered in this milestone?"
            disabled={isMilestoneLocked(milestone.status)}
            className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/40"
          />
          <textarea
            rows={2}
            value={milestone.deliverable_note || ""}
            onChange={(event) => onUpdate(index, "deliverable_note", event.target.value)}
            placeholder="Client-facing handoff notes (optional)"
            disabled={isMilestoneLocked(milestone.status)}
            className="w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm text-white outline-none focus:border-cyan-400/40"
          />
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={milestone.id}
              onChange={(event) => onUpdate(index, "id", event.target.value)}
              placeholder="Milestone ID"
              disabled={isMilestoneLocked(milestone.status)}
              className={MILESTONE_FORM_INPUT}
            />
            <input
              type="number"
              min="1"
              step="1"
              value={milestone.sort_order}
              onChange={(event) => onUpdate(index, "sort_order", event.target.value)}
              placeholder="Sort order"
              disabled={isMilestoneLocked(milestone.status)}
              className={MILESTONE_FORM_INPUT}
            />
            <label className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/10 bg-black/30 px-3 text-xs text-white/75">
              <input
                type="checkbox"
                checked={milestone.client_visible !== false}
                onChange={(event) => onUpdate(index, "client_visible", event.target.checked)}
                disabled={isMilestoneLocked(milestone.status)}
                className="h-4 w-4 rounded border-white/20 bg-black/20 accent-cyan-300"
              />
              Visible to client
            </label>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["started_at", "Started at"],
              ["delivered_at", "Delivered at"],
              ["approved_at", "Approved at"],
              ["paid_at", "Paid at"],
              ["completed_at", "Completed at"],
            ].map(([field, label]) => (
              <div key={field}>
                <label className={MILESTONE_FORM_LABEL}>{label}</label>
                <input
                  type="datetime-local"
                  value={milestone[field] || ""}
                  onChange={(event) => onUpdate(index, field, event.target.value)}
                  disabled={isMilestoneLocked(milestone.status)}
                  className={MILESTONE_FORM_INPUT}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <Button
              variant="secondary"
              className="min-h-11 px-3 py-2 text-xs"
              onClick={() => onRemove(index)}
              disabled={isMilestoneLocked(milestone.status)}
            >
              Remove milestone
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-3 flex justify-end">
          <Button
            variant="secondary"
            className="min-h-11 px-3 py-2 text-xs"
            onClick={() => onRemove(index)}
            disabled={isMilestoneLocked(milestone.status)}
          >
            Remove
          </Button>
        </div>
      )}
    </article>
  )
}

export default function LeadMilestonePaymentsSection({
  totalProjectAmount,
  depositAmount,
  depositPercent,
  remainingBalance,
  amountPaid,
  totalProjectAmountInput,
  onTotalProjectAmountChange,
  depositPercentInput,
  onDepositPercentChange,
  depositStatus,
  onDepositStatusChange,
  depositPaidAt,
  onMarkDepositPaid,
  suggestedCurrentMilestone,
  draftMilestones,
  paymentStatus,
  onPaymentStatusChange,
  milestones,
  onUpdateMilestone,
  onAddMilestone,
  onRemoveMilestone,
  onMilestoneTransition,
  milestoneNotes,
  onMilestoneNotesChange,
  nextMilestoneDue,
  validation,
  showAdvancedFields,
  onToggleAdvancedFields,
}) {
  const focusMilestone = findFocusMilestone(draftMilestones)
  const stepperFocusStatus = focusMilestone?.status ?? "draft"

  return (
    <>
      <p className="text-sm leading-relaxed text-white/60">
        Start with a 25% deposit. Remaining payments are tied to approved milestones.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <InvestmentSummaryCard
          label="Project Investment"
          value={formatCurrency(totalProjectAmount)}
          detail="Total agreed project value"
        />
        <InvestmentSummaryCard
          label={`${depositPercent}% Start Deposit`}
          value={formatCurrency(depositAmount)}
          detail={depositStatus === "paid" ? "Deposit received" : "Due before work begins"}
        />
        <InvestmentSummaryCard
          label="Remaining Balance"
          value={formatCurrency(remainingBalance)}
          detail={`${formatCurrency(amountPaid)} paid to date`}
        />
      </div>

      <div className="mt-5">
        <MilestoneWorkflowStepper focusStatus={stepperFocusStatus} />
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div>
          <label className={MILESTONE_FORM_LABEL}>Project Investment</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={totalProjectAmountInput}
            onChange={(event) => onTotalProjectAmountChange(event.target.value)}
            className={MILESTONE_FORM_INPUT}
          />
        </div>
        <div>
          <label className={MILESTONE_FORM_LABEL}>Deposit Percent</label>
          <input
            type="number"
            min="0"
            step="1"
            value={depositPercentInput}
            onChange={(event) => onDepositPercentChange(event.target.value)}
            className={MILESTONE_FORM_INPUT}
          />
        </div>
        <div>
          <label className={MILESTONE_FORM_LABEL}>Amount Paid</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={String(amountPaid)}
            readOnly
            className={MILESTONE_FORM_INPUT_READONLY}
          />
        </div>
        <div>
          <label className={MILESTONE_FORM_LABEL}>Deposit Status</label>
          <select
            value={depositStatus}
            onChange={(event) => onDepositStatusChange(event.target.value)}
            className={MILESTONE_FORM_INPUT}
          >
            {DEPOSIT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value} className="bg-elevated text-white">
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={MILESTONE_FORM_LABEL}>Current Milestone</label>
          <input
            type="text"
            value={suggestedCurrentMilestone}
            readOnly
            className={MILESTONE_FORM_INPUT_READONLY}
          />
        </div>
        <div>
          <label className={MILESTONE_FORM_LABEL}>Billing Status</label>
          <select
            value={paymentStatus}
            onChange={(event) => onPaymentStatusChange(event.target.value)}
            className={MILESTONE_FORM_INPUT}
          >
            {PORTAL_PAYMENT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value} className="bg-elevated text-white">
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <Button
          variant="secondary"
          className="min-h-11 w-full px-4 py-2.5 text-sm sm:w-auto"
          onClick={onMarkDepositPaid}
          disabled={depositStatus === "paid"}
        >
          Mark deposit paid
        </Button>
        <p className="text-xs text-white/55">
          {depositPaidAt
            ? `Deposit paid ${new Intl.DateTimeFormat(undefined, {
                dateStyle: "medium",
                timeStyle: "short",
              }).format(new Date(depositPaidAt))}`
            : "Timestamp appears when the deposit is marked paid."}
        </p>
      </div>

      <div className="mt-6 rounded-2xl border border-white/10 bg-black/20 p-3 sm:p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-white">Milestone schedule</p>
            <p className="mt-1 text-xs text-white/50">
              {nextMilestoneDue
                ? `Next payment: ${nextMilestoneDue.title || "Milestone"} (${formatCurrency(nextMilestoneDue.amount)})`
                : "Milestones will appear here once the project phase begins."}
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              className="min-h-11 w-full px-3 py-2.5 text-xs sm:w-auto"
              onClick={onToggleAdvancedFields}
            >
              {showAdvancedFields ? "Hide advanced fields" : "Show advanced fields"}
            </Button>
            <Button
              variant="secondary"
              className="min-h-11 w-full px-3 py-2.5 text-xs sm:w-auto"
              onClick={onAddMilestone}
            >
              Add milestone
            </Button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {milestones.length === 0 ? (
            <p className="rounded-xl border border-dashed border-white/12 bg-black/20 px-4 py-6 text-center text-sm text-white/50">
              Milestones will appear here once the project phase begins.
            </p>
          ) : (
            milestones.map((milestone, index) => (
              <MilestoneRoadmapRow
                key={`${milestone.id || "ms"}-${index}`}
                milestone={milestone}
                index={index}
                milestones={milestones}
                depositStatus={depositStatus}
                showAdvanced={showAdvancedFields}
                onUpdate={onUpdateMilestone}
                onTransition={onMilestoneTransition}
                onRemove={onRemoveMilestone}
              />
            ))
          )}
        </div>
      </div>

      <label className="mt-6 block">
        <span className={MILESTONE_FORM_LABEL}>Milestone notes</span>
        <textarea
          rows={3}
          value={milestoneNotes}
          onChange={(event) => onMilestoneNotesChange(event.target.value)}
          className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-cyan-400/40"
        />
      </label>

      <p className="mt-3 text-xs text-white/40">
        Deposit, remaining balance, and payments update automatically as milestones progress.
      </p>
      {validation.warnings.length > 0 ? (
        <p className="mt-3 text-sm text-amber-100">{validation.warnings[0]}</p>
      ) : null}
      {validation.errors.length > 0 ? (
        <p className="mt-3 text-sm text-rose-100">{validation.errors[0]}</p>
      ) : null}
    </>
  )
}

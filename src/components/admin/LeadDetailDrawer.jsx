import { AnimatePresence, motion } from "framer-motion"
import { Calendar, Check, Copy, Mail, Phone, X } from "lucide-react"
import { useEffect, useState } from "react"
import { useLeadActivities } from "../../hooks/useLeadActivities"
import {
  formatFollowUpLine,
  formatLastContactedLine,
  formatUpdatedAtLine,
  getLeadNextAction,
  getLeadSurfaceBadges,
} from "../../lib/crmLeadHelpers"
import {
  MILESTONE_STATUS_VALUES,
  calculateDepositAmount,
  calculateRemainingBalance,
  findNextPaymentDue,
  normalizeMilestones,
  toNumberOrNull,
  validateMilestonePaymentModel,
} from "../../lib/milestonePayments"
import { digitsForTelHref } from "../../lib/optionalPhone"
import Button from "../ui/Button"
import LeadSurfaceBadges from "./LeadSurfaceBadges"
import StatusSelect from "./StatusSelect"

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: "full",
  timeStyle: "short",
})

const PORTAL_PROJECT_STATUS_OPTIONS = [
  { value: "intake_received", label: "Intake Received" },
  { value: "in_review", label: "In Review" },
  { value: "proposal_sent", label: "Proposal Sent" },
  { value: "active_build", label: "Active Build" },
  { value: "awaiting_approval", label: "Awaiting Approval" },
  { value: "completed", label: "Completed" },
  { value: "on_hold", label: "On Hold" },
  { value: "archived", label: "Archived" },
]

const PORTAL_PAYMENT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "invoice_sent", label: "Invoice Sent" },
  { value: "deposit_paid", label: "Deposit Paid" },
  { value: "paid_in_full", label: "Paid in Full" },
  { value: "overdue", label: "Overdue" },
]

const PORTAL_MILESTONE_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "due", label: "Due" },
  { value: "paid", label: "Paid" },
  { value: "completed", label: "Completed" },
]

const DEFAULT_MILESTONE = {
  id: "",
  title: "",
  description: "",
  amount: "",
  status: "pending",
  due_date: "",
  deliverable_note: "",
  client_visible: true,
  sort_order: "",
  completed_at: "",
  paid_at: "",
}

function toMilestoneInputRows(value) {
  return normalizeMilestones(value).map((entry) => ({
    ...entry,
    amount: entry.amount == null ? "" : String(entry.amount),
    due_date: entry.due_date ?? "",
    deliverable_note: entry.deliverable_note ?? "",
    completed_at: entry.completed_at ?? "",
    paid_at: entry.paid_at ?? "",
  }))
}

function toDateInputValue(iso) {
  if (!iso) {
    return ""
  }

  const d = new Date(iso)

  if (Number.isNaN(d.getTime())) {
    return ""
  }

  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, "0")
  const day = String(d.getDate()).padStart(2, "0")

  return `${y}-${m}-${day}`
}

function normalizeMoneyInput(value) {
  if (value == null || value === "") {
    return null
  }

  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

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

function buildPortalLink(token) {
  if (!token) {
    return ""
  }

  if (typeof window === "undefined" || !window.location?.origin) {
    return `/portal/${token}`
  }

  return `${window.location.origin}/portal/${token}`
}

function Section({ eyebrow, title, description, children, className = "" }) {
  return (
    <section className={`rounded-3xl border border-white/[0.06] bg-white/[0.02] p-4 sm:p-5 ${className}`}>
      {eyebrow ? (
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
          {eyebrow}
        </p>
      ) : null}
      {title ? <h3 className="mt-1 text-base font-semibold text-white">{title}</h3> : null}
      {description ? (
        <p className="mt-2 text-xs leading-relaxed text-white/50">{description}</p>
      ) : null}
      {children ? <div className={title || description ? "mt-4" : ""}>{children}</div> : null}
    </section>
  )
}

function DetailField({ label, value, multiline = false }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
        {label}
      </dt>
      <dd
        className={`mt-2 text-sm text-white/85 ${
          multiline ? "whitespace-pre-wrap leading-relaxed" : ""
        }`}
      >
        {value || "—"}
      </dd>
    </div>
  )
}

function formatPlanningSessionLine(lead) {
  const sessionName = String(lead?.selected_session_name ?? "").trim()
  const sessionPrice = String(lead?.selected_session_price_label ?? "").trim()

  if (sessionName && sessionPrice) {
    return `${sessionName} (${sessionPrice})`
  }

  return sessionName || sessionPrice || "—"
}

function PhoneDetailField({ phone }) {
  const display = String(phone ?? "").trim()
  const telHref = display ? digitsForTelHref(display) : ""

  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
        Phone
      </dt>
      <dd className="mt-2 text-sm text-white/85">
        {display ? (
          telHref ? (
            <a
              href={telHref}
              className="inline-flex items-center gap-2 text-cyan-200/90 underline decoration-white/20 underline-offset-4 transition hover:text-white"
            >
              <Phone className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
              {display}
            </a>
          ) : (
            display
          )
        ) : (
          "—"
        )}
      </dd>
    </div>
  )
}

function LeadDetailDrawerPanel({
  lead,
  onClose,
  onStatusChange,
  onSaveNotes,
  onSendIntroLink,
  onSaveFollowUp,
  onSavePortal,
  onEnableClientPortal,
  updatingStatus,
  savingNotes,
  sendingIntroLink,
  savingFollowUp,
  savingPortal,
  enablingPortal,
}) {
  const {
    items: activities,
    loading: activitiesLoading,
    schemaUnavailable: activitiesSchemaUnavailable,
    reloadActivities,
  } =
    useLeadActivities(lead?.id, lead?.updated_at)
  const [notes, setNotes] = useState(lead.admin_notes ?? "")
  const [followUpDate, setFollowUpDate] = useState(toDateInputValue(lead.next_follow_up_at))
  const [followUpNote, setFollowUpNote] = useState(lead.follow_up_note ?? "")
  const [notesMessage, setNotesMessage] = useState("")
  const [notesError, setNotesError] = useState("")
  const [followUpMessage, setFollowUpMessage] = useState("")
  const [followUpError, setFollowUpError] = useState("")
  const [introLinkMessage, setIntroLinkMessage] = useState("")
  const [introLinkError, setIntroLinkError] = useState("")
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [portalEnabled, setPortalEnabled] = useState(Boolean(lead.portal_enabled))
  const [portalToken, setPortalToken] = useState(lead.portal_token ?? "")
  const [projectStatus, setProjectStatus] = useState(lead.project_status ?? "intake_received")
  const [nextStep, setNextStep] = useState(lead.next_step ?? "")
  const [paymentStatus, setPaymentStatus] = useState(lead.payment_status ?? "pending")
  const [totalProjectAmountInput, setTotalProjectAmountInput] = useState(
    lead.total_project_amount == null ? "" : String(lead.total_project_amount),
  )
  const [depositPercentInput, setDepositPercentInput] = useState(
    lead.deposit_percent == null ? "25" : String(lead.deposit_percent),
  )
  const [amountPaidInput, setAmountPaidInput] = useState(
    lead.amount_paid == null ? "0" : String(lead.amount_paid),
  )
  const [currentMilestone, setCurrentMilestone] = useState(lead.current_milestone ?? "")
  const [milestonePaymentStatus, setMilestonePaymentStatus] = useState(
    lead.milestone_payment_status ?? "pending",
  )
  const [milestoneNotes, setMilestoneNotes] = useState(lead.milestone_notes ?? "")
  const [milestones, setMilestones] = useState(toMilestoneInputRows(lead.milestones))
  const [portalMessage, setPortalMessage] = useState("")
  const [portalError, setPortalError] = useState("")
  const [copiedPortalLink, setCopiedPortalLink] = useState(false)

  useEffect(() => {
    queueMicrotask(() => {
      setNotes(lead.admin_notes ?? "")
      setFollowUpDate(toDateInputValue(lead.next_follow_up_at))
      setFollowUpNote(lead.follow_up_note ?? "")
      setNotesMessage("")
      setNotesError("")
      setFollowUpMessage("")
      setFollowUpError("")
      setIntroLinkMessage("")
      setIntroLinkError("")
      setPortalEnabled(Boolean(lead.portal_enabled))
      setPortalToken(lead.portal_token ?? "")
      setProjectStatus(lead.project_status ?? "intake_received")
      setNextStep(lead.next_step ?? "")
      setPaymentStatus(lead.payment_status ?? "pending")
      setTotalProjectAmountInput(
        lead.total_project_amount == null ? "" : String(lead.total_project_amount),
      )
      setDepositPercentInput(lead.deposit_percent == null ? "25" : String(lead.deposit_percent))
      setAmountPaidInput(lead.amount_paid == null ? "0" : String(lead.amount_paid))
      setCurrentMilestone(lead.current_milestone ?? "")
      setMilestonePaymentStatus(lead.milestone_payment_status ?? "pending")
      setMilestoneNotes(lead.milestone_notes ?? "")
      setMilestones(toMilestoneInputRows(lead.milestones))
      setPortalMessage("")
      setPortalError("")
      setCopiedPortalLink(false)
    })
  }, [
    lead.id,
    lead.admin_notes,
    lead.next_follow_up_at,
    lead.follow_up_note,
    lead.portal_enabled,
    lead.portal_token,
    lead.project_status,
    lead.next_step,
    lead.payment_status,
    lead.total_project_amount,
    lead.deposit_percent,
    lead.amount_paid,
    lead.current_milestone,
    lead.milestone_payment_status,
    lead.milestone_notes,
    lead.milestones,
  ])

  const handleCopyEmail = async () => {
    if (!lead.email) {
      return
    }

    try {
      await navigator.clipboard.writeText(lead.email)
      setCopiedEmail(true)
      window.setTimeout(() => setCopiedEmail(false), 1800)
    } catch {
      setNotesError("Could not copy the email address.")
    }
  }

  const handleSaveNotes = async () => {
    setNotesMessage("")
    setNotesError("")

    try {
      await onSaveNotes(lead, notes)
      setNotesMessage("Notes saved.")
      void reloadActivities()
    } catch (saveError) {
      setNotesError(saveError?.message ?? "We could not save these notes.")
    }
  }

  const handleSaveFollowUp = async () => {
    setFollowUpMessage("")
    setFollowUpError("")

    try {
      await onSaveFollowUp(lead, {
        nextFollowUpDate: followUpDate.trim(),
        followUpNote,
      })
      setFollowUpMessage("Follow-up saved.")
      void reloadActivities()
    } catch (saveError) {
      setFollowUpError(saveError?.message ?? "We could not save follow-up.")
    }
  }

  const handleSendIntroLink = async () => {
    setIntroLinkMessage("")
    setIntroLinkError("")

    try {
      await onSendIntroLink(lead)
      setIntroLinkMessage("Intro link sent.")
      void reloadActivities()
    } catch (sendError) {
      setIntroLinkError(sendError?.message ?? "We could not send the intro link.")
    }
  }

  const handleSavePortal = async () => {
    setPortalMessage("")
    setPortalError("")

    try {
      const milestonePayload = milestones
        .map((entry, index) => ({
          id: String(entry.id ?? `ms_${index + 1}`),
          title: String(entry.title ?? "").trim(),
          description: String(entry.description ?? "").trim(),
          amount: toNumberOrNull(entry.amount) ?? 0,
          status: MILESTONE_STATUS_VALUES.includes(String(entry.status ?? "").toLowerCase())
            ? String(entry.status).toLowerCase()
            : "pending",
          due_date: String(entry.due_date ?? "").trim() || null,
          deliverable_note: String(entry.deliverable_note ?? "").trim() || null,
          client_visible: entry.client_visible !== false,
          sort_order: toNumberOrNull(entry.sort_order) ?? index + 1,
          completed_at: String(entry.completed_at ?? "").trim() || null,
          paid_at: String(entry.paid_at ?? "").trim() || null,
        }))
        .filter((entry) => entry.title || entry.description || entry.amount > 0)

      const validation = validateMilestonePaymentModel({
        totalProjectAmount: totalProjectAmountInput,
        depositPercent: depositPercentInput,
        amountPaid: amountPaidInput,
        milestones: milestonePayload,
      })

      if (validation.errors.length > 0) {
        setPortalError(validation.errors[0])
        return
      }

      await onSavePortal(lead, {
        portalEnabled,
        portalToken: portalToken.trim(),
        projectStatus,
        nextStep: nextStep.trim(),
        paymentStatus,
        totalProjectAmount: toNumberOrNull(totalProjectAmountInput),
        depositPercent: toNumberOrNull(depositPercentInput),
        amountPaid: toNumberOrNull(amountPaidInput),
        currentMilestone: currentMilestone.trim(),
        milestonePaymentStatus,
        milestoneNotes: milestoneNotes.trim(),
        milestones: milestonePayload,
      })
      setPortalMessage(
        validation.warnings.length > 0
          ? `Saved with warning: ${validation.warnings[0]}`
          : "Client portal details saved.",
      )
    } catch (saveError) {
      setPortalError(saveError?.message ?? "We could not save portal details.")
    }
  }

  const handleEnableClientPortal = async () => {
    setPortalMessage("")
    setPortalError("")

    try {
      const updatedLead = await onEnableClientPortal(lead)
      setPortalEnabled(Boolean(updatedLead?.portal_enabled ?? true))
      setPortalToken(updatedLead?.portal_token ?? "")
      setPortalMessage("Client portal enabled.")
    } catch (enableError) {
      setPortalError(enableError?.message ?? "We could not enable the client portal.")
    }
  }

  const handleCopyPortalLink = async () => {
    const portalLink = buildPortalLink(portalToken)
    if (!portalLink) {
      return
    }

    try {
      await navigator.clipboard.writeText(portalLink)
      setCopiedPortalLink(true)
      window.setTimeout(() => setCopiedPortalLink(false), 1800)
    } catch {
      setPortalError("Could not copy the portal link.")
    }
  }

  const introLinkSentAt = lead.intro_link_sent_at
    ? dateFormatter.format(new Date(lead.intro_link_sent_at))
    : null
  const portalLink = buildPortalLink(portalToken)
  const draftMilestones = milestones.map((entry, index) => ({
    ...entry,
    id: String(entry.id ?? `ms_${index + 1}`),
    amount: toNumberOrNull(entry.amount) ?? 0,
    status: String(entry.status ?? "pending").toLowerCase(),
    sort_order: toNumberOrNull(entry.sort_order) ?? index + 1,
  }))
  const validation = validateMilestonePaymentModel({
    totalProjectAmount: totalProjectAmountInput,
    depositPercent: depositPercentInput,
    amountPaid: amountPaidInput,
    milestones: draftMilestones,
  })
  const totalProjectAmount = validation.total ?? 0
  const depositPercent = validation.percent
  const amountPaid = validation.paid
  const depositAmount = calculateDepositAmount(totalProjectAmount, depositPercent) ?? 0
  const remainingBalance = Math.max(
    calculateRemainingBalance(totalProjectAmount, amountPaid) ?? 0,
    0,
  )
  const nextMilestoneDue = findNextPaymentDue(draftMilestones)

  const updateMilestoneRow = (index, key, value) => {
    setMilestones((current) =>
      current.map((entry, rowIndex) =>
        rowIndex === index ? { ...entry, [key]: value } : entry,
      ),
    )
  }

  const addMilestoneRow = () => {
    setMilestones((current) => [
      ...current,
      {
        ...DEFAULT_MILESTONE,
        id: `ms_${Date.now()}_${current.length + 1}`,
        sort_order: String(current.length + 1),
      },
    ])
  }

  const removeMilestoneRow = (index) => {
    setMilestones((current) => current.filter((_, rowIndex) => rowIndex !== index))
  }

  const surfaceBadges = getLeadSurfaceBadges(lead)
  const nextAction = getLeadNextAction(lead)
  const updatedLine = formatUpdatedAtLine(lead)

  return (
    <>
      <motion.button
        type="button"
        aria-label="Close lead details"
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      <motion.aside
        className="relative flex h-[100dvh] max-h-[100dvh] w-full max-w-full flex-col border-l border-white/10 bg-elevated/95 shadow-2xl backdrop-blur-2xl sm:max-w-xl"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={{ type: "spring", stiffness: 320, damping: 32 }}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-4 py-4 sm:px-6 sm:py-5">
          <div className="min-w-0 pr-2">
            <p className="text-xs font-medium uppercase tracking-[0.24em] text-cyan/80">
              Lead
            </p>
            <h2 className="mt-2 break-words text-xl font-semibold text-white sm:text-2xl">
              {lead.full_name}
            </h2>
            <p className="mt-1 break-all text-sm text-muted">{lead.email}</p>
            <div className="mt-3">
              <LeadSurfaceBadges badges={surfaceBadges} />
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 text-muted transition hover:border-white/20 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto overscroll-y-contain px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button
              variant="secondary"
              className="w-full px-4 py-2 text-sm sm:w-auto"
              onClick={handleCopyEmail}
            >
              {copiedEmail ? (
                <>
                  <Check className="h-4 w-4" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copy email
                </>
              )}
            </Button>
            <Button
              variant="secondary"
              className="w-full px-4 py-2 text-sm sm:w-auto"
              href={`mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(
                `Bryant Labs consultation follow-up - ${lead.full_name}`,
              )}`}
            >
              <Mail className="h-4 w-4" />
              Email lead
            </Button>
          </div>

          <Section
            eyebrow="Operations"
            title="Status & next step"
            description="Pipeline position and the single best next action for this lead."
          >
            <p className="text-sm font-medium text-cyan-100/90">{nextAction}</p>
            <div className="mt-4">
              <label className="block text-xs font-medium uppercase tracking-[0.18em] text-muted">
                Pipeline status
              </label>
              <div className="mt-2 max-w-full">
                <StatusSelect
                  value={lead.status}
                  disabled={updatingStatus}
                  onChange={(nextStatus) => onStatusChange(lead, nextStatus)}
                />
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-xs text-white/50">
              <div className="flex flex-wrap justify-between gap-2">
                <dt>Last contacted</dt>
                <dd className="text-white/70">{formatLastContactedLine(lead)}</dd>
              </div>
              {formatFollowUpLine(lead) ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt>Follow-up</dt>
                  <dd className="text-white/70">{formatFollowUpLine(lead)}</dd>
                </div>
              ) : null}
              {updatedLine ? (
                <div className="flex flex-wrap justify-between gap-2">
                  <dt>Record</dt>
                  <dd className="text-white/55">{updatedLine}</dd>
                </div>
              ) : null}
            </dl>
          </Section>

          <Section
            eyebrow="Follow-up"
            title="Reminder date"
            description="Optional. Pick a day to revisit this lead — no external calendar sync."
          >
            <label className="block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Next follow-up date
            </label>
            <input
              type="date"
              value={followUpDate}
              onChange={(event) => setFollowUpDate(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-400/50"
            />
            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Short note (optional)
            </label>
            <input
              type="text"
              value={followUpNote}
              onChange={(event) => setFollowUpNote(event.target.value)}
              placeholder="e.g. Call after they review proposal"
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />
            {followUpMessage ? (
              <p className="mt-3 text-sm text-emerald-100" role="status">
                {followUpMessage}
              </p>
            ) : null}
            {followUpError ? (
              <p className="mt-3 text-sm text-rose-100" role="alert">
                {followUpError}
              </p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                className="w-full sm:flex-1"
                onClick={handleSaveFollowUp}
                disabled={savingFollowUp}
              >
                {savingFollowUp ? "Saving…" : "Save follow-up"}
              </Button>
              <Button
                variant="secondary"
                className="w-full sm:flex-1"
                onClick={() => {
                  setFollowUpDate("")
                  setFollowUpNote("")
                }}
                disabled={savingFollowUp}
                type="button"
              >
                Clear fields
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-white/35">
              Clear fields and save to remove a scheduled follow-up.
            </p>
          </Section>

          <Section
            eyebrow="Intro"
            title="Intro link"
            description="After you review their intake, send the intro call link by email."
          >
            {introLinkSentAt ? (
              <p className="text-sm text-white/75">
                Sent: <span className="text-white/90">{introLinkSentAt}</span>
              </p>
            ) : (
              <p className="text-sm text-white/55">Intro link not sent yet.</p>
            )}
            {introLinkMessage ? (
              <p
                className="mt-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"
                role="status"
              >
                {introLinkMessage}
              </p>
            ) : null}
            {introLinkError ? (
              <p
                className="mt-3 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
                role="alert"
              >
                {introLinkError}
              </p>
            ) : null}
            <Button
              className="mt-4 w-full"
              onClick={handleSendIntroLink}
              disabled={!lead.email || sendingIntroLink}
            >
              <Calendar className="h-4 w-4" />
              {sendingIntroLink ? "Sending…" : "Send intro link"}
            </Button>
            {!lead.email ? (
              <p className="mt-2 text-xs text-muted">Add an email on the lead before sending.</p>
            ) : null}
          </Section>

          <Section
            eyebrow="Client portal"
            title="Portal access & visible fields"
            description="Control client portal access and what the client can see."
          >
            <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
              <p className="text-xs uppercase tracking-[0.16em] text-white/45">Portal token</p>
              <p className="mt-2 break-all font-mono text-xs text-white/80">
                {portalToken || "Not generated yet"}
              </p>
              <p className="mt-2 text-[11px] text-white/45">
                {portalEnabled
                  ? "Portal is currently enabled for this lead."
                  : "Portal is currently disabled for this lead."}
              </p>
            </div>

            <div className="mt-4 flex flex-col gap-2 sm:flex-row">
              <Button
                className="w-full sm:flex-1"
                onClick={handleEnableClientPortal}
                disabled={enablingPortal}
              >
                {enablingPortal ? "Enabling…" : "Enable client portal"}
              </Button>
              <Button
                variant="secondary"
                className="w-full sm:flex-1"
                onClick={handleCopyPortalLink}
                disabled={!portalEnabled || !portalToken}
              >
                {copiedPortalLink ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy portal link
                  </>
                )}
              </Button>
            </div>

            {portalLink ? (
              <p className="mt-3 break-all text-xs text-cyan-100/85">{portalLink}</p>
            ) : null}

            <label className="mt-4 flex items-center gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white/85">
              <input
                type="checkbox"
                checked={portalEnabled}
                onChange={(event) => setPortalEnabled(event.target.checked)}
                className="h-4 w-4 rounded border-white/20 bg-black/20 accent-cyan-300"
              />
              Client portal enabled
            </label>

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Portal token
            </label>
            <input
              type="text"
              value={portalToken}
              onChange={(event) => setPortalToken(event.target.value)}
              placeholder="Auto-generated secure token"
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-xs text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Project status
            </label>
            <select
              value={projectStatus}
              onChange={(event) => setProjectStatus(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-400/50"
            >
              {PORTAL_PROJECT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="bg-elevated text-white">
                  {option.label}
                </option>
              ))}
            </select>

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Next step
            </label>
            <textarea
              value={nextStep}
              onChange={(event) => setNextStep(event.target.value)}
              rows={3}
              placeholder="e.g. Book intro call to finalize scope"
              className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Project investment (total)
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={totalProjectAmountInput}
              onChange={(event) => setTotalProjectAmountInput(event.target.value)}
              placeholder="25000"
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Start deposit percent
            </label>
            <input
              type="number"
              min="0"
              step="1"
              value={depositPercentInput}
              onChange={(event) => setDepositPercentInput(event.target.value)}
              placeholder="25"
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                <p className="text-[10px] uppercase tracking-[0.16em] text-white/45">Required deposit</p>
                <p className="mt-2 text-sm font-semibold text-white">{formatCurrency(depositAmount)}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                <p className="text-[10px] uppercase tracking-[0.16em] text-white/45">Remaining balance</p>
                <p className="mt-2 text-sm font-semibold text-white">{formatCurrency(remainingBalance)}</p>
              </div>
            </div>

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Amount paid
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={amountPaidInput}
              onChange={(event) => setAmountPaidInput(event.target.value)}
              placeholder="0"
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Current milestone
            </label>
            <input
              type="text"
              value={currentMilestone}
              onChange={(event) => setCurrentMilestone(event.target.value)}
              placeholder="Design handoff"
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Milestone payment status
            </label>
            <select
              value={milestonePaymentStatus}
              onChange={(event) => setMilestonePaymentStatus(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-400/50"
            >
              {PORTAL_MILESTONE_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="bg-elevated text-white">
                  {option.label}
                </option>
              ))}
            </select>

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Payment status
            </label>
            <select
              value={paymentStatus}
              onChange={(event) => setPaymentStatus(event.target.value)}
              className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition focus:border-indigo-400/50"
            >
              {PORTAL_PAYMENT_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="bg-elevated text-white">
                  {option.label}
                </option>
              ))}
            </select>

            <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-muted">
              Milestone notes
            </label>
            <textarea
              value={milestoneNotes}
              onChange={(event) => setMilestoneNotes(event.target.value)}
              rows={4}
              placeholder="Delivery phase context, dependencies, and payment notes."
              className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />

            <div className="mt-5 rounded-2xl border border-white/10 bg-black/20 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/55">
                  Milestone payments
                </p>
                <Button variant="secondary" className="px-3 py-2 text-xs" onClick={addMilestoneRow}>
                  Add milestone
                </Button>
              </div>
              <div className="mt-3 space-y-3">
                {milestones.length === 0 ? (
                  <p className="text-xs text-white/45">
                    No milestones yet. Add at least one milestone payment stage.
                  </p>
                ) : (
                  milestones.map((milestone, index) => (
                    <div key={`${milestone.title}-${index}`} className="rounded-2xl border border-white/10 p-3">
                      <div className="grid gap-2 sm:grid-cols-3">
                        <input
                          type="text"
                          value={milestone.id}
                          onChange={(event) =>
                            updateMilestoneRow(index, "id", event.target.value)
                          }
                          placeholder="Milestone id"
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
                        />
                        <input
                          type="text"
                          value={milestone.title}
                          onChange={(event) =>
                            updateMilestoneRow(index, "title", event.target.value)
                          }
                          placeholder="Milestone title"
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
                        />
                        <select
                          value={milestone.status}
                          onChange={(event) =>
                            updateMilestoneRow(index, "status", event.target.value)
                          }
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400/50"
                        >
                          {PORTAL_MILESTONE_STATUS_OPTIONS.map((option) => (
                            <option key={option.value} value={option.value} className="bg-elevated text-white">
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="mt-2 grid gap-2 sm:grid-cols-3">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={milestone.amount}
                          onChange={(event) =>
                            updateMilestoneRow(index, "amount", event.target.value)
                          }
                          placeholder="Milestone amount"
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
                        />
                        <input
                          type="date"
                          value={milestone.due_date || ""}
                          onChange={(event) =>
                            updateMilestoneRow(index, "due_date", event.target.value)
                          }
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400/50"
                        />
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={milestone.sort_order}
                          onChange={(event) =>
                            updateMilestoneRow(index, "sort_order", event.target.value)
                          }
                          placeholder="Sort order"
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
                        />
                      </div>
                      <textarea
                        value={milestone.description}
                        onChange={(event) =>
                          updateMilestoneRow(index, "description", event.target.value)
                        }
                        rows={2}
                        placeholder="Milestone description"
                        className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
                      />
                      <textarea
                        value={milestone.deliverable_note || ""}
                        onChange={(event) =>
                          updateMilestoneRow(index, "deliverable_note", event.target.value)
                        }
                        rows={2}
                        placeholder="Deliverable note (optional)"
                        className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
                      />
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        <input
                          type="datetime-local"
                          value={milestone.completed_at || ""}
                          onChange={(event) =>
                            updateMilestoneRow(index, "completed_at", event.target.value)
                          }
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400/50"
                        />
                        <input
                          type="datetime-local"
                          value={milestone.paid_at || ""}
                          onChange={(event) =>
                            updateMilestoneRow(index, "paid_at", event.target.value)
                          }
                          className="min-h-11 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none transition focus:border-indigo-400/50"
                        />
                      </div>
                      <label className="mt-2 inline-flex items-center gap-2 text-xs text-white/75">
                        <input
                          type="checkbox"
                          checked={milestone.client_visible !== false}
                          onChange={(event) =>
                            updateMilestoneRow(index, "client_visible", event.target.checked)
                          }
                          className="h-4 w-4 rounded border-white/20 bg-black/20 accent-cyan-300"
                        />
                        Client visible
                      </label>
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                        <Button
                          variant="secondary"
                          className="w-full px-3 py-2 text-xs sm:w-auto"
                          onClick={() => removeMilestoneRow(index)}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {nextMilestoneDue ? (
              <p className="mt-3 text-xs text-cyan-100/80">
                Next payment due: {nextMilestoneDue.title || "Milestone"} (
                {formatCurrency(normalizeMoneyInput(nextMilestoneDue.amount))})
              </p>
            ) : null}
            <p className="mt-2 text-xs text-white/40">
              Deposit, remaining balance, and next payment due are calculated automatically.
            </p>

            {validation.warnings.length > 0 ? (
              <p className="mt-3 text-sm text-amber-100" role="status">
                {validation.warnings[0]}
              </p>
            ) : null}
            {validation.errors.length > 0 ? (
              <p className="mt-3 text-sm text-rose-100" role="alert">
                {validation.errors[0]}
              </p>
            ) : null}

            {portalMessage ? (
              <p className="mt-3 text-sm text-emerald-100" role="status">
                {portalMessage}
              </p>
            ) : null}
            {portalError ? (
              <p className="mt-3 text-sm text-rose-100" role="alert">
                {portalError}
              </p>
            ) : null}

            <Button
              className="mt-4 w-full"
              onClick={handleSavePortal}
              disabled={savingPortal || validation.errors.length > 0}
            >
              {savingPortal ? "Saving…" : "Save portal fields"}
            </Button>
          </Section>

          <Section eyebrow="Intake" title="Project details" description="What they submitted.">
            <dl className="space-y-5">
              <DetailField
                label="Submitted"
                value={
                  lead.created_at
                    ? dateFormatter.format(new Date(lead.created_at))
                    : "—"
                }
              />
              <DetailField label="Company / brand" value={lead.company_brand} />
              <PhoneDetailField phone={lead.phone} />
              <DetailField
                label="Planning session"
                value={formatPlanningSessionLine(lead)}
              />
              <DetailField label="Platform" value={lead.platform_needed} />
              <DetailField label="Budget" value={lead.budget_range} />
              <DetailField label="Timeline" value={lead.desired_timeline} />
              <DetailField label="Summary" value={lead.project_summary} multiline />
              <DetailField label="Audience" value={lead.audience} multiline />
              <DetailField label="Core features" value={lead.core_features} multiline />
              <DetailField label="References" value={lead.reference_links} multiline />
              <DetailField label="Their notes" value={lead.additional_notes} multiline />
              {lead.payment_status ? (
                <DetailField label="Payment status" value={lead.payment_status} />
              ) : null}
            </dl>
          </Section>

          <Section eyebrow="Activity" title="Timeline" description="Recent CRM actions for this lead.">
            {activitiesLoading ? (
              <p className="text-sm text-muted">Loading activity…</p>
            ) : activitiesSchemaUnavailable ? (
              <p className="text-sm text-muted">
                Activity log is temporarily unavailable in this environment.
              </p>
            ) : activities.length === 0 ? (
              <p className="text-sm text-muted">No logged activity yet.</p>
            ) : (
              <ul className="space-y-3">
                {activities.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded-2xl border border-white/[0.06] bg-black/25 px-3 py-3"
                  >
                    <p className="text-sm text-white/90">{entry.summary}</p>
                    <p className="mt-1 text-xs text-white/40">
                      {new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(entry.created_at))}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section
            eyebrow="Notes"
            title="Private admin notes"
            description="Not visible to the client. Saving updates last contacted."
          >
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={5}
              placeholder="Call notes, objections, internal context…"
              className="w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-indigo-400/50"
            />
            {notesMessage ? (
              <p className="mt-3 text-sm text-emerald-100" role="status">
                {notesMessage}
              </p>
            ) : null}
            {notesError ? (
              <p className="mt-3 text-sm text-rose-100" role="alert">
                {notesError}
              </p>
            ) : null}
            <Button className="mt-4 w-full" onClick={handleSaveNotes} disabled={savingNotes}>
              {savingNotes ? "Saving…" : "Save notes"}
            </Button>
          </Section>
        </div>

        <div className="border-t border-white/10 px-4 py-4 pb-[max(env(safe-area-inset-bottom),1rem)] sm:px-6 sm:py-5">
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Close
          </Button>
        </div>
      </motion.aside>
    </>
  )
}

export default function LeadDetailDrawer({
  lead,
  onClose,
  onStatusChange,
  onSaveNotes,
  onSendIntroLink,
  onSaveFollowUp,
  onSavePortal,
  onEnableClientPortal,
  updatingStatus = false,
  savingNotes = false,
  sendingIntroLink = false,
  savingFollowUp = false,
  savingPortal = false,
  enablingPortal = false,
}) {
  useEffect(() => {
    if (!lead) {
      return undefined
    }

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose()
      }
    }

    window.addEventListener("keydown", handleKeyDown)

    return () => {
      window.removeEventListener("keydown", handleKeyDown)
    }
  }, [lead, onClose])

  return (
    <AnimatePresence>
      {lead ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <LeadDetailDrawerPanel
            key={lead.id}
            lead={lead}
            onClose={onClose}
            onStatusChange={onStatusChange}
            onSaveNotes={onSaveNotes}
            onSendIntroLink={onSendIntroLink}
            onSaveFollowUp={onSaveFollowUp}
            onSavePortal={onSavePortal}
            onEnableClientPortal={onEnableClientPortal}
            updatingStatus={updatingStatus}
            savingNotes={savingNotes}
            sendingIntroLink={sendingIntroLink}
            savingFollowUp={savingFollowUp}
            savingPortal={savingPortal}
            enablingPortal={enablingPortal}
          />
        </div>
      ) : null}
    </AnimatePresence>
  )
}

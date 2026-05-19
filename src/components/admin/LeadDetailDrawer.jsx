import { AnimatePresence, motion } from "framer-motion"
import { Calendar, Check, Copy, Mail, Phone, Shield, X } from "lucide-react"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLeadActivities } from "../../hooks/useLeadActivities"
import {
  DEPOSIT_STATUS_VALUES,
  MILESTONE_STATUS_VALUES,
  applyMilestoneTransition,
  calculateDepositAmount,
  calculateRemainingBalance,
  canTransitionMilestone,
  deriveCurrentMilestone,
  findNextPaymentDue,
  getMilestoneDeliveryLabel,
  getMilestonePaymentLabel,
  getMilestoneLifecycleLabel,
  isMilestoneLocked,
  normalizeMilestones,
  recalculateAmountPaid,
  toNumberOrNull,
  validateMilestonePaymentModel,
} from "../../lib/milestonePayments"
import {
  formatFollowUpLine,
  formatLastContactedLine,
  formatUpdatedAtLine,
  getLeadNextAction,
  getLeadSurfaceBadges,
} from "../../lib/crmLeadHelpers"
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
  { value: "draft", label: "Draft" },
  { value: "in_progress", label: "In Progress" },
  { value: "awaiting_client_review", label: "Awaiting Client Review" },
  { value: "approved", label: "Approved" },
  { value: "payment_requested", label: "Payment Requested" },
  { value: "payment_submitted", label: "Payment Submitted" },
  { value: "payment_verified", label: "Payment Verified" },
  { value: "completed", label: "Completed" },
  { value: "blocked", label: "Blocked" },
]

const DEPOSIT_STATUS_OPTIONS = [
  { value: "pending", label: "Pending" },
  { value: "due", label: "Due" },
  { value: "paid", label: "Paid" },
]

const DEFAULT_MILESTONE = {
  id: "",
  title: "",
  description: "",
  amount: "",
  status: "draft",
  due_date: "",
  deliverable_note: "",
  client_visible: true,
  sort_order: "",
  started_at: "",
  delivered_at: "",
  approved_at: "",
  completed_at: "",
  paid_at: "",
}

const MILESTONE_TIMELINE_STEPS = [
  "draft",
  "in_progress",
  "awaiting_client_review",
  "approved",
  "payment_requested",
  "payment_submitted",
  "payment_verified",
  "completed",
]

const MILESTONE_ACTIONS = [
  { id: "send_review", label: "Send to client for review", nextStatus: "awaiting_client_review" },
  { id: "approve", label: "Mark approved", nextStatus: "approved" },
  { id: "request_payment", label: "Request payment", nextStatus: "payment_requested" },
  { id: "payment_submitted", label: "Mark payment submitted", nextStatus: "payment_submitted" },
  { id: "verify_payment", label: "Mark payment verified", nextStatus: "payment_verified" },
  { id: "complete", label: "Complete milestone", nextStatus: "completed" },
  { id: "start_work", label: "Start work", nextStatus: "in_progress" },
  { id: "reopen", label: "Reopen milestone", nextStatus: "in_progress" },
]

function getMilestoneNextStepCopy(status) {
  const key = String(status ?? "").trim().toLowerCase()
  const map = {
    draft: "Start work when this milestone is ready and the deposit is paid.",
    in_progress: "Finish implementation, then send this milestone to the client for review.",
    awaiting_client_review: "Client feedback is pending. Mark approved once client confirms.",
    approved: "Client approved this milestone. Request payment before completion.",
    payment_requested: "Waiting on client payment submission.",
    payment_submitted: "Payment was submitted. Verify before marking complete.",
    payment_verified: "Payment is verified. You can now complete this milestone.",
    completed: "Milestone is complete. Next milestone is now unlocked.",
    blocked: "Resolve blockers before moving this milestone forward.",
  }
  return map[key] || "Move this milestone to the next stage when requirements are met."
}

function getVisibleMilestoneActions({ status, depositStatus, previousComplete }) {
  const items = []
  const normalizedStatus = String(status ?? "").toLowerCase()
  const lockedByDependency = !previousComplete && normalizedStatus !== "completed" && normalizedStatus !== "draft"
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

function toMilestoneInputRows(value) {
  return normalizeMilestones(value).map((entry) => ({
    ...entry,
    amount: entry.amount == null ? "" : String(entry.amount),
    due_date: entry.due_date ?? "",
    deliverable_note: entry.deliverable_note ?? "",
    started_at: entry.started_at ?? "",
    delivered_at: entry.delivered_at ?? "",
    approved_at: entry.approved_at ?? "",
    completed_at: entry.completed_at ?? "",
    paid_at: entry.paid_at ?? "",
  }))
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

function formatPlanningSessionLine(lead) {
  const sessionName = String(lead?.selected_session_name ?? "").trim()
  const sessionPrice = String(lead?.selected_session_price_label ?? "").trim()
  if (sessionName && sessionPrice) {
    return `${sessionName} (${sessionPrice})`
  }
  return sessionName || sessionPrice || "—"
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

function buildNotesSnapshot(notes) {
  return JSON.stringify({ notes })
}

function buildFollowUpSnapshot(followUpDate, followUpNote) {
  return JSON.stringify({ followUpDate, followUpNote })
}

function buildPortalSnapshot({
  portalEnabled,
  portalToken,
  projectStatus,
  nextStep,
  paymentStatus,
  totalProjectAmountInput,
  depositPercentInput,
  depositStatus,
  depositPaidAt,
  amountPaid,
  milestonePaymentStatus,
  milestoneNotes,
  milestones,
}) {
  return JSON.stringify({
    portalEnabled,
    portalToken,
    projectStatus,
    nextStep,
    paymentStatus,
    totalProjectAmountInput,
    depositPercentInput,
    depositStatus,
    depositPaidAt,
    amountPaid,
    milestonePaymentStatus,
    milestoneNotes,
    milestones,
  })
}

function SectionCard({ title, subtitle, children, className = "" }) {
  return (
    <section
      className={`rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-black/30 p-5 sm:p-6 ${className}`}
    >
      <div className="mb-4">
        <h3 className="text-base font-semibold text-white">{title}</h3>
        {subtitle ? <p className="mt-1 text-xs text-white/55">{subtitle}</p> : null}
      </div>
      {children}
    </section>
  )
}

function KeyValue({ label, value, multiline = false }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">{label}</p>
      <p className={`mt-1.5 text-sm text-white/85 ${multiline ? "whitespace-pre-wrap leading-relaxed" : ""}`}>
        {value || "—"}
      </p>
    </div>
  )
}

function PhoneValue({ phone }) {
  const display = String(phone ?? "").trim()
  const telHref = display ? digitsForTelHref(display) : ""
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/45">Phone</p>
      <div className="mt-1.5 text-sm text-white/85">
        {display ? (
          telHref ? (
            <a
              href={telHref}
              className="inline-flex items-center gap-2 text-cyan-200/90 underline decoration-white/20 underline-offset-4 hover:text-white"
            >
              <Phone className="h-4 w-4" aria-hidden />
              {display}
            </a>
          ) : (
            display
          )
        ) : (
          "—"
        )}
      </div>
    </div>
  )
}

function LeadCommandCenter({
  lead,
  onClose,
  onStatusChange,
  onSaveNotes,
  onSendIntroLink,
  onSendClientPortalLink,
  onSaveFollowUp,
  onSavePortal,
  onEnableClientPortal,
  updatingStatus,
  savingNotes,
  sendingIntroLink,
  sendingClientPortalLink,
  savingFollowUp,
  savingPortal,
  enablingPortal,
}) {
  const {
    items: activities,
    loading: activitiesLoading,
    schemaUnavailable: activitiesSchemaUnavailable,
    reloadActivities,
  } = useLeadActivities(lead?.id, lead?.updated_at)

  const [notes, setNotes] = useState(lead.admin_notes ?? "")
  const [followUpDate, setFollowUpDate] = useState(toDateInputValue(lead.next_follow_up_at))
  const [followUpNote, setFollowUpNote] = useState(lead.follow_up_note ?? "")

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
  const [depositStatus, setDepositStatus] = useState(lead.deposit_status ?? "pending")
  const [depositPaidAt, setDepositPaidAt] = useState(lead.deposit_paid_at ?? "")
  const [milestonePaymentStatus, setMilestonePaymentStatus] = useState(
    lead.milestone_payment_status ?? "pending",
  )
  const [milestoneNotes, setMilestoneNotes] = useState(lead.milestone_notes ?? "")
  const [milestones, setMilestones] = useState(toMilestoneInputRows(lead.milestones))

  const [notesMessage, setNotesMessage] = useState("")
  const [notesError, setNotesError] = useState("")
  const [followUpMessage, setFollowUpMessage] = useState("")
  const [followUpError, setFollowUpError] = useState("")
  const [introLinkMessage, setIntroLinkMessage] = useState("")
  const [introLinkError, setIntroLinkError] = useState("")
  const [portalMessage, setPortalMessage] = useState("")
  const [portalError, setPortalError] = useState("")
  const [copiedEmail, setCopiedEmail] = useState(false)
  const [copiedPortalLink, setCopiedPortalLink] = useState(false)
  const [showAdvancedMilestoneFields, setShowAdvancedMilestoneFields] = useState(false)
  const [initialNotesSnapshot, setInitialNotesSnapshot] = useState("")
  const [initialFollowUpSnapshot, setInitialFollowUpSnapshot] = useState("")
  const [initialPortalSnapshot, setInitialPortalSnapshot] = useState("")
  const dialogRef = useRef(null)
  const closeButtonRef = useRef(null)
  const previousFocusedElementRef = useRef(null)

  const draftMilestones = useMemo(
    () =>
      milestones.map((entry, index) => ({
        ...entry,
        id: String(entry.id ?? `ms_${index + 1}`),
        amount: toNumberOrNull(entry.amount) ?? 0,
        status: String(entry.status ?? "draft").toLowerCase(),
        sort_order: toNumberOrNull(entry.sort_order) ?? index + 1,
      })),
    [milestones],
  )

  const draftTotalProjectAmount = toNumberOrNull(totalProjectAmountInput)
  const draftDepositPercent = toNumberOrNull(depositPercentInput) ?? 25
  const draftDepositAmount = calculateDepositAmount(
    draftTotalProjectAmount,
    draftDepositPercent,
  )
  const amountPaid = recalculateAmountPaid({
    milestones: draftMilestones,
    depositStatus,
    depositAmount: draftDepositAmount ?? 0,
  })

  const validation = useMemo(
    () =>
      validateMilestonePaymentModel({
        totalProjectAmount: totalProjectAmountInput,
        depositPercent: depositPercentInput,
        depositStatus,
        amountPaid,
        milestones: draftMilestones,
        projectStatus,
      }),
    [amountPaid, depositPercentInput, depositStatus, draftMilestones, projectStatus, totalProjectAmountInput],
  )

  const totalProjectAmount = validation.total ?? 0
  const depositPercent = validation.percent
  const depositAmount = calculateDepositAmount(totalProjectAmount, depositPercent) ?? 0
  const suggestedCurrentMilestone = deriveCurrentMilestone(draftMilestones)
  const remainingBalance = Math.max(calculateRemainingBalance(totalProjectAmount, amountPaid) ?? 0, 0)
  const nextMilestoneDue = findNextPaymentDue(draftMilestones)
  const portalLink = buildPortalLink(portalToken)
  const introLinkSentAt = lead.intro_link_sent_at
    ? dateFormatter.format(new Date(lead.intro_link_sent_at))
    : null
  const surfaceBadges = getLeadSurfaceBadges(lead)
  const nextAction = getLeadNextAction(lead)
  const updatedLine = formatUpdatedAtLine(lead)

  const notesSnapshot = buildNotesSnapshot(notes)
  const followUpSnapshot = buildFollowUpSnapshot(followUpDate, followUpNote)
  const portalSnapshot = buildPortalSnapshot({
    portalEnabled,
    portalToken,
    projectStatus,
    nextStep,
    paymentStatus,
    totalProjectAmountInput,
    depositPercentInput,
    depositStatus,
    depositPaidAt,
    amountPaid,
    milestonePaymentStatus,
    milestoneNotes,
    milestones,
  })

  const notesDirty = Boolean(initialNotesSnapshot) && notesSnapshot !== initialNotesSnapshot
  const followUpDirty =
    Boolean(initialFollowUpSnapshot) && followUpSnapshot !== initialFollowUpSnapshot
  const portalDirty = Boolean(initialPortalSnapshot) && portalSnapshot !== initialPortalSnapshot
  const isDirty = notesDirty || followUpDirty || portalDirty

  useEffect(() => {
    queueMicrotask(() => {
      setNotes(lead.admin_notes ?? "")
      setFollowUpDate(toDateInputValue(lead.next_follow_up_at))
      setFollowUpNote(lead.follow_up_note ?? "")
      setPortalEnabled(Boolean(lead.portal_enabled))
      setPortalToken(lead.portal_token ?? "")
      setProjectStatus(lead.project_status ?? "intake_received")
      setNextStep(lead.next_step ?? "")
      setPaymentStatus(lead.payment_status ?? "pending")
      setTotalProjectAmountInput(lead.total_project_amount == null ? "" : String(lead.total_project_amount))
      setDepositPercentInput(lead.deposit_percent == null ? "25" : String(lead.deposit_percent))
      setDepositStatus(lead.deposit_status ?? "pending")
      setDepositPaidAt(lead.deposit_paid_at ?? "")
      setMilestonePaymentStatus(lead.milestone_payment_status ?? "pending")
      setMilestoneNotes(lead.milestone_notes ?? "")
      setMilestones(toMilestoneInputRows(lead.milestones))

      setNotesMessage("")
      setNotesError("")
      setFollowUpMessage("")
      setFollowUpError("")
      setIntroLinkMessage("")
      setIntroLinkError("")
      setPortalMessage("")
      setPortalError("")
      setCopiedEmail(false)
      setCopiedPortalLink(false)
      setShowAdvancedMilestoneFields(false)

      queueMicrotask(() => {
        setInitialNotesSnapshot(buildNotesSnapshot(lead.admin_notes ?? ""))
        setInitialFollowUpSnapshot(
          buildFollowUpSnapshot(toDateInputValue(lead.next_follow_up_at), lead.follow_up_note ?? ""),
        )
        setInitialPortalSnapshot(
          buildPortalSnapshot({
            portalEnabled: Boolean(lead.portal_enabled),
            portalToken: lead.portal_token ?? "",
            projectStatus: lead.project_status ?? "intake_received",
            nextStep: lead.next_step ?? "",
            paymentStatus: lead.payment_status ?? "pending",
            totalProjectAmountInput:
              lead.total_project_amount == null ? "" : String(lead.total_project_amount),
            depositPercentInput: lead.deposit_percent == null ? "25" : String(lead.deposit_percent),
            depositStatus: lead.deposit_status ?? "pending",
            depositPaidAt: lead.deposit_paid_at ?? "",
            amountPaid: recalculateAmountPaid({
              milestones: toMilestoneInputRows(lead.milestones),
              depositStatus: lead.deposit_status ?? "pending",
              depositAmount:
                calculateDepositAmount(
                  toNumberOrNull(lead.total_project_amount),
                  toNumberOrNull(lead.deposit_percent) ?? 25,
                ) ?? 0,
            }),
            milestonePaymentStatus: lead.milestone_payment_status ?? "pending",
            milestoneNotes: lead.milestone_notes ?? "",
            milestones: toMilestoneInputRows(lead.milestones),
          }),
        )
      })
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead.id])

  const attemptClose = useCallback(() => {
    if (isDirty) {
      const shouldClose = window.confirm("You have unsaved changes. Close this workspace?")
      if (!shouldClose) {
        return
      }
    }
    onClose()
  }, [isDirty, onClose])

  useEffect(() => {
    previousFocusedElementRef.current = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus()
    })

    return () => {
      document.body.style.overflow = previousOverflow
      if (previousFocusedElementRef.current instanceof HTMLElement) {
        previousFocusedElementRef.current.focus()
      }
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault()
        attemptClose()
        return
      }

      if (event.key !== "Tab") {
        return
      }

      const container = dialogRef.current
      if (!container) {
        return
      }

      const focusable = Array.from(
        container.querySelectorAll(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => !element.hasAttribute("disabled"))

      if (focusable.length === 0) {
        event.preventDefault()
        return
      }

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      const active = document.activeElement

      if (event.shiftKey && active === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && active === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [attemptClose])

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

  const handleCopyPortalLink = async () => {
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

  const handleSaveNotes = async () => {
    setNotesMessage("")
    setNotesError("")
    try {
      await onSaveNotes(lead, notes)
      setNotesMessage("Notes saved.")
      void reloadActivities()
      setInitialNotesSnapshot(buildNotesSnapshot(notes))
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
      setInitialFollowUpSnapshot(buildFollowUpSnapshot(followUpDate, followUpNote))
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

  const handleSendClientPortalLink = async () => {
    setPortalMessage("")
    setPortalError("")

    try {
      const updatedLead = await onSendClientPortalLink(lead)
      if (updatedLead?.portal_token) {
        setPortalToken(updatedLead.portal_token)
      }
      if (updatedLead?.portal_enabled != null) {
        setPortalEnabled(Boolean(updatedLead.portal_enabled))
      }
      setPortalMessage("Client portal link sent.")
      void reloadActivities()
    } catch (sendError) {
      setPortalError(sendError?.message ?? "We could not send the client portal link.")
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
      setInitialPortalSnapshot(
        buildPortalSnapshot({
          portalEnabled: Boolean(updatedLead?.portal_enabled ?? true),
          portalToken: updatedLead?.portal_token ?? "",
          projectStatus,
          nextStep,
          paymentStatus,
          totalProjectAmountInput,
          depositPercentInput,
          depositStatus,
          depositPaidAt,
          amountPaid,
          milestonePaymentStatus,
          milestoneNotes,
          milestones,
        }),
      )
    } catch (enableError) {
      setPortalError(enableError?.message ?? "We could not enable the client portal.")
    }
  }

  const handleSavePortal = async () => {
    setPortalMessage("")
    setPortalError("")

    if (validation.errors.length > 0) {
      setPortalError(validation.errors[0])
      return
    }

    try {
      const normalizedDepositPaidAt =
        depositStatus === "paid" ? depositPaidAt || new Date().toISOString() : null
      const milestonePayload = milestones
        .map((entry, index) => ({
          id: String(entry.id ?? `ms_${index + 1}`),
          title: String(entry.title ?? "").trim(),
          description: String(entry.description ?? "").trim(),
          amount: toNumberOrNull(entry.amount) ?? 0,
          status: MILESTONE_STATUS_VALUES.includes(String(entry.status ?? "").toLowerCase())
            ? String(entry.status).toLowerCase()
            : "draft",
          due_date: String(entry.due_date ?? "").trim() || null,
          deliverable_note: String(entry.deliverable_note ?? "").trim() || null,
          client_visible: entry.client_visible !== false,
          sort_order: toNumberOrNull(entry.sort_order) ?? index + 1,
          started_at: String(entry.started_at ?? "").trim() || null,
          delivered_at: String(entry.delivered_at ?? "").trim() || null,
          approved_at: String(entry.approved_at ?? "").trim() || null,
          completed_at: String(entry.completed_at ?? "").trim() || null,
          paid_at: String(entry.paid_at ?? "").trim() || null,
        }))
        .filter((entry) => entry.title || entry.description || entry.amount > 0)

      await onSavePortal(lead, {
        portalEnabled,
        portalToken: portalToken.trim(),
        projectStatus,
        nextStep: nextStep.trim(),
        paymentStatus,
        totalProjectAmount: toNumberOrNull(totalProjectAmountInput),
        depositPercent: toNumberOrNull(depositPercentInput),
        depositStatus:
          DEPOSIT_STATUS_VALUES.includes(String(depositStatus).toLowerCase())
            ? String(depositStatus).toLowerCase()
            : "pending",
        depositPaidAt: normalizedDepositPaidAt,
        amountPaid,
        currentMilestone: suggestedCurrentMilestone.trim(),
        milestonePaymentStatus,
        milestoneNotes: milestoneNotes.trim(),
        milestones: milestonePayload,
      })

      setPortalMessage(
        validation.warnings.length > 0
          ? `Saved with warning: ${validation.warnings[0]}`
          : "Client portal details saved.",
      )
      if (normalizedDepositPaidAt) {
        setDepositPaidAt(normalizedDepositPaidAt)
      }
      setInitialPortalSnapshot(
        buildPortalSnapshot({
          portalEnabled,
          portalToken: portalToken.trim(),
          projectStatus,
          nextStep: nextStep.trim(),
          paymentStatus,
          totalProjectAmountInput,
          depositPercentInput,
          depositStatus,
          depositPaidAt: normalizedDepositPaidAt ?? "",
          amountPaid,
          milestonePaymentStatus,
          milestoneNotes: milestoneNotes.trim(),
          milestones,
        }),
      )
      void reloadActivities()
    } catch (saveError) {
      setPortalError(saveError?.message ?? "We could not save portal details.")
    }
  }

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

  const setMilestoneWorkflowStatus = (index, status, actionLabel = "") => {
    setMilestones((current) =>
      current.map((entry, rowIndex) => {
        if (rowIndex !== index) {
          return entry
        }

        const transition = canTransitionMilestone({
          fromStatus: entry.status,
          toStatus: status,
          depositStatus,
        })

        if (!transition.ok) {
          setPortalError(transition.reason)
          return entry
        }

        const currentStatus = String(entry.status ?? "")
        const requiresConfirmation =
          status === "completed" ||
          status === "payment_verified" ||
          currentStatus === "completed" ||
          status === "payment_requested"

        if (requiresConfirmation) {
          const confirmed = window.confirm(
            actionLabel
              ? `${actionLabel} for this milestone?`
              : "Apply this milestone action?",
          )
          if (!confirmed) {
            return entry
          }
        }

        const { milestone } = applyMilestoneTransition({
          milestone: entry,
          toStatus: status,
          depositStatus,
        })
        return milestone
      }),
    )
  }

  const handleMarkDepositPaid = () => {
    setDepositStatus("paid")
    setDepositPaidAt(new Date().toISOString())
  }

  return (
    <>
      <motion.button
        type="button"
        aria-label="Close lead workspace"
        className="fixed inset-0 bg-black/70 backdrop-blur-md"
        onClick={attemptClose}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      />

      <motion.section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-workspace-title"
        className="fixed inset-2 z-50 mx-auto flex h-[calc(100dvh-1rem)] w-[min(1280px,98vw)] flex-col overflow-hidden rounded-3xl border border-white/15 bg-elevated/95 shadow-[0_35px_90px_-40px_rgba(0,0,0,0.95)] backdrop-blur-2xl sm:inset-4 sm:h-[calc(100dvh-2rem)] sm:w-[min(1280px,96vw)]"
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.99 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
      >
        <header className="border-b border-white/10 px-4 py-4 sm:px-6">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-[0.24em] text-cyan/80">
                Lead Workspace
              </p>
              <h2 id="lead-workspace-title" className="mt-2 break-words text-2xl font-semibold text-white sm:text-3xl">
                {lead.full_name}
              </h2>
              <p className="mt-1 break-all text-sm text-white/65">{lead.email}</p>
              <div className="mt-3">
                <LeadSurfaceBadges badges={surfaceBadges} />
              </div>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={attemptClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 text-muted transition hover:border-white/20 hover:text-white"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="grid min-h-0 flex-1 gap-4 overflow-hidden lg:grid-cols-[minmax(0,1fr)_360px]">
          <main className="space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            <SectionCard
              title="Lead Overview"
              subtitle="Pipeline context, follow-up controls, and immediate delivery direction."
            >
              <p className="text-sm font-medium text-cyan-100/90">{nextAction}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Last contacted</p>
                  <p className="mt-2 text-sm text-white/85">{formatLastContactedLine(lead)}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Follow-up</p>
                  <p className="mt-2 text-sm text-white/85">{formatFollowUpLine(lead) || "Not set"}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Record</p>
                  <p className="mt-2 text-sm text-white/85">{updatedLine || "—"}</p>
                </div>
              </div>
            </SectionCard>

            <SectionCard
              title="Milestone Payments & Delivery"
              subtitle="Project investment, 25% start deposit, remaining balance, and milestone schedule."
            >
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Project investment</p>
                  <p className="mt-2 text-sm font-semibold text-white">{formatCurrency(totalProjectAmount)}</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Start deposit</p>
                  <p className="mt-2 text-sm font-semibold text-white">
                    {formatCurrency(depositAmount)} ({depositPercent}%)
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Remaining balance</p>
                  <p className="mt-2 text-sm font-semibold text-white">{formatCurrency(remainingBalance)}</p>
                </div>
              </div>
              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">
                  Milestone lifecycle pipeline
                </p>
                <ol className="mt-2 grid gap-2 md:grid-cols-3">
                  {PORTAL_MILESTONE_STATUS_OPTIONS.map((option) => (
                    <li key={option.value} className="rounded-xl border border-white/10 bg-black/25 px-2.5 py-2 text-[11px] text-white/75">
                      {option.label}
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-2">
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Project investment (total)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={totalProjectAmountInput}
                    onChange={(event) => setTotalProjectAmountInput(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Start deposit percent
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={depositPercentInput}
                    onChange={(event) => setDepositPercentInput(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Deposit status
                  </label>
                  <select
                    value={depositStatus}
                    onChange={(event) => setDepositStatus(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                  >
                    {DEPOSIT_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value} className="bg-elevated text-white">
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Amount paid
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={String(amountPaid)}
                    readOnly
                    className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/90 outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Current milestone
                  </label>
                  <input
                    type="text"
                    value={suggestedCurrentMilestone}
                    readOnly
                    className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/90 outline-none"
                  />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  variant="secondary"
                  className="px-3 py-2 text-xs"
                  onClick={handleMarkDepositPaid}
                  disabled={depositStatus === "paid"}
                >
                  Mark deposit paid
                </Button>
                <p className="text-xs text-white/55">
                  {depositPaidAt
                    ? `Deposit paid at ${new Intl.DateTimeFormat(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date(depositPaidAt))}`
                    : "Deposit payment timestamp will appear after marked paid."}
                </p>
              </div>

              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Milestone pipeline overview
                  </label>
                  <p className="mt-2 rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white/85">
                    {nextMilestoneDue
                      ? `Current focus: ${getMilestoneLifecycleLabel(nextMilestoneDue.status)}`
                      : "No active milestone yet"}
                  </p>
                </div>
                <div>
                  <label className="text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                    Billing status
                  </label>
                  <select
                    value={paymentStatus}
                    onChange={(event) => setPaymentStatus(event.target.value)}
                    className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                  >
                    {PORTAL_PAYMENT_STATUS_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value} className="bg-elevated text-white">
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="mt-4 block text-xs font-medium uppercase tracking-[0.18em] text-white/50">
                Milestone notes
              </label>
              <textarea
                rows={3}
                value={milestoneNotes}
                onChange={(event) => setMilestoneNotes(event.target.value)}
                className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
              />

              <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/55">
                    Milestone schedule
                  </p>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      className="px-3 py-2 text-xs"
                      onClick={() => setShowAdvancedMilestoneFields((current) => !current)}
                    >
                      {showAdvancedMilestoneFields ? "Hide advanced fields" : "Show advanced fields"}
                    </Button>
                    <Button variant="secondary" className="px-3 py-2 text-xs" onClick={addMilestoneRow}>
                      Add milestone
                    </Button>
                  </div>
                </div>
                <p className="mt-2 text-xs text-white/55">
                  Keep milestones simple: title, scope, amount, and due date. Use action buttons to move each milestone forward.
                </p>
                <div className="mt-3 space-y-3">
                  {milestones.length === 0 ? (
                    <p className="text-xs text-white/45">
                      No milestones yet. Add milestone stages for delivery and billing.
                    </p>
                  ) : (
                    milestones.map((milestone, index) => (
                      <div key={`${milestone.id || "ms"}-${index}`} className="rounded-2xl border border-white/10 p-3">
                        {index > 0 && milestones[index - 1]?.status !== "completed" ? (
                          <p className="mb-2 text-xs text-amber-100">
                            Locked until previous milestone is completed.
                          </p>
                        ) : null}
                        <div className="grid gap-2 md:grid-cols-3">
                          <input
                            type="text"
                            value={milestone.title}
                            onChange={(event) => updateMilestoneRow(index, "title", event.target.value)}
                            placeholder="Milestone title (example: Client dashboard final QA)"
                            disabled={isMilestoneLocked(milestone.status)}
                            className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                          />
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={milestone.amount}
                            onChange={(event) => updateMilestoneRow(index, "amount", event.target.value)}
                            placeholder="Milestone amount"
                            disabled={isMilestoneLocked(milestone.status)}
                            className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                          />
                          <input
                            type="date"
                            value={milestone.due_date || ""}
                            onChange={(event) => updateMilestoneRow(index, "due_date", event.target.value)}
                            disabled={isMilestoneLocked(milestone.status)}
                            className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                          />
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="rounded-full border border-white/15 bg-white/5 px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-white/75">
                            {getMilestoneLifecycleLabel(milestone.status)}
                          </span>
                          <span className="rounded-full border border-cyan-300/20 bg-cyan-500/10 px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-cyan-100">
                            {getMilestonePaymentLabel(milestone.status)}
                          </span>
                          <span className="rounded-full border border-indigo-300/20 bg-indigo-500/10 px-2 py-1 text-[10px] uppercase tracking-[0.1em] text-indigo-100">
                            {getMilestoneDeliveryLabel(milestone.status)}
                          </span>
                          {getVisibleMilestoneActions({
                            status: milestone.status,
                            depositStatus,
                            previousComplete: index === 0 || milestones[index - 1]?.status === "completed",
                          }).map((action) => (
                            <Button
                              key={action.id}
                              variant="secondary"
                              className="px-2.5 py-1.5 text-[11px]"
                              onClick={() =>
                                setMilestoneWorkflowStatus(index, action.nextStatus, action.label)
                              }
                            >
                              {action.label}
                            </Button>
                          ))}
                        </div>
                        <ol className="mt-2 grid gap-1.5 sm:grid-cols-4 lg:grid-cols-8">
                          {MILESTONE_TIMELINE_STEPS.map((step) => {
                            const currentIndex = MILESTONE_TIMELINE_STEPS.indexOf(String(milestone.status ?? "draft"))
                            const stepIndex = MILESTONE_TIMELINE_STEPS.indexOf(step)
                            const isCurrent = step === String(milestone.status ?? "draft")
                            const isComplete = stepIndex < currentIndex
                            return (
                              <li
                                key={`${milestone.id || index}-${step}`}
                                className={`rounded-lg border px-2 py-1 text-[10px] ${
                                  isCurrent
                                    ? "border-cyan-300/35 bg-cyan-500/12 text-cyan-100"
                                    : isComplete
                                      ? "border-emerald-300/30 bg-emerald-500/10 text-emerald-100"
                                      : "border-white/10 bg-black/20 text-white/55"
                                }`}
                              >
                                {getMilestoneLifecycleLabel(step)}
                              </li>
                            )
                          })}
                        </ol>

                        <div className="mt-2 rounded-2xl border border-emerald-400/15 bg-emerald-500/8 px-3 py-2.5">
                          <p className="text-[10px] uppercase tracking-[0.14em] text-emerald-100/80">
                            Next Step
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-emerald-100/90">
                            {getMilestoneNextStepCopy(milestone.status)}
                          </p>
                        </div>

                        <textarea
                          rows={2}
                          value={milestone.description}
                          onChange={(event) => updateMilestoneRow(index, "description", event.target.value)}
                          placeholder="What is being delivered in this milestone?"
                          disabled={isMilestoneLocked(milestone.status)}
                          className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                        />
                        <textarea
                          rows={2}
                          value={milestone.deliverable_note || ""}
                          onChange={(event) =>
                            updateMilestoneRow(index, "deliverable_note", event.target.value)
                          }
                          placeholder="Client-facing handoff notes (optional)"
                          disabled={isMilestoneLocked(milestone.status)}
                          className="mt-2 w-full resize-none rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                        />
                        {showAdvancedMilestoneFields ? (
                          <div className="mt-2 rounded-2xl border border-white/10 bg-black/20 p-3">
                            <p className="text-[10px] uppercase tracking-[0.14em] text-white/50">
                              Advanced fields
                            </p>
                            <div className="mt-2 grid gap-2 md:grid-cols-3">
                              <input
                                type="text"
                                value={milestone.id}
                                onChange={(event) => updateMilestoneRow(index, "id", event.target.value)}
                                placeholder="Milestone ID"
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                              <input
                                type="number"
                                min="1"
                                step="1"
                                value={milestone.sort_order}
                                onChange={(event) => updateMilestoneRow(index, "sort_order", event.target.value)}
                                placeholder="Sort order"
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                              <label className="inline-flex items-center gap-2 text-xs text-white/75">
                                <input
                                  type="checkbox"
                                  checked={milestone.client_visible !== false}
                                  onChange={(event) =>
                                    updateMilestoneRow(index, "client_visible", event.target.checked)
                                  }
                                  disabled={isMilestoneLocked(milestone.status)}
                                  className="h-4 w-4 rounded border-white/20 bg-black/20 accent-cyan-300"
                                />
                                Client visible
                              </label>
                            </div>
                            <div className="mt-2 grid gap-2 md:grid-cols-3">
                              <input
                                type="datetime-local"
                                value={milestone.started_at || ""}
                                onChange={(event) => updateMilestoneRow(index, "started_at", event.target.value)}
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                              <input
                                type="datetime-local"
                                value={milestone.delivered_at || ""}
                                onChange={(event) => updateMilestoneRow(index, "delivered_at", event.target.value)}
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                              <input
                                type="datetime-local"
                                value={milestone.approved_at || ""}
                                onChange={(event) => updateMilestoneRow(index, "approved_at", event.target.value)}
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                              <input
                                type="datetime-local"
                                value={milestone.paid_at || ""}
                                onChange={(event) => updateMilestoneRow(index, "paid_at", event.target.value)}
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                              <input
                                type="datetime-local"
                                value={milestone.completed_at || ""}
                                onChange={(event) => updateMilestoneRow(index, "completed_at", event.target.value)}
                                disabled={isMilestoneLocked(milestone.status)}
                                className="min-h-11 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white outline-none focus:border-indigo-400/50"
                              />
                            </div>
                          </div>
                        ) : null}

                        <div className="mt-2 flex justify-end">
                          <Button
                            variant="secondary"
                            className="px-3 py-2 text-xs"
                            onClick={() => removeMilestoneRow(index)}
                            disabled={isMilestoneLocked(milestone.status)}
                          >
                            Remove milestone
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
                  {formatCurrency(nextMilestoneDue.amount)})
                </p>
              ) : null}
              <p className="mt-2 text-xs text-white/40">
                Deposit, remaining balance, and next payment due are calculated automatically.
              </p>
              {validation.warnings.length > 0 ? (
                <p className="mt-3 text-sm text-amber-100">{validation.warnings[0]}</p>
              ) : null}
              {validation.errors.length > 0 ? (
                <p className="mt-3 text-sm text-rose-100">{validation.errors[0]}</p>
              ) : null}
            </SectionCard>

            <SectionCard title="Intake Summary" subtitle="Client-submitted intake context and planning details.">
              <div className="grid gap-4 sm:grid-cols-2">
                <KeyValue
                  label="Submitted"
                  value={
                    lead.created_at ? dateFormatter.format(new Date(lead.created_at)) : "—"
                  }
                />
                <KeyValue label="Company / brand" value={lead.company_brand} />
                <PhoneValue phone={lead.phone} />
                <KeyValue label="Planning session" value={formatPlanningSessionLine(lead)} />
                <KeyValue label="Platform" value={lead.platform_needed} />
                <KeyValue label="Budget" value={lead.budget_range} />
                <KeyValue label="Timeline" value={lead.desired_timeline} />
                <KeyValue label="Summary" value={lead.project_summary} multiline />
                <KeyValue label="Audience" value={lead.audience} multiline />
                <KeyValue label="Core features" value={lead.core_features} multiline />
                <KeyValue label="References" value={lead.reference_links} multiline />
                <KeyValue label="Their notes" value={lead.additional_notes} multiline />
              </div>
            </SectionCard>

            <SectionCard title="Private Admin Notes" subtitle="Internal-only notes, objections, and operational context.">
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                rows={5}
                className="w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
              />
              {notesMessage ? <p className="mt-3 text-sm text-emerald-100">{notesMessage}</p> : null}
              {notesError ? <p className="mt-3 text-sm text-rose-100">{notesError}</p> : null}
              <Button className="mt-4" onClick={handleSaveNotes} disabled={savingNotes}>
                {savingNotes ? "Saving…" : "Save notes"}
              </Button>
            </SectionCard>
          </main>

          <aside className="overflow-y-auto border-t border-white/10 px-4 py-4 sm:px-6 lg:border-l lg:border-t-0">
            <div className="sticky top-0 z-10 rounded-3xl border border-white/12 bg-elevated/90 p-4 backdrop-blur-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan-100/85">
                Quick Actions
              </p>
              <div className="mt-3 grid gap-2">
                <Button
                  className="w-full"
                  onClick={handleSavePortal}
                  disabled={savingPortal || validation.errors.length > 0}
                >
                  {savingPortal ? "Saving…" : "Save portal settings"}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleEnableClientPortal}
                  disabled={enablingPortal}
                >
                  {enablingPortal ? "Enabling…" : "Enable client portal"}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleCopyPortalLink}
                  disabled={!portalEnabled || !portalToken}
                >
                  {copiedPortalLink ? (
                    <>
                      <Check className="h-4 w-4" />
                      Copied link
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      Copy portal link
                    </>
                  )}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleSendClientPortalLink}
                  disabled={!lead.email || sendingClientPortalLink}
                >
                  <Mail className="h-4 w-4" />
                  {sendingClientPortalLink ? "Sending…" : "Send client portal link"}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={handleSendIntroLink}
                  disabled={!lead.email || sendingIntroLink}
                >
                  <Calendar className="h-4 w-4" />
                  {sendingIntroLink ? "Sending…" : "Send intro link"}
                </Button>
              </div>
              {portalMessage ? <p className="mt-3 text-xs text-emerald-100">{portalMessage}</p> : null}
              {portalError ? <p className="mt-3 text-xs text-rose-100">{portalError}</p> : null}
            </div>

            <div className="mt-4 space-y-4">
              <SectionCard title="Pipeline Status" subtitle="Control lead and client-facing project state.">
                <label className="text-xs uppercase tracking-[0.18em] text-white/50">Pipeline status</label>
                <div className="mt-2">
                  <StatusSelect
                    value={lead.status}
                    disabled={updatingStatus}
                    onChange={(nextStatus) => onStatusChange(lead, nextStatus)}
                  />
                </div>

                <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-white/50">
                  Project status (client)
                </label>
                <select
                  value={projectStatus}
                  onChange={(event) => setProjectStatus(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                >
                  {PORTAL_PROJECT_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value} className="bg-elevated text-white">
                      {option.label}
                    </option>
                  ))}
                </select>

                <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-white/50">
                  Next step
                </label>
                <textarea
                  value={nextStep}
                  onChange={(event) => setNextStep(event.target.value)}
                  rows={3}
                  className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                />
              </SectionCard>

              <SectionCard title="Portal Controls" subtitle="Security and access settings for client portal delivery.">
                <label className="inline-flex items-center gap-2 text-sm text-white/80">
                  <input
                    type="checkbox"
                    checked={portalEnabled}
                    onChange={(event) => setPortalEnabled(event.target.checked)}
                    className="h-4 w-4 rounded border-white/20 bg-black/20 accent-cyan-300"
                  />
                  Client portal enabled
                </label>
                <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-white/50">
                  Portal token
                </label>
                <input
                  value={portalToken}
                  onChange={(event) => setPortalToken(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 font-mono text-xs text-white outline-none focus:border-indigo-400/50"
                />
                {portalLink ? (
                  <p className="mt-2 break-all text-xs text-cyan-100/85">{portalLink}</p>
                ) : null}
                <div className="mt-4">
                  <Button variant="secondary" className="w-full" onClick={handleCopyEmail}>
                    {copiedEmail ? (
                      <>
                        <Check className="h-4 w-4" />
                        Copied email
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4" />
                        Copy lead email
                      </>
                    )}
                  </Button>
                </div>
              </SectionCard>

              <SectionCard title="Follow-up" subtitle="Reminder controls for operational continuity.">
                <label className="text-xs uppercase tracking-[0.18em] text-white/50">Next follow-up date</label>
                <input
                  type="date"
                  value={followUpDate}
                  onChange={(event) => setFollowUpDate(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                />
                <label className="mt-4 block text-xs uppercase tracking-[0.18em] text-white/50">
                  Follow-up note
                </label>
                <input
                  type="text"
                  value={followUpNote}
                  onChange={(event) => setFollowUpNote(event.target.value)}
                  className="mt-2 min-h-11 w-full rounded-2xl border border-white/10 bg-black/30 px-4 py-3 text-sm text-white outline-none focus:border-indigo-400/50"
                />
                {followUpMessage ? <p className="mt-3 text-sm text-emerald-100">{followUpMessage}</p> : null}
                {followUpError ? <p className="mt-3 text-sm text-rose-100">{followUpError}</p> : null}
                <div className="mt-3 flex gap-2">
                  <Button className="flex-1" onClick={handleSaveFollowUp} disabled={savingFollowUp}>
                    {savingFollowUp ? "Saving…" : "Save"}
                  </Button>
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setFollowUpDate("")
                      setFollowUpNote("")
                    }}
                  >
                    Clear
                  </Button>
                </div>
              </SectionCard>

              <SectionCard title="Intro Link" subtitle="Track and send intro scheduling actions.">
                <p className="text-sm text-white/80">
                  {introLinkSentAt ? `Sent ${introLinkSentAt}` : "Intro link not sent yet."}
                </p>
                {introLinkMessage ? <p className="mt-3 text-sm text-emerald-100">{introLinkMessage}</p> : null}
                {introLinkError ? <p className="mt-3 text-sm text-rose-100">{introLinkError}</p> : null}
                <Button className="mt-3 w-full" onClick={handleSendIntroLink} disabled={!lead.email || sendingIntroLink}>
                  <Calendar className="h-4 w-4" />
                  {sendingIntroLink ? "Sending…" : "Send intro link"}
                </Button>
              </SectionCard>

              <SectionCard title="Activity Timeline" subtitle="Recent CRM and operational activity for this lead.">
                {activitiesLoading ? (
                  <p className="text-sm text-white/65">Loading activity…</p>
                ) : activitiesSchemaUnavailable ? (
                  <p className="text-sm text-white/65">Activity log temporarily unavailable.</p>
                ) : activities.length === 0 ? (
                  <p className="text-sm text-white/65">No logged activity yet.</p>
                ) : (
                  <ul className="space-y-2">
                    {activities.map((entry) => (
                      <li key={entry.id} className="rounded-2xl border border-white/10 bg-black/25 px-3 py-2.5">
                        <p className="text-sm text-white/90">{entry.summary}</p>
                        <p className="mt-1 text-xs text-white/45">
                          {new Intl.DateTimeFormat(undefined, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(entry.created_at))}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </SectionCard>

              <div className="rounded-3xl border border-white/10 bg-black/25 p-4">
                <p className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-cyan-100/85">
                  <Shield className="h-3.5 w-3.5" />
                  Workspace State
                </p>
                <p className="mt-2 text-sm text-white/75">
                  {isDirty
                    ? `Unsaved changes: ${[
                        notesDirty ? "notes" : null,
                        followUpDirty ? "follow-up" : null,
                        portalDirty ? "portal" : null,
                      ]
                        .filter(Boolean)
                        .join(", ")}.`
                    : "All changes synced for this lead workspace."}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </motion.section>
    </>
  )
}

export default function LeadDetailDrawer({
  lead,
  onClose,
  onStatusChange,
  onSaveNotes,
  onSendIntroLink,
  onSendClientPortalLink = async () => null,
  onSaveFollowUp,
  onSavePortal,
  onEnableClientPortal,
  updatingStatus = false,
  savingNotes = false,
  sendingIntroLink = false,
  sendingClientPortalLink = false,
  savingFollowUp = false,
  savingPortal = false,
  enablingPortal = false,
}) {
  return (
    <AnimatePresence>
      {lead ? (
        <LeadCommandCenter
          key={lead.id}
          lead={lead}
          onClose={onClose}
          onStatusChange={onStatusChange}
          onSaveNotes={onSaveNotes}
          onSendIntroLink={onSendIntroLink}
          onSendClientPortalLink={onSendClientPortalLink}
          onSaveFollowUp={onSaveFollowUp}
          onSavePortal={onSavePortal}
          onEnableClientPortal={onEnableClientPortal}
          updatingStatus={updatingStatus}
          savingNotes={savingNotes}
          sendingIntroLink={sendingIntroLink}
          sendingClientPortalLink={sendingClientPortalLink}
          savingFollowUp={savingFollowUp}
          savingPortal={savingPortal}
          enablingPortal={enablingPortal}
        />
      ) : null}
    </AnimatePresence>
  )
}

import { motion } from "framer-motion"
import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import { introCallCalendlyUrl } from "../config/scheduling"
import { siteSeo } from "../config/seo"
import { normalizeLeadStatus } from "../config/admin"
import { usePageMeta } from "../hooks/usePageMeta"
import {
  DEPOSIT_STATUS_LABELS,
  MILESTONE_PAYMENT_STATUS_LABELS,
  calculateRemainingBalance,
  findNextPaymentDue,
  getMilestoneDeliveryLabel,
  getMilestonePaymentLabel,
  getStatusLabel,
  normalizeMilestones,
  toNumberOrNull,
} from "../lib/milestonePayments"
import { ClientPortalWorkspace } from "../components/clientPortal/ClientPortalWorkspace"
import { WorkspaceGridOverlay } from "../components/clientPortal/ClientPortalShell"
import { buildWorkspaceModel } from "../components/clientPortal/clientPortalWorkspaceModel"
import { fetchClientPortalLead } from "../lib/clientPortal"

const PAGE_TITLE = "Client Portal | Bryant Labs"
const PAGE_DESCRIPTION = "Secure Bryant Labs project portal."
const FALLBACK_CALENDLY_URL = import.meta.env.VITE_CALENDLY_INTRO_URL?.trim() ?? ""
const PORTAL_STEPS = [
  "Intake Submitted",
  "Intro Scheduled",
  "Proposal Review",
  "Development",
  "Delivery",
]

const STATUS_META = {
  intake_received: {
    label: "Intake Received",
    step: 0,
    className: "border-cyan-400/30 bg-cyan-500/15 text-cyan-100 shadow-[0_0_28px_-14px_rgba(34,211,238,0.95)]",
  },
  in_review: {
    label: "In Review",
    step: 1,
    className:
      "border-indigo-400/30 bg-indigo-500/15 text-indigo-100 shadow-[0_0_28px_-14px_rgba(129,140,248,0.95)]",
  },
  proposal_sent: {
    label: "Proposal Sent",
    step: 2,
    className:
      "border-amber-400/30 bg-amber-500/15 text-amber-100 shadow-[0_0_28px_-14px_rgba(251,191,36,0.95)]",
  },
  active_build: {
    label: "Active Build",
    step: 3,
    className:
      "border-violet-400/30 bg-violet-500/15 text-violet-100 shadow-[0_0_28px_-14px_rgba(167,139,250,0.95)]",
  },
  awaiting_approval: {
    label: "Awaiting Approval",
    step: 3,
    className:
      "border-blue-400/30 bg-blue-500/15 text-blue-100 shadow-[0_0_28px_-14px_rgba(96,165,250,0.95)]",
  },
  completed: {
    label: "Completed",
    step: 4,
    className:
      "border-emerald-400/30 bg-emerald-500/15 text-emerald-100 shadow-[0_0_28px_-14px_rgba(16,185,129,0.95)]",
  },
  closed_lost: {
    label: "On Hold",
    step: 2,
    className:
      "border-rose-400/30 bg-rose-500/15 text-rose-100 shadow-[0_0_28px_-14px_rgba(251,113,133,0.95)]",
  },
}

function statusAliasKey(status) {
  const value = String(status ?? "").trim().toLowerCase()
  if (!value) {
    return "intake_received"
  }

  if (STATUS_META[value]) {
    return value
  }

  const mappedLeadStatus = normalizeLeadStatus(value)
  if (mappedLeadStatus === "new") {
    return "intake_received"
  }
  if (mappedLeadStatus === "contacted" || mappedLeadStatus === "intro_scheduled") {
    return "in_review"
  }
  if (mappedLeadStatus === "proposal_sent") {
    return "proposal_sent"
  }
  if (mappedLeadStatus === "closed_won") {
    return "active_build"
  }
  if (mappedLeadStatus === "closed_lost" || mappedLeadStatus === "archived") {
    return "closed_lost"
  }

  if (value.includes("review")) {
    return "in_review"
  }
  if (value.includes("proposal")) {
    return "proposal_sent"
  }
  if (value.includes("build") || value.includes("develop")) {
    return "active_build"
  }
  if (value.includes("approval")) {
    return "awaiting_approval"
  }
  if (value.includes("complete") || value.includes("delivered")) {
    return "completed"
  }

  return "intake_received"
}

function formatMaybe(value, fallback) {
  const text = String(value ?? "").trim()
  return text || fallback
}

function contextualEmpty(field) {
  const copy = {
    next_step: "Next actions will appear once onboarding is complete.",
    total_project_amount: "Project investment is being finalized.",
    milestone_notes: "Milestone notes will be published after scope alignment.",
    desired_timeline: "Timeline will be finalized after the strategy session.",
    project_summary: "Intake summary is being prepared for this workspace.",
    budget_range: "Budget guidance will be confirmed during planning.",
    platform_needed: "Platform recommendations will appear after technical review.",
    current_milestone: "Current delivery phase will appear after onboarding.",
  }

  return copy[field] || "This section will be updated as your project progresses."
}

function getStatusMeta(projectStatus, leadStatus) {
  const key = statusAliasKey(projectStatus || leadStatus)
  return STATUS_META[key] ?? STATUS_META.intake_received
}

function getTimelineStepFromStatus(projectStatus, leadStatus) {
  const normalizedProject = String(projectStatus ?? "").trim().toLowerCase()
  const normalizedLead = normalizeLeadStatus(String(leadStatus ?? "").trim().toLowerCase())
  const meta = getStatusMeta(projectStatus, leadStatus)

  if (normalizedProject === "awaiting_approval" || normalizedProject === "completed") {
    return 4
  }
  if (normalizedProject === "proposal_sent") {
    return 2
  }
  if (normalizedProject === "active_build") {
    return 3
  }
  if (normalizedProject === "in_review") {
    return 1
  }
  if (normalizedProject === "intake_received") {
    return 0
  }

  if (normalizedLead === "intro_scheduled") {
    return 1
  }
  if (normalizedLead === "proposal_sent") {
    return 2
  }
  if (normalizedLead === "closed_won") {
    return 3
  }
  if (normalizedLead === "closed_lost" || normalizedLead === "archived") {
    return 2
  }

  return meta.step
}

function LoadingPortalSkeleton() {
  return (
    <section className="relative min-h-screen bg-[#06080d] py-6 sm:py-8">
      <WorkspaceGridOverlay />
      <div className="relative mx-auto max-w-7xl animate-pulse px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-white/10 bg-[#0a0d14] p-6">
          <div className="h-3 w-48 rounded bg-white/15" />
          <div className="mt-4 h-9 w-72 max-w-full rounded-lg bg-white/20" />
          <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-6">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-20 rounded-xl border border-white/10 bg-white/[0.04]" />
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="h-48 rounded-2xl border border-white/10 bg-white/[0.03]" />
            <div className="h-64 rounded-2xl border border-white/10 bg-white/[0.03]" />
          </div>
          <div className="space-y-4 lg:col-span-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-36 rounded-2xl border border-white/10 bg-white/[0.03]" />
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function PortalUnavailable({ serverFailure = false }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
      <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.06] to-black/35 p-8 text-center shadow-[0_24px_42px_-28px_rgba(0,0,0,0.9)] sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan/80">
          Bryant Labs
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">
          {serverFailure ? "Portal temporarily unavailable" : "Portal not available"}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-white/70 sm:text-base">
          {serverFailure
            ? "The portal service is temporarily unavailable. Please retry shortly or contact Bryant Labs if this persists."
            : "This portal link is invalid, expired, or not enabled yet. Contact Bryant Labs and we can help with access."}
        </p>
        <div className="mt-8 flex justify-center">
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-white/15 px-6 py-3 text-sm font-medium text-white/85 transition hover:border-white/30 hover:text-white"
          >
            Back to bryantlabs.dev
          </Link>
        </div>
      </div>
    </div>
  )
}

export default function ClientPortalPage() {
  const { token } = useParams()
  const { pathname } = useLocation()
  const [loading, setLoading] = useState(true)
  const [isAvailable, setIsAvailable] = useState(true)
  const [isServerFailure, setIsServerFailure] = useState(false)
  const [lead, setLead] = useState(null)
  const [approveTarget, setApproveTarget] = useState(null)

  usePageMeta({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: pathname,
    robots: "noindex, nofollow",
  })

  useEffect(() => {
    let active = true

    async function loadPortal() {
      setLoading(true)
      setIsAvailable(true)
      setIsServerFailure(false)

      try {
        const portalLead = await fetchClientPortalLead(token)
        if (!active) {
          return
        }
        setLead(portalLead)
      } catch (error) {
        if (!active) {
          return
        }
        setLead(null)
        setIsAvailable(false)
        setIsServerFailure((error?.status ?? 0) >= 500)
        if ((error?.status ?? 0) >= 500) {
          console.error("[Bryant Labs] client portal failed to load", error)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    void loadPortal()

    return () => {
      active = false
    }
  }, [token])

  const calendlyUrl = useMemo(
    () => FALLBACK_CALENDLY_URL || introCallCalendlyUrl || "",
    [],
  )

  const statusMeta = getStatusMeta(lead?.project_status, null)
  const timelineStep = getTimelineStepFromStatus(lead?.project_status, null)
  const statusValue = formatMaybe(lead?.project_status_label, statusMeta.label)
  const nextStep = formatMaybe(lead?.next_step, contextualEmpty("next_step"))
  const intakeSummary = formatMaybe(lead?.project_summary, contextualEmpty("project_summary"))
  const milestones = normalizeMilestones(lead?.milestones).filter(
    (milestone) => milestone.client_visible !== false,
  )
  const totalProjectAmount = toNumberOrNull(lead?.total_project_amount) ?? 0
  const depositPercent = toNumberOrNull(lead?.deposit_percent) ?? 25
  const amountPaid = toNumberOrNull(lead?.amount_paid) ?? 0
  const depositAmount =
    toNumberOrNull(lead?.deposit_amount) ||
    (totalProjectAmount > 0 ? (totalProjectAmount * depositPercent) / 100 : 0)
  const remainingBalance =
    toNumberOrNull(lead?.remaining_balance) ??
    Math.max(calculateRemainingBalance(totalProjectAmount, amountPaid) ?? 0, 0)
  const milestonePaymentStatus = formatMaybe(
    lead?.milestone_payment_status_label,
    getStatusLabel(lead?.milestone_payment_status, MILESTONE_PAYMENT_STATUS_LABELS, "Pending"),
  )
  const depositStatusLabel = formatMaybe(
    lead?.deposit_status_label,
    getStatusLabel(lead?.deposit_status, DEPOSIT_STATUS_LABELS, "Deposit Pending"),
  )
  const milestoneNotes = formatMaybe(lead?.milestone_notes, contextualEmpty("milestone_notes"))
  const nextMilestonePayment = findNextPaymentDue(milestones)
  const enrichedMilestones = milestones.map((milestone, index) => {
    const raw = Array.isArray(lead?.milestones) ? lead.milestones[index] : null
    return {
      ...milestone,
      payment_stage_label:
        raw?.payment_stage_label ?? getMilestonePaymentLabel(milestone.status),
      delivery_stage_label:
        raw?.delivery_stage_label ?? getMilestoneDeliveryLabel(milestone.status),
    }
  })
  const clientName = formatMaybe(lead?.full_name, "Client")
  const companyName = formatMaybe(lead?.company_brand, "")
  const milestoneNotesFallback = contextualEmpty("milestone_notes")
  const bookingNeeded =
    ["Intake Received", "In Review", "Proposal In Review"].includes(statusValue)
  const workspace = useMemo(
    () =>
      buildWorkspaceModel({
        lead,
        milestones: enrichedMilestones,
        statusLabel: statusValue,
        depositStatusLabel,
        milestonePaymentStatus,
      }),
    [lead, enrichedMilestones, statusValue, depositStatusLabel, milestonePaymentStatus],
  )
  const syncedAt = new Date().toISOString()

  function handleConfirmApproval() {
    if (!approveTarget) return
    const subject = `[Portal] ${companyName || clientName} — Approve ${approveTarget.title || "milestone"}`
    const body = `Hi Bryant Labs,\n\nI approve "${approveTarget.title || "this milestone"}" and confirm deliverables meet expectations.\n\nThank you,\n${clientName}`
    const params = new URLSearchParams({ subject, body })
    window.location.href = `mailto:${siteSeo.contactEmail}?${params.toString()}`
    setApproveTarget(null)
  }

  if (loading) {
    return <LoadingPortalSkeleton />
  }

  if (!isAvailable || !lead) {
    return <PortalUnavailable serverFailure={isServerFailure} />
  }

  return (
    <section className="relative min-h-screen overflow-x-clip bg-[#06080d] py-6 sm:py-8">
      <WorkspaceGridOverlay />
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <ClientPortalWorkspace
          lead={lead}
          workspace={workspace}
          statusMeta={statusMeta}
          statusLabel={statusValue}
          clientName={clientName}
          companyName={companyName}
          enrichedMilestones={enrichedMilestones}
          milestoneNotes={milestoneNotes}
          milestoneNotesFallback={milestoneNotesFallback}
          portalSteps={PORTAL_STEPS}
          timelineStep={timelineStep}
          bookingNeeded={bookingNeeded}
          calendlyUrl={calendlyUrl}
          nextStep={nextStep}
          intakeSummary={intakeSummary}
          contextualEmpty={contextualEmpty}
          formatMaybe={formatMaybe}
          totalProjectAmount={totalProjectAmount}
          depositAmount={depositAmount}
          depositPercent={depositPercent}
          depositStatusLabel={depositStatusLabel}
          amountPaid={amountPaid}
          remainingBalance={remainingBalance}
          nextMilestonePayment={nextMilestonePayment}
          approveTarget={approveTarget}
          onRequestApprove={setApproveTarget}
          onCloseApproval={() => setApproveTarget(null)}
          onConfirmApproval={handleConfirmApproval}
          syncedAt={syncedAt}
        />
      </motion.div>
    </section>
  )
}

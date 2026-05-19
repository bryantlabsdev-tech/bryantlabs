import { motion } from "framer-motion"
import { CheckCircle2, Clock3, ShieldCheck, Sparkles } from "lucide-react"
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
  getStatusLabel,
  normalizeMilestones,
  toNumberOrNull,
} from "../lib/milestonePayments"
import { fetchClientPortalLead } from "../lib/clientPortal"

const PAGE_TITLE = "Client Portal | Bryant Labs"
const PAGE_DESCRIPTION = "Secure Bryant Labs project portal."
const FALLBACK_CALENDLY_URL = import.meta.env.VITE_CALENDLY_INTRO_URL?.trim() ?? ""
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

function formatCurrency(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) {
    return contextualEmpty("total_project_amount")
  }

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount)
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

function SurfaceCard({ children, className = "", delay = 0 }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.32, ease: "easeOut", delay }}
      whileHover={{ y: -3 }}
      className={`group relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.08] via-white/[0.03] to-black/35 p-5 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-6 ${className}`}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_62%)] opacity-60 transition group-hover:opacity-80" />
      <div className="relative">{children}</div>
    </motion.article>
  )
}

function LoadingPortalSkeleton() {
  return (
    <section className="relative min-h-screen py-14 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="animate-pulse rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-8">
          <div className="h-3 w-40 rounded-full bg-white/20" />
          <div className="mt-4 h-8 w-64 rounded-xl bg-white/25 sm:w-80" />
          <div className="mt-4 h-4 w-full max-w-xl rounded-full bg-white/15" />
        </div>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="animate-pulse rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6"
            >
              <div className="h-3 w-28 rounded-full bg-white/20" />
              <div className="mt-4 h-6 w-2/3 rounded-xl bg-white/20" />
              <div className="mt-4 h-4 w-full rounded-full bg-white/10" />
              <div className="mt-2 h-4 w-10/12 rounded-full bg-white/10" />
            </div>
          ))}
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
  const currentMilestone = formatMaybe(lead?.current_milestone, contextualEmpty("current_milestone"))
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
  const bookingNeeded =
    ["Intake Received", "In Review", "Proposal In Review"].includes(statusValue)

  if (loading) {
    return <LoadingPortalSkeleton />
  }

  if (!isAvailable || !lead) {
    return <PortalUnavailable serverFailure={isServerFailure} />
  }

  return (
    <section className="relative min-h-screen overflow-x-clip py-14 sm:py-20">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.2),transparent_58%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,rgba(34,211,238,0.12),transparent_55%)]" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"
      >
        <header className="relative overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-b from-white/[0.1] via-white/[0.04] to-black/40 p-6 shadow-[0_28px_60px_-34px_rgba(0,0,0,0.98)] backdrop-blur-2xl sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(129,140,248,0.28),transparent_38%)]" />
          <div className="relative flex flex-col gap-4 sm:gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.24em] text-cyan-100/85">
                <Sparkles className="h-3.5 w-3.5" />
                Bryant Labs Operating Portal
              </p>
              <span className={`inline-flex rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.className}`}>
                {statusMeta.label}
              </span>
            </div>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {formatMaybe(lead.full_name, "Bryant Labs Client")}
              </h1>
              <p className="mt-2 text-sm text-white/70 sm:text-base">
                {formatMaybe(lead.company_brand, "Project workspace")} · Welcome to your BryantLabs
                project portal.
              </p>
            </div>
          </div>
        </header>

        <SurfaceCard className="mt-5" delay={0.05}>
          <p className="text-xs uppercase tracking-[0.18em] text-white/45">Project progress</p>
          <ol className="mt-4 grid gap-3 sm:grid-cols-5">
            {PORTAL_STEPS.map((step, index) => {
              const isComplete = index < timelineStep
              const isCurrent = index === timelineStep
              return (
                <li
                  key={step}
                  className={`rounded-2xl border px-3 py-3 text-center text-xs transition sm:text-[11px] ${
                    isCurrent
                      ? "border-cyan-300/40 bg-cyan-500/12 text-cyan-100 shadow-[0_0_26px_-16px_rgba(34,211,238,0.95)]"
                      : isComplete
                        ? "border-emerald-300/30 bg-emerald-500/10 text-emerald-100"
                        : "border-white/10 bg-black/25 text-white/55"
                  }`}
                >
                  <span className="mb-1 block text-[10px] uppercase tracking-[0.12em] text-white/45">
                    Step {index + 1}
                  </span>
                  {step}
                </li>
              )
            })}
          </ol>
        </SurfaceCard>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <SurfaceCard delay={0.09}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Current status</p>
            <p className="mt-3 text-2xl font-semibold text-white">{statusValue}</p>
            <p className="mt-5 text-xs uppercase tracking-[0.18em] text-white/45">Next action</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/85">{nextStep}</p>
          </SurfaceCard>

          <SurfaceCard delay={0.13}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Onboarding action</p>
            {bookingNeeded && calendlyUrl ? (
              <>
                <p className="mt-3 text-sm text-white/80">
                  Book your intro call to confirm scope, timeline, and delivery milestones.
                </p>
                <a
                  href={calendlyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-medium text-ink transition hover:bg-white/90"
                >
                  Book Intro Session
                </a>
              </>
            ) : (
              <p className="mt-3 text-sm text-white/80">
                Intro is scheduled or completed. Milestones and deliverables will continue here.
              </p>
            )}
            <p className="mt-7 text-xs uppercase tracking-[0.18em] text-white/45">Contact</p>
            <a
              href={`mailto:${siteSeo.contactEmail}`}
              className="mt-2 inline-block text-sm text-cyan-200/90 underline decoration-white/25 underline-offset-4 transition hover:text-white"
            >
              {siteSeo.contactEmail}
            </a>
          </SurfaceCard>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <SurfaceCard delay={0.17}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Project investment</p>
            <p className="mt-3 text-3xl font-semibold text-white">{formatCurrency(totalProjectAmount)}</p>
            <p className="mt-3 text-xs text-white/50">
              Milestone payments are tracked against this engagement total.
            </p>
          </SurfaceCard>

          <SurfaceCard delay={0.21}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Start deposit</p>
            <p className="mt-3 text-2xl font-semibold text-white">{formatCurrency(depositAmount)}</p>
            <p className="mt-1 text-xs text-white/55">
              {depositPercent}% deposit required to begin delivery.
            </p>
            <p className="mt-3 text-xs uppercase tracking-[0.18em] text-white/45">Deposit status</p>
            <p className="mt-2 text-sm font-medium text-white/90">{depositStatusLabel}</p>
            <p className="mt-4 text-xs uppercase tracking-[0.18em] text-white/45">Amount paid</p>
            <p className="mt-2 text-lg font-semibold text-white">{formatCurrency(amountPaid)}</p>
            <p className="mt-4 text-xs uppercase tracking-[0.18em] text-white/45">Remaining balance</p>
            <p className="mt-2 text-lg font-semibold text-white">{formatCurrency(remainingBalance)}</p>
            {lead?.deposit_paid_at ? (
              <p className="mt-2 text-[11px] text-white/50">
                Deposit paid{" "}
                {new Intl.DateTimeFormat(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(lead.deposit_paid_at))}
              </p>
            ) : null}
          </SurfaceCard>

          <SurfaceCard delay={0.25}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Delivery phase</p>
            <p className="mt-3 text-xl font-semibold text-white">{currentMilestone}</p>
            <p className="mt-4 text-xs uppercase tracking-[0.18em] text-white/45">Milestone payments</p>
            <p className="mt-2 text-sm text-white/85">{milestonePaymentStatus}</p>
            {nextMilestonePayment ? (
              <p className="mt-3 text-xs text-cyan-100/85">
                Next payment due: {nextMilestonePayment.title || "Milestone"} (
                {formatCurrency(nextMilestonePayment.amount)})
              </p>
            ) : (
              <p className="mt-3 text-xs text-white/55">
                Next payment due will appear once milestone billing is scheduled.
              </p>
            )}
          </SurfaceCard>
        </div>

        <SurfaceCard delay={0.27} className="mt-4">
          <p className="text-xs uppercase tracking-[0.18em] text-white/45">Milestone notes</p>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/80">
            {milestoneNotes}
          </p>
          <p className="mt-4 text-xs uppercase tracking-[0.18em] text-white/45">
            Milestone progress
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {milestones.length === 0 ? (
              <p className="text-sm text-white/60">
                Milestone schedule will appear once delivery phases are finalized.
              </p>
            ) : (
              milestones.map((milestone, index) => (
                <div key={`${milestone.title}-${index}`} className="rounded-2xl border border-white/10 bg-black/20 p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-white">{milestone.title || `Milestone ${index + 1}`}</p>
                    <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-white/70">
                      {getStatusLabel(milestone.status, MILESTONE_STATUS_LABELS, "Payment Pending")}
                    </span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <p className="text-[11px] text-cyan-100/80">
                      Payment: {formatMaybe(milestone.payment_stage_label, "Not Requested")}
                    </p>
                    <p className="text-[11px] text-indigo-100/80">
                      Delivery: {formatMaybe(milestone.delivery_stage_label, "Work Not Started")}
                    </p>
                  </div>
                  {milestone.description ? (
                    <p className="mt-2 text-xs leading-relaxed text-white/65">{milestone.description}</p>
                  ) : null}
                <p className="mt-2 text-xs text-cyan-100/80">{formatCurrency(milestone.amount)}</p>
                {milestone.due_date ? (
                  <p className="mt-1 text-[11px] text-white/55">
                    Due {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(milestone.due_date))}
                  </p>
                ) : null}
                </div>
              ))
            )}
          </div>
        </SurfaceCard>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <SurfaceCard delay={0.29}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Submitted intake</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/85">
              {intakeSummary}
            </p>
            <dl className="mt-5 grid gap-3 text-sm text-white/80 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Platform</dt>
                <dd className="mt-1">
                  {formatMaybe(lead.platform_needed, contextualEmpty("platform_needed"))}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Timeline</dt>
                <dd className="mt-1">
                  {formatMaybe(lead.desired_timeline, contextualEmpty("desired_timeline"))}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Budget</dt>
                <dd className="mt-1">
                  {formatMaybe(lead.budget_range, contextualEmpty("budget_range"))}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Session</dt>
                <dd className="mt-1">
                  {formatMaybe(
                    [lead.selected_session_name, lead.selected_session_price_label]
                      .filter(Boolean)
                      .join(" · "),
                    "Session details will be confirmed shortly.",
                  )}
                </dd>
              </div>
            </dl>
          </SurfaceCard>

          <SurfaceCard delay={0.33}>
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">
              Client confidence & operations
            </p>
            <p className="mt-3 text-sm leading-relaxed text-white/80">
              Your project is actively managed through BryantLabs infrastructure.
            </p>
            <ul className="mt-5 space-y-3 text-sm text-white/75">
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200/90" />
                Dedicated project oversight and structured delivery operations.
              </li>
              <li className="flex gap-3">
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200/90" />
                Typical response time: within one business day for portal-linked requests.
              </li>
              <li className="flex gap-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200/90" />
                Secure portal messaging and expanded update streams are coming soon.
              </li>
            </ul>
          </SurfaceCard>
        </div>
      </motion.div>
    </section>
  )
}

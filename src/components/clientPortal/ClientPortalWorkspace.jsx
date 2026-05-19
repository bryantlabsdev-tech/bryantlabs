import {
  Activity,
  AlertCircle,
  CheckCircle2,
  CircleDot,
  CreditCard,
  FileStack,
  Layers,
  ListTodo,
  Radio,
  Shield,
  Sparkles,
  Target,
  Timer,
  Wallet,
} from "lucide-react"
import { Link } from "react-router-dom"
import { siteSeo } from "../../config/seo"
import {
  getMilestoneLifecycleLabel,
  getMilestonePaymentLabel,
  normalizeMilestoneStatus,
} from "../../lib/milestonePayments"
import {
  ApprovalConfirmModal,
  ClientMilestonesPanel,
  PaymentDueSection,
} from "./ClientMilestoneExperience"
import { isMilestoneWaitingOnClient } from "./clientMilestoneHelpers"
import {
  formatRelativeTime,
  formatTimestamp,
  getMilestoneProgressPercent,
} from "./clientPortalWorkspaceModel"
import {
  EmptyState,
  KpiTile,
  Panel,
  PanelHeader,
  ProgressBar,
  StatusPill,
  WorkspaceGridOverlay,
} from "./ClientPortalShell"

const ACTIVITY_ICONS = {
  onboarding: Sparkles,
  delivery: Layers,
  approval: CheckCircle2,
  payment: CreditCard,
  complete: CheckCircle2,
}

function formatCurrency(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return "—"
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount)
}

export function WorkspaceHeader({
  clientName,
  companyName,
  projectRef,
  statusMeta,
  statusLabel,
  lastActivityAt,
  syncedAt,
}) {
  return (
    <header className="relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#080b12]/95 shadow-[0_24px_48px_-32px_rgba(0,0,0,0.98)]">
      <WorkspaceGridOverlay />
      <div className="relative border-b border-white/[0.08] px-4 py-4 sm:px-6 sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-200">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-cyan-200/75">
                Bryant Labs Workspace
              </p>
              <p className="text-[11px] text-white/45">Project ref · {projectRef}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill tone="live">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              Live
            </StatusPill>
            <span className={`rounded-full border px-3 py-1 text-xs font-medium ${statusMeta.className}`}>
              {statusMeta.label}
            </span>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">{clientName}</h1>
            <p className="mt-1 text-sm text-white/60">
              {companyName ? `${companyName} · ` : ""}
              {statusLabel} — operational delivery console
            </p>
          </div>
          <dl className="grid grid-cols-2 gap-3 text-[11px] sm:text-xs">
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <dt className="text-white/40">Last event</dt>
              <dd className="mt-0.5 font-medium text-white/85">
                {lastActivityAt ? formatRelativeTime(lastActivityAt) : "Syncing…"}
              </dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
              <dt className="text-white/40">Portal sync</dt>
              <dd className="mt-0.5 font-medium text-white/85">{formatTimestamp(syncedAt) ?? "—"}</dd>
            </div>
          </dl>
        </div>
      </div>
    </header>
  )
}

export function WorkspaceKpiStrip({ workspace }) {
  const { opsSummary, progress, inReviewCount, pendingPayments } = workspace
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
      <KpiTile
        label="Delivery progress"
        value={`${opsSummary.completionPercent}%`}
        sub={`${progress.completed} of ${progress.total} milestones closed`}
        tone="cyan"
        delay={0.02}
      />
      <KpiTile
        label="Active build"
        value={opsSummary.activeBuild}
        sub="Phases in production"
        delay={0.04}
      />
      <KpiTile
        label="Pending review"
        value={inReviewCount}
        sub="Awaiting your approval"
        tone={inReviewCount > 0 ? "action" : "default"}
        delay={0.06}
      />
      <KpiTile
        label="Payment queue"
        value={pendingPayments.length}
        sub="Due or verifying"
        tone={pendingPayments.length > 0 ? "action" : "default"}
        delay={0.08}
      />
      <KpiTile
        label="Deliverables"
        value={workspace.deliverableCount}
        sub="Packages on record"
        delay={0.1}
      />
      <KpiTile
        label="Verified payments"
        value={workspace.paidMilestones}
        sub="Milestones funded"
        tone="success"
        delay={0.12}
      />
    </div>
  )
}

function ActiveMilestoneHero({ milestone, onRequestApprove }) {
  if (!milestone) {
    return (
      <Panel>
        <PanelHeader eyebrow="Active milestone" title="No active phase" />
        <EmptyState>Delivery phases will appear once your milestone plan is published.</EmptyState>
      </Panel>
    )
  }

  const status = normalizeMilestoneStatus(milestone.status)
  const percent = getMilestoneProgressPercent(status)
  const waiting = isMilestoneWaitingOnClient(status)

  return (
    <Panel className="border-cyan-400/20">
      <PanelHeader
        eyebrow="Active milestone"
        title={milestone.title || "Current delivery phase"}
        action={
          <StatusPill tone={waiting ? "action" : "pending"}>
            {getMilestoneLifecycleLabel(status)}
          </StatusPill>
        }
      />
      <ProgressBar percent={percent} className="mb-4" />
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Completion</p>
          <p className="mt-1 text-lg font-semibold text-white">{percent}%</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Payment</p>
          <p className="mt-1 text-sm font-medium text-cyan-100/90">
            {milestone.payment_stage_label ?? getMilestonePaymentLabel(status)}
          </p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Owner</p>
          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-white/90">
            <Shield className="h-3.5 w-3.5 text-indigo-300" />
            Bryant Labs Delivery
          </p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-white/50">
        {milestone.started_at ? (
          <span>Started {formatRelativeTime(milestone.started_at)}</span>
        ) : null}
        {milestone.due_date ? (
          <span>· Due {formatTimestamp(milestone.due_date)?.split(",")[0]}</span>
        ) : null}
        {milestone.deliverable_note ? <span>· 1 deliverable package</span> : null}
      </div>
      {waiting && status === "awaiting_client_review" ? (
        <button
          type="button"
          onClick={() => onRequestApprove(milestone)}
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-medium text-ink transition hover:bg-white/90"
        >
          Review & approve
        </button>
      ) : null}
    </Panel>
  )
}

function SprintFocusPanel({ milestone }) {
  return (
    <Panel delay={0.06}>
      <PanelHeader eyebrow="Sprint focus" title="Current production lane" />
      {!milestone ? (
        <EmptyState>No sprint is active. Next phase unlocks after prior milestones complete.</EmptyState>
      ) : (
        <>
          <p className="text-base font-semibold text-white">{milestone.title || "Delivery sprint"}</p>
          <p className="mt-2 text-xs leading-relaxed text-white/60">
            {normalizeMilestoneStatus(milestone.status) === "in_progress"
              ? "Engineering and design are actively shipping against this milestone scope."
              : getMilestoneLifecycleLabel(milestone.status)}
          </p>
          <div className="mt-3 flex items-center gap-2 text-[11px] text-cyan-100/80">
            <Target className="h-3.5 w-3.5" />
            Assigned · Bryant Labs build team
          </div>
        </>
      )}
    </Panel>
  )
}

function ActivityFeedPanel({ feed }) {
  return (
    <Panel delay={0.08}>
      <PanelHeader eyebrow="Operations" title="Recent activity" />
      {feed.length === 0 ? (
        <EmptyState>Activity will populate as delivery events are logged.</EmptyState>
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {feed.map((item) => {
            const Icon = ACTIVITY_ICONS[item.type] ?? Activity
            return (
              <li
                key={item.id}
                className="flex gap-3 rounded-xl border border-white/[0.08] bg-black/25 px-3 py-2.5"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-cyan-200/90">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-white">{item.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-white/55">{item.detail}</p>
                  <p className="mt-1 text-[10px] text-white/40">{item.relative}</p>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function PendingApprovalsPanel({ items, onRequestApprove }) {
  return (
    <Panel delay={0.1}>
      <PanelHeader eyebrow="Approvals" title="Pending your sign-off" />
      {items.length === 0 ? (
        <EmptyState>No milestones awaiting approval.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map((m) => (
            <li
              key={m.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2.5"
            >
              <div>
                <p className="text-xs font-medium text-white">{m.title || "Milestone"}</p>
                <p className="text-[10px] text-amber-100/70">Awaiting review</p>
              </div>
              <button
                type="button"
                onClick={() => onRequestApprove(m)}
                className="shrink-0 rounded-full border border-white/20 px-3 py-1 text-[10px] font-medium text-white transition hover:bg-white/10"
              >
                Approve
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function DeliveryQueuePanel({ items }) {
  return (
    <Panel delay={0.12}>
      <PanelHeader eyebrow="Delivery queue" title="In-flight phases" />
      {items.length === 0 ? (
        <EmptyState>Queue is clear — no active delivery lanes.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {items.map((m) => {
            const status = normalizeMilestoneStatus(m.status)
            return (
              <li
                key={m.id}
                className="rounded-xl border border-white/10 bg-black/25 px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-white">{m.title || "Milestone"}</p>
                  <span className="text-[10px] text-white/45">{getMilestoneProgressPercent(status)}%</span>
                </div>
                <ProgressBar percent={getMilestoneProgressPercent(status)} className="mt-2" />
                <p className="mt-1.5 text-[10px] text-white/50">{getMilestoneLifecycleLabel(status)}</p>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function PaymentVerificationPanel({ milestone, depositStatusLabel, milestonePaymentStatus }) {
  return (
    <Panel delay={0.14}>
      <PanelHeader eyebrow="Billing ops" title="Payment verification" />
      <div className="space-y-3">
        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Deposit</p>
          <p className="mt-1 text-sm font-medium text-white">{depositStatusLabel}</p>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <p className="text-[10px] uppercase tracking-[0.14em] text-white/45">Milestone billing</p>
          <p className="mt-1 text-sm font-medium text-white">{milestonePaymentStatus}</p>
        </div>
        {milestone ? (
          <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.08] p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-indigo-100">
              <Timer className="h-3.5 w-3.5" />
              Verifying · {milestone.title}
            </p>
            <p className="mt-1 text-[11px] text-white/55">Payment submitted — Bryant Labs finance is confirming.</p>
          </div>
        ) : (
          <p className="text-[11px] text-white/50">No payments pending verification.</p>
        )}
      </div>
    </Panel>
  )
}

function DeliverablesPanel({ files }) {
  return (
    <Panel delay={0.16}>
      <PanelHeader eyebrow="Files" title="Delivery packages" />
      {files.length === 0 ? (
        <EmptyState>Deliverable packages appear when milestones are submitted for review.</EmptyState>
      ) : (
        <ul className="space-y-2">
          {files.map((file) => (
            <li key={file.id} className="rounded-xl border border-white/10 bg-black/25 p-3">
              <div className="flex items-start gap-2">
                <FileStack className="mt-0.5 h-4 w-4 shrink-0 text-cyan-200/80" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white">{file.title}</p>
                  <p className="mt-0.5 text-[10px] text-white/45">{file.statusLabel}</p>
                  {file.updatedAt ? (
                    <p className="mt-1 text-[10px] text-white/40">Updated {formatRelativeTime(file.updatedAt)}</p>
                  ) : null}
                  <p className="mt-2 line-clamp-2 text-[11px] text-white/55">{file.excerpt}…</p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function UpdatesPanel({ milestoneNotes, hasNotes }) {
  return (
    <Panel delay={0.18}>
      <PanelHeader eyebrow="Comms" title="Project updates" />
      {hasNotes ? (
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-white/75">{milestoneNotes}</p>
      ) : (
        <EmptyState>Operational updates from Bryant Labs will appear here.</EmptyState>
      )}
    </Panel>
  )
}

function SystemStatesPanel({ states }) {
  return (
    <Panel delay={0.2}>
      <PanelHeader eyebrow="System states" title="Live delivery signals" />
      {states.length === 0 ? (
        <EmptyState>States populate once delivery begins.</EmptyState>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {states.map((s) => (
            <li
              key={s.id}
              className={`rounded-lg border px-2.5 py-1.5 text-[10px] ${
                s.tone === "action"
                  ? "border-amber-400/25 bg-amber-500/10 text-amber-100"
                  : s.tone === "success"
                    ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
                    : "border-white/10 bg-white/5 text-white/70"
              }`}
            >
              <span className="font-medium">{s.label}</span>
              <span className="text-white/45"> · {s.milestoneTitle}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

function JourneyPanel({ steps, timelineStep }) {
  return (
    <Panel delay={0.22} className="lg:col-span-2">
      <PanelHeader eyebrow="Engagement" title="Project journey" />
      <ol className="grid gap-2 sm:grid-cols-5">
        {steps.map((step, index) => {
          const isComplete = index < timelineStep
          const isCurrent = index === timelineStep
          return (
            <li
              key={step}
              className={`rounded-xl border px-2 py-2.5 text-center text-[10px] sm:text-[11px] ${
                isCurrent
                  ? "border-cyan-400/35 bg-cyan-500/12 text-cyan-100"
                  : isComplete
                    ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-100"
                    : "border-white/10 bg-black/20 text-white/50"
              }`}
            >
              <span className="mb-1 flex items-center justify-center gap-1">
                {isComplete ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : isCurrent ? (
                  <CircleDot className="h-3 w-3" />
                ) : (
                  <span className="h-1.5 w-1.5 rounded-full bg-white/30" />
                )}
              </span>
              {step}
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

function FinancialPanel({
  totalProjectAmount,
  depositAmount,
  depositPercent,
  depositStatusLabel,
  amountPaid,
  remainingBalance,
  depositPaidAt,
}) {
  return (
    <Panel delay={0.24}>
      <PanelHeader eyebrow="Finance" title="Engagement ledger" />
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/50">Contract value</span>
          <span className="text-sm font-semibold text-white">{totalProjectAmount}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/50">Paid to date</span>
          <span className="text-sm font-medium text-emerald-100/90">{amountPaid}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-white/50">Remaining</span>
          <span className="text-sm font-medium text-white">{remainingBalance}</span>
        </div>
        <div className="rounded-xl border border-white/10 bg-black/25 p-3">
          <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-white/45">
            <Wallet className="h-3.5 w-3.5" />
            Start deposit · {depositPercent}%
          </p>
          <p className="mt-1 text-sm font-semibold text-white">{depositAmount}</p>
          <p className="mt-1 text-[11px] text-white/55">{depositStatusLabel}</p>
          {depositPaidAt ? (
            <p className="mt-1 text-[10px] text-white/40">Paid {formatTimestamp(depositPaidAt)}</p>
          ) : null}
        </div>
      </div>
    </Panel>
  )
}

function OnboardingPanel({ bookingNeeded, calendlyUrl, nextStep }) {
  return (
    <Panel delay={0.26}>
      <PanelHeader eyebrow="Onboarding" title="Next operational action" />
      <p className="whitespace-pre-wrap text-xs leading-relaxed text-white/75">{nextStep}</p>
      {bookingNeeded && calendlyUrl ? (
        <a
          href={calendlyUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-4 inline-flex min-h-10 items-center justify-center rounded-full bg-white px-5 py-2 text-sm font-medium text-ink transition hover:bg-white/90"
        >
          Schedule intro call
        </a>
      ) : null}
      <a
        href={`mailto:${siteSeo.contactEmail}`}
        className="mt-3 inline-block text-xs text-cyan-200/90 underline decoration-white/20 underline-offset-4"
      >
        {siteSeo.contactEmail}
      </a>
    </Panel>
  )
}

function IntakePanel({ intakeSummary, lead, contextualEmpty, formatMaybe }) {
  return (
    <Panel delay={0.28}>
      <PanelHeader eyebrow="Scope" title="Intake record" />
      <p className="line-clamp-4 text-xs leading-relaxed text-white/70">{intakeSummary}</p>
      <dl className="mt-4 grid grid-cols-2 gap-2 text-[11px]">
        <div>
          <dt className="text-white/40">Platform</dt>
          <dd className="text-white/80">{formatMaybe(lead.platform_needed, contextualEmpty("platform_needed"))}</dd>
        </div>
        <div>
          <dt className="text-white/40">Timeline</dt>
          <dd className="text-white/80">{formatMaybe(lead.desired_timeline, contextualEmpty("desired_timeline"))}</dd>
        </div>
        <div>
          <dt className="text-white/40">Budget</dt>
          <dd className="text-white/80">{formatMaybe(lead.budget_range, contextualEmpty("budget_range"))}</dd>
        </div>
        <div>
          <dt className="text-white/40">Session</dt>
          <dd className="text-white/80">
            {formatMaybe(
              [lead.selected_session_name, lead.selected_session_price_label].filter(Boolean).join(" · "),
              "TBD",
            )}
          </dd>
        </div>
      </dl>
    </Panel>
  )
}

export function ClientPortalWorkspace({
  lead,
  workspace,
  statusMeta,
  statusLabel,
  clientName,
  companyName,
  enrichedMilestones,
  milestoneNotes,
  milestoneNotesFallback,
  portalSteps,
  timelineStep,
  bookingNeeded,
  calendlyUrl,
  nextStep,
  intakeSummary,
  contextualEmpty,
  formatMaybe,
  totalProjectAmount,
  depositAmount,
  depositPercent,
  depositStatusLabel,
  amountPaid,
  remainingBalance,
  nextMilestonePayment,
  approveTarget,
  onRequestApprove,
  onCloseApproval,
  onConfirmApproval,
  syncedAt,
}) {
  const hasNotes = milestoneNotes !== milestoneNotesFallback

  return (
    <>
      <WorkspaceHeader
        clientName={clientName}
        companyName={companyName}
        projectRef={workspace.projectRef}
        statusMeta={statusMeta}
        statusLabel={statusLabel}
        lastActivityAt={workspace.lastActivityAt}
        syncedAt={syncedAt}
      />

      <div className="mt-4">
        <WorkspaceKpiStrip workspace={workspace} formatCurrency={formatCurrency} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          {workspace.opsSummary.awaitingClient > 0 ? (
            <Panel className="border-amber-400/25 bg-amber-500/[0.05]">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 shrink-0 text-amber-300" />
                <div>
                  <p className="text-sm font-semibold text-white">Client action required</p>
                  <p className="mt-1 text-xs text-white/65">
                    {workspace.opsSummary.awaitingClient} item(s) need your review or payment confirmation.
                  </p>
                </div>
              </div>
            </Panel>
          ) : null}

          <ActiveMilestoneHero milestone={workspace.activeMilestone} onRequestApprove={onRequestApprove} />

          <PaymentDueSection
            milestone={nextMilestonePayment}
            clientName={clientName}
            companyName={companyName}
            SurfaceCard={({ children, className = "", delay = 0 }) => (
              <Panel delay={delay} className={className}>
                {children}
              </Panel>
            )}
          />

          <ClientMilestonesPanel
            milestones={enrichedMilestones}
            milestoneNotes={milestoneNotes}
            milestoneNotesFallback={milestoneNotesFallback}
            clientName={clientName}
            companyName={companyName}
            onRequestApprove={onRequestApprove}
            SurfaceCard={({ children, className = "", delay = 0 }) => (
              <Panel delay={delay} className={className}>
                {children}
              </Panel>
            )}
          />

          <div className="grid gap-4 md:grid-cols-2">
            <IntakePanel
              intakeSummary={intakeSummary}
              lead={lead}
              contextualEmpty={contextualEmpty}
              formatMaybe={formatMaybe}
            />
            <JourneyPanel steps={portalSteps} timelineStep={timelineStep} />
          </div>
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <SprintFocusPanel milestone={workspace.sprintFocus} />
          <PendingApprovalsPanel items={workspace.pendingApprovals} onRequestApprove={onRequestApprove} />
          <PaymentVerificationPanel
            milestone={workspace.paymentVerification}
            depositStatusLabel={depositStatusLabel}
            milestonePaymentStatus={workspace.milestonePaymentStatus}
          />
          <DeliveryQueuePanel items={workspace.deliveryQueue} />
          <ActivityFeedPanel feed={workspace.activityFeed} />
          <DeliverablesPanel files={workspace.deliverableFiles} />
          <UpdatesPanel milestoneNotes={milestoneNotes} hasNotes={hasNotes} />
          <SystemStatesPanel states={workspace.systemStates} />
          <FinancialPanel
            totalProjectAmount={formatCurrency(totalProjectAmount)}
            depositAmount={formatCurrency(depositAmount)}
            depositPercent={depositPercent}
            depositStatusLabel={depositStatusLabel}
            amountPaid={formatCurrency(amountPaid)}
            remainingBalance={formatCurrency(remainingBalance)}
            depositPaidAt={lead?.deposit_paid_at}
          />
          <OnboardingPanel bookingNeeded={bookingNeeded} calendlyUrl={calendlyUrl} nextStep={nextStep} />
        </aside>
      </div>

      <footer className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-[11px] text-white/40">
        <p className="flex items-center gap-1.5">
          <ListTodo className="h-3.5 w-3.5" />
          Bryant Labs delivery infrastructure · encrypted workspace
        </p>
        <Link to="/" className="text-white/55 transition hover:text-white">
          bryantlabs.dev
        </Link>
      </footer>

      <ApprovalConfirmModal
        milestone={approveTarget}
        onClose={onCloseApproval}
        onConfirm={onConfirmApproval}
      />
    </>
  )
}

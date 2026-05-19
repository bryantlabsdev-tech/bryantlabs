import { motion } from "framer-motion"
import {
  Activity,
  CheckCircle2,
  Clock,
  CreditCard,
  FileUp,
  Layers,
  MessageSquare,
  Radio,
  Shield,
  Target,
  Unlock,
  Upload,
  User,
} from "lucide-react"
import {
  KpiTile,
  Panel,
  PanelHeader,
  ProgressBar,
  StatusPill,
  WorkspaceGridOverlay,
} from "../clientPortal/ClientPortalShell"

const MILESTONE_STAGES = [
  { id: "build", label: "Build", state: "done" },
  { id: "review", label: "Review", state: "current" },
  { id: "approval", label: "Approval", state: "current" },
  { id: "payment", label: "Payment", state: "next" },
  { id: "verification", label: "Verification", state: "upcoming" },
  { id: "delivery", label: "Delivery", state: "upcoming" },
]

const DEMO_ACTIVITY = [
  { id: "1", title: "QA package submitted", detail: "Dashboard v2 · build folder", relative: "18m ago", Icon: FileUp, fresh: true },
  { id: "2", title: "Client approval requested", detail: "Landing page polish", relative: "2h ago", Icon: MessageSquare },
  { id: "3", title: "Payment verified", detail: "Milestone 2 · finance confirmed", relative: "1d ago", Icon: CreditCard },
  { id: "4", title: "Milestone unlocked", detail: "Auth integration · sprint 3", relative: "1d ago", Icon: Unlock },
  { id: "5", title: "Build notes added", detail: "Revision window · dashboard nav", relative: "2d ago", Icon: Layers },
  { id: "6", title: "Delivery package uploaded", detail: "Automation setup · v0.4", relative: "3d ago", Icon: Upload },
  { id: "7", title: "Sprint started", detail: "Payment workflow integration", relative: "4d ago", Icon: Activity },
  { id: "8", title: "Revision window opened", detail: "Dashboard v2 · 48h review", relative: "5d ago", Icon: Clock },
]

const DEMO_DELIVERABLES = [
  { title: "Dashboard build", status: "In review", tone: "action", percent: 88 },
  { title: "Landing page polish", status: "Uploaded", tone: "pending", percent: 100 },
  { title: "Automation setup", status: "Queued", tone: "default", percent: 34 },
  { title: "Payment workflow", status: "Verified", tone: "success", percent: 100 },
  { title: "QA package", status: "Approved", tone: "success", percent: 100 },
]

const APPROVAL_THREAD = [
  {
    id: "c1",
    author: "Jordan M.",
    role: "Client",
    time: "Today · 9:14 AM",
    body: "Nav feels right. Can we tighten the KPI cards on mobile before sign-off?",
  },
  {
    id: "b1",
    author: "Bryant Labs",
    role: "Delivery",
    time: "Today · 10:02 AM",
    body: "Noted — mobile pass ships in tonight's package. Approval still open until EOD Friday.",
  },
]

const DELIVERY_NOTE = {
  author: "Alex R.",
  role: "Delivery lead",
  time: "Yesterday · 4:30 PM",
  body: "QA bundle includes staging link + Loom walkthrough. Review window is 48 hours.",
}

function stageClass(state) {
  if (state === "done") return "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
  if (state === "current") return "border-cyan-400/40 bg-cyan-500/15 text-cyan-100 ring-1 ring-cyan-400/25"
  if (state === "next") return "border-amber-400/35 bg-amber-500/10 text-amber-100"
  return "border-white/10 bg-white/[0.03] text-white/40"
}

function deliverableTone(tone) {
  if (tone === "action") return "action"
  if (tone === "success") return "success"
  if (tone === "pending") return "pending"
  return "default"
}

function PulseItem({ label, value, sub }) {
  return (
    <div className="min-w-0 rounded-xl border border-white/[0.08] bg-black/25 px-2.5 py-2 sm:px-3">
      <p className="text-[10px] text-white/45">{label}</p>
      <p className="mt-0.5 truncate text-xs font-medium text-white sm:text-sm">{value}</p>
      {sub ? <p className="mt-0.5 text-[10px] text-white/40">{sub}</p> : null}
    </div>
  )
}

export default function ClientPortalAccessPreview() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#080b12] shadow-[0_32px_64px_-40px_rgba(0,0,0,0.95)]"
      aria-hidden
    >
      <WorkspaceGridOverlay />
      <div className="relative p-4 sm:p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-200">
              <Radio className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">
                Bryant Labs Workspace
              </p>
              <p className="text-[11px] text-white/50">Northline Ops · BL-48291</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] text-white/40">Updated 18m ago</span>
            <StatusPill tone="live">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              Live
            </StatusPill>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <KpiTile label="Progress" value="64%" sub="3 of 5 milestones" tone="cyan" delay={0.02} />
          <KpiTile label="Open actions" value="3" sub="2 reviews · 1 payment" tone="action" delay={0.04} />
          <KpiTile label="Payment queue" value="1" sub="Verifying" delay={0.06} />
          <KpiTile label="Deliverables" value="5" sub="2 awaiting you" tone="success" delay={0.08} />
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <PulseItem label="Active phase" value="Review" sub="Dashboard v2" />
          <PulseItem label="Response SLA" value={"< 4h"} sub="Business hours" />
          <PulseItem label="Next handoff" value="Fri 2 PM" sub="QA package v3" />
          <PulseItem label="Owner" value="Alex R." sub="Delivery lead" />
          <PulseItem label="Client lane" value="Approval" sub="1 pending" />
          <PulseItem label="Build lane" value="In progress" sub="Auth integration" />
        </div>

        <Panel delay={0.06} className="mt-4 border-white/10" noHover>
          <PanelHeader eyebrow="Milestone path" title="Dashboard v2 — stage flow" />
          <div className="-mx-1 flex gap-1.5 overflow-x-auto pb-1 sm:gap-2">
            {MILESTONE_STAGES.map((stage, index) => (
              <div
                key={stage.id}
                className={`flex min-w-[4.5rem] shrink-0 flex-col items-center rounded-xl border px-2 py-2.5 text-center sm:min-w-[5.25rem] sm:px-3 ${stageClass(stage.state)}`}
              >
                <span className="text-[9px] font-medium uppercase tracking-wider opacity-70">
                  {index + 1}
                </span>
                <span className="mt-1 text-[10px] font-semibold sm:text-[11px]">{stage.label}</span>
              </div>
            ))}
          </div>
        </Panel>

        <div className="mt-4 grid gap-3 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <Panel delay={0.1} className="border-cyan-400/20" noHover>
              <PanelHeader
                eyebrow="Active milestone"
                title="Dashboard v2 — client review"
                action={<StatusPill tone="action">Awaiting review</StatusPill>}
              />
              <ProgressBar percent={52} className="mb-3" />
              <div className="grid gap-2 sm:grid-cols-3">
                <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                  <p className="text-[10px] text-white/50">Completion</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">52%</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                  <p className="text-[10px] text-white/50">Payment</p>
                  <p className="mt-0.5 text-xs font-medium text-cyan-100/90">Ready after approval</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                  <p className="text-[10px] text-white/50">Owner</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-white/85">
                    <Shield className="h-3 w-3 text-indigo-300" />
                    Alex · Delivery
                  </p>
                </div>
              </div>
            </Panel>

            <Panel delay={0.12} noHover>
              <PanelHeader eyebrow="Delivery queue" title="Files & packages" />
              <ul className="space-y-2">
                {DEMO_DELIVERABLES.map((item) => (
                  <li
                    key={item.title}
                    className="rounded-xl border border-white/10 bg-black/25 px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-medium text-white">{item.title}</p>
                      <StatusPill tone={deliverableTone(item.tone)}>{item.status}</StatusPill>
                    </div>
                    {item.percent < 100 ? (
                      <ProgressBar percent={item.percent} className="mt-2" />
                    ) : (
                      <p className="mt-1.5 flex items-center gap-1 text-[10px] text-emerald-200/70">
                        <CheckCircle2 className="h-3 w-3" />
                        Package on record
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel delay={0.14} noHover>
              <PanelHeader eyebrow="Review thread" title="Approval & delivery notes" />
              <ul className="space-y-2.5">
                {APPROVAL_THREAD.map((note) => (
                  <li
                    key={note.id}
                    className="rounded-xl border border-white/[0.08] bg-black/25 px-3 py-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-white">
                        <User className="h-3 w-3 text-white/40" />
                        {note.author}
                        <span className="font-normal text-white/45">· {note.role}</span>
                      </p>
                      <span className="text-[10px] text-white/40">{note.time}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-white/70">{note.body}</p>
                  </li>
                ))}
                <li className="rounded-xl border border-indigo-400/15 bg-indigo-500/[0.06] px-3 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-indigo-100">
                      <MessageSquare className="h-3 w-3" />
                      {DELIVERY_NOTE.author} · {DELIVERY_NOTE.role}
                    </p>
                    <span className="text-[10px] text-white/40">{DELIVERY_NOTE.time}</span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-white/65">{DELIVERY_NOTE.body}</p>
                </li>
              </ul>
            </Panel>
          </div>

          <div className="space-y-3 lg:col-span-5">
            <Panel delay={0.11} noHover>
              <PanelHeader
                eyebrow="Approvals"
                title="Pending sign-off"
                action={<span className="text-[10px] text-amber-200/80">1 open</span>}
              />
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2.5">
                <p className="text-xs font-medium text-white">Dashboard v2</p>
                <p className="mt-1 text-[10px] text-amber-100/75">Client comment · 9:14 AM today</p>
                <p className="mt-2 text-[11px] leading-relaxed text-white/60">
                  Waiting on mobile KPI pass before final approval.
                </p>
              </div>
            </Panel>

            <Panel delay={0.13} noHover>
              <PanelHeader eyebrow="Billing" title="Payment verification" />
              <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.08] p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-indigo-100">
                  <CreditCard className="h-3.5 w-3.5" />
                  Milestone 2 · verifying
                </p>
                <p className="mt-1 text-[11px] text-white/55">Submitted yesterday · finance confirming</p>
                <p className="mt-2 text-[10px] text-white/40">Unblocks after Milestone 1 approval closes</p>
              </div>
            </Panel>

            <Panel delay={0.15} noHover>
              <PanelHeader
                eyebrow="Workspace activity"
                title="Recent operations"
                action={<span className="text-[10px] text-cyan-200/70">8 events</span>}
              />
              <ul className="max-h-52 space-y-1.5 overflow-y-auto sm:max-h-56">
                {DEMO_ACTIVITY.map((item) => (
                  <li
                    key={item.id}
                    className={`flex gap-2 rounded-xl border px-2.5 py-2 ${
                      item.fresh
                        ? "border-cyan-400/20 bg-cyan-500/[0.06]"
                        : "border-white/[0.08] bg-black/25"
                    }`}
                  >
                    <div
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                        item.fresh
                          ? "border-cyan-400/25 bg-cyan-500/10 text-cyan-200"
                          : "border-white/10 bg-white/5 text-cyan-200/90"
                      }`}
                    >
                      <item.Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[11px] font-medium text-white">{item.title}</p>
                        <span className="shrink-0 text-[10px] text-white/40">{item.relative}</span>
                      </div>
                      <p className="truncate text-[10px] text-white/45">{item.detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel delay={0.17} noHover>
              <PanelHeader eyebrow="Production lane" title="Sprint focus" />
              <p className="text-sm font-semibold text-white">Auth integration</p>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-cyan-100/80">
                <Target className="h-3.5 w-3.5" />
                Bryant Labs build team · ships next week
              </p>
            </Panel>
          </div>
        </div>

        <p className="mt-4 text-center text-[10px] leading-relaxed text-white/40 sm:text-[11px]">
          Representative workspace · same layout and components as your live project portal
        </p>
      </div>
    </motion.div>
  )
}

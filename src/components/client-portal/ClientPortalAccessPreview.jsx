import { motion } from "framer-motion"
import { Activity, CreditCard, Layers, Radio, Shield, Target } from "lucide-react"
import {
  KpiTile,
  Panel,
  PanelHeader,
  ProgressBar,
  StatusPill,
  WorkspaceGridOverlay,
} from "../clientPortal/ClientPortalShell"

const DEMO_ACTIVITY = [
  { id: "1", title: "QA package submitted · Dashboard v2", relative: "2h ago", Icon: Layers },
  { id: "2", title: "Payment verified · Milestone 2", relative: "1d ago", Icon: CreditCard },
  { id: "3", title: "Sprint started · Auth integration", relative: "3d ago", Icon: Activity },
]

const DEMO_QUEUE = [
  { title: "Dashboard v2", percent: 52, status: "Awaiting review" },
  { title: "Auth integration", percent: 28, status: "In progress" },
  { title: "Launch prep", percent: 8, status: "Queued" },
]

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
      <div className="relative p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-500/10 text-cyan-200">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">
                Bryant Labs Workspace
              </p>
              <p className="text-[11px] text-white/45">Project ref · BL-48291</p>
            </div>
          </div>
          <StatusPill tone="live">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
            Live
          </StatusPill>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <KpiTile label="Progress" value="64%" sub="3 of 5 milestones" tone="cyan" delay={0.02} />
          <KpiTile label="Pending review" value="1" sub="Awaiting approval" tone="action" delay={0.04} />
          <KpiTile label="Payment queue" value="1" sub="Verifying" delay={0.06} />
          <KpiTile label="Deliverables" value="4" sub="On record" tone="success" delay={0.08} />
        </div>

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
                  <p className="text-[10px] text-white/45">Completion</p>
                  <p className="mt-0.5 text-sm font-semibold text-white">52%</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                  <p className="text-[10px] text-white/45">Payment</p>
                  <p className="mt-0.5 text-xs font-medium text-cyan-100/90">Ready</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-black/25 p-2.5">
                  <p className="text-[10px] text-white/45">Owner</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-white/85">
                    <Shield className="h-3 w-3 text-indigo-300" />
                    Delivery
                  </p>
                </div>
              </div>
            </Panel>

            <Panel delay={0.14} noHover>
              <PanelHeader eyebrow="Delivery ledger" title="In-flight phases" />
              <ul className="space-y-2">
                {DEMO_QUEUE.map((item) => (
                  <li
                    key={item.title}
                    className="rounded-xl border border-white/10 bg-black/25 px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-white">{item.title}</p>
                      <span className="text-[10px] text-white/45">{item.percent}%</span>
                    </div>
                    <ProgressBar percent={item.percent} className="mt-2" />
                    <p className="mt-1.5 text-[10px] text-white/50">{item.status}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>

          <div className="space-y-3 lg:col-span-5">
            <Panel delay={0.12} noHover>
              <PanelHeader eyebrow="Approvals" title="Pending sign-off" />
              <div className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2.5">
                <p className="text-xs font-medium text-white">Dashboard v2</p>
                <p className="text-[10px] text-amber-100/70">Review deliverables · Approve</p>
              </div>
            </Panel>

            <Panel delay={0.16} noHover>
              <PanelHeader eyebrow="Billing ops" title="Payment verification" />
              <div className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.08] p-3">
                <p className="flex items-center gap-1.5 text-xs font-medium text-indigo-100">
                  <CreditCard className="h-3.5 w-3.5" />
                  Verifying · Milestone 2
                </p>
                <p className="mt-1 text-[11px] text-white/55">Submitted — finance confirming</p>
              </div>
            </Panel>

            <Panel delay={0.18} noHover>
              <PanelHeader eyebrow="Operations" title="Recent activity" />
              <ul className="max-h-40 space-y-2 overflow-hidden">
                {DEMO_ACTIVITY.map((item) => (
                  <li
                    key={item.id}
                    className="flex gap-2 rounded-xl border border-white/[0.08] bg-black/25 px-2.5 py-2"
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-cyan-200/90">
                      <item.Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-medium text-white">{item.title}</p>
                      <p className="text-[10px] text-white/40">{item.relative}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel delay={0.2} noHover>
              <PanelHeader eyebrow="Sprint focus" title="Current production lane" />
              <p className="text-sm font-semibold text-white">Auth integration</p>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-cyan-100/80">
                <Target className="h-3.5 w-3.5" />
                Bryant Labs build team
              </p>
            </Panel>
          </div>
        </div>

        <p className="mt-3 text-center text-[10px] text-white/35">
          Representative workspace view · styling matches the live client portal
        </p>
      </div>
    </motion.div>
  )
}

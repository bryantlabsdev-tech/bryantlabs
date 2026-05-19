import { motion } from "framer-motion"

export function WorkspaceGridOverlay() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="pointer-events-none absolute inset-0 opacity-[0.35]"
      aria-hidden
    >
      <div className="absolute inset-0 bg-[linear-gradient(rgba(99,102,241,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.06)_1px,transparent_1px)] bg-size-[24px_24px]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.08),transparent_55%)]" />
    </motion.div>
  )
}

export function Panel({ children, className = "", delay = 0, noHover = false }) {
  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: "easeOut", delay }}
      whileHover={noHover ? undefined : { y: -2 }}
      className={`relative overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0a0d14]/90 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06),0_16px_40px_-28px_rgba(0,0,0,0.95)] ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/25 to-transparent" />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className="relative p-4 sm:p-5"
      >
        {children}
      </motion.div>
    </motion.article>
  )
}

export function PanelHeader({ eyebrow, title, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-white/[0.08] pb-3">
      <div>
        {eyebrow ? (
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">{eyebrow}</p>
        ) : null}
        {title ? <h2 className="mt-0.5 text-sm font-semibold text-white sm:text-base">{title}</h2> : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  )
}

export function KpiTile({ label, value, sub, tone = "default", delay = 0 }) {
  const toneClass =
    tone === "action"
      ? "border-amber-400/25 bg-amber-500/[0.08]"
      : tone === "success"
        ? "border-emerald-400/25 bg-emerald-500/[0.08]"
        : tone === "cyan"
          ? "border-cyan-400/25 bg-cyan-500/[0.08]"
          : "border-white/10 bg-white/[0.03]"

  return (
    <Panel delay={delay} noHover className={toneClass}>
      <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/45">{label}</p>
      <p className="mt-1.5 text-xl font-semibold tracking-tight text-white sm:text-2xl">{value}</p>
      {sub ? <p className="mt-1 text-[11px] leading-snug text-white/55">{sub}</p> : null}
    </Panel>
  )
}

export function StatusPill({ children, tone = "default" }) {
  const cls =
    tone === "live"
      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-100"
      : tone === "action"
        ? "border-amber-400/35 bg-amber-500/15 text-amber-100"
        : tone === "pending"
          ? "border-indigo-400/30 bg-indigo-500/12 text-indigo-100"
          : "border-white/15 bg-white/5 text-white/75"

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] ${cls}`}>
      {children}
    </span>
  )
}

export function ProgressBar({ percent, className = "" }) {
  const safe = Math.min(100, Math.max(0, Number(percent) || 0))
  return (
    <div className={`h-1.5 overflow-hidden rounded-full bg-white/10 ${className}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-indigo-500 transition-all duration-500"
        style={{ width: `${safe}%` }}
      />
    </div>
  )
}

export function EmptyState({ children }) {
  return <p className="rounded-xl border border-dashed border-white/10 bg-black/20 px-3 py-4 text-xs text-white/50">{children}</p>
}

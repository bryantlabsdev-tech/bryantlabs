import { motion } from "framer-motion"
import { ArrowRight, Sparkles } from "lucide-react"
import { discoveryRequestCta, secondaryCta } from "../../data/sessions"
import { trackCtaClick } from "../../lib/analytics"
import Button from "../ui/Button"
import ScrollReveal from "../ui/ScrollReveal"

const capabilityTags = [
  "Operator systems",
  "Product engineering",
  "Launch acceleration",
]

const systemSignals = [
  { label: "Scope control", value: "Calibrated", tone: "text-cyan-200" },
  { label: "Delivery pace", value: "Sustained", tone: "text-indigo-200" },
  { label: "Quality lane", value: "Stable", tone: "text-emerald-200" },
]

export default function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 pb-16 sm:pt-36 sm:pb-20 lg:pb-24">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_18%,rgba(99,102,241,0.18),transparent_42%),radial-gradient(circle_at_84%_20%,rgba(34,211,238,0.12),transparent_34%)]"
      />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 sm:gap-14 lg:grid-cols-[1.03fr_0.97fr] lg:gap-12">
          <div className="min-w-0">
            <ScrollReveal>
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-white/75 sm:text-sm sm:tracking-[0.18em]">
                <Sparkles className="h-4 w-4 text-cyan-300" />
                Bryant Labs Systems Lab
              </div>
            </ScrollReveal>

            <ScrollReveal delay={0.05}>
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-indigo-300/75 sm:mb-4">
                Product engineering studio
              </p>
              <h1 className="max-w-3xl text-[2rem] font-semibold leading-[1.07] tracking-tight text-white sm:text-5xl lg:text-[3.8rem] lg:leading-[1.02]">
                Build resilient products.
                <br />
                <span className="text-gradient">Ship with operational clarity.</span>
              </h1>
            </ScrollReveal>

            <ScrollReveal delay={0.1}>
              <p className="mt-6 max-w-[38rem] text-base leading-relaxed text-muted sm:text-lg sm:leading-relaxed">
                Bryant Labs engineers mobile-first products, internal systems, and
                growth-critical tooling with operator discipline from scoping
                through production.
              </p>
              <p className="mt-4 max-w-[36rem] text-sm leading-relaxed text-muted sm:text-base">
                <span className="font-medium text-white/80">Best fit:</span>{" "}
                startups and operators who need velocity without chaos - clear
                milestones, execution depth, and dependable launch flow.
              </p>
              <p className="mt-3 text-sm text-cyan-200/85">
                Free brief below — we reply by email in 1–2 business days.
              </p>
            </ScrollReveal>

            <ScrollReveal delay={0.15} className="mt-8 flex flex-col gap-3.5 sm:mt-9 sm:flex-row sm:gap-4">
              <Button href="/#contact" className="w-full sm:w-auto" analyticsCta={discoveryRequestCta}>
                {discoveryRequestCta}
              </Button>
              <Button
                href="/#work"
                variant="secondary"
                className="hidden w-auto sm:inline-flex"
                analyticsCta={secondaryCta}
              >
                {secondaryCta}
                <ArrowRight className="h-4 w-4" />
              </Button>
              <a
                href="/#work"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 text-sm font-medium text-cyan-300/90 underline decoration-cyan-400/35 underline-offset-4 transition-colors hover:text-cyan-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/40 focus-visible:ring-offset-2 focus-visible:ring-offset-ink sm:hidden"
                onClick={() => void trackCtaClick(secondaryCta, { href: "/#work" })}
              >
                {secondaryCta}
                <ArrowRight className="h-4 w-4" />
              </a>
            </ScrollReveal>

            <ScrollReveal delay={0.2} className="mt-10 grid gap-2.5 sm:mt-12 sm:grid-cols-3 sm:gap-3.5">
              {capabilityTags.map((tag) => (
                <div
                  key={tag}
                  className="rounded-2xl border border-white/10 bg-gradient-to-r from-white/[0.05] to-white/[0.02] px-4 py-3.5 text-left"
                >
                  <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-white/80 sm:text-sm">
                    {tag}
                  </p>
                </div>
              ))}
            </ScrollReveal>
          </div>

          <ScrollReveal delay={0.12} className="relative">
            <div className="glow-ring relative overflow-hidden rounded-[1.5rem] border border-white/12 bg-[linear-gradient(160deg,rgba(255,255,255,0.06),rgba(255,255,255,0.02))] p-4 backdrop-blur-xl sm:rounded-[2rem] sm:p-6">
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_66%_18%,rgba(99,102,241,0.24),transparent_46%),radial-gradient(circle_at_18%_72%,rgba(34,211,238,0.14),transparent_44%)]" />
              <div className="pointer-events-none absolute inset-0 opacity-45 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]">
                <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:24px_24px]" />
              </div>

              <div className="pointer-events-none absolute inset-x-6 top-11 hidden h-36 sm:block">
                <motion.div
                  className="absolute left-1/2 top-4 h-20 w-20 -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(34,211,238,0.28),rgba(99,102,241,0.12)_54%,transparent_76%)]"
                  animate={{ scale: [0.95, 1.08, 0.95], opacity: [0.42, 0.72, 0.42] }}
                  transition={{ duration: 6.4, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.div
                  className="absolute left-1/2 top-0 h-28 w-44 -translate-x-[84%] -rotate-[20deg] rounded-[100%] border border-indigo-200/16 bg-[radial-gradient(ellipse_at_72%_56%,rgba(129,140,248,0.26),transparent_72%)] [mask-image:linear-gradient(to_right,transparent_6%,black_36%,black_72%,transparent_96%)]"
                  animate={{ x: [0, -4, 0], opacity: [0.68, 0.9, 0.68] }}
                  transition={{ duration: 7.2, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.div
                  className="absolute left-1/2 top-0 h-28 w-44 -translate-x-[16%] rotate-[20deg] rounded-[100%] border border-cyan-200/14 bg-[radial-gradient(ellipse_at_28%_56%,rgba(34,211,238,0.22),transparent_72%)] [mask-image:linear-gradient(to_left,transparent_6%,black_36%,black_72%,transparent_96%)]"
                  animate={{ x: [0, 4, 0], opacity: [0.68, 0.9, 0.68] }}
                  transition={{ duration: 7.2, repeat: Infinity, ease: "easeInOut" }}
                />
                <div className="absolute left-1/2 top-7 h-24 w-[1px] -translate-x-1/2 bg-gradient-to-b from-cyan-200/55 via-indigo-200/25 to-transparent" />
              </div>

              <div className="relative space-y-[1.125rem] sm:space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-white/45 sm:text-[11px]">
                      Systems overview
                    </p>
                    <p className="mt-2 text-xl font-semibold text-white sm:text-2xl">
                      Delivery control panel
                    </p>
                  </div>
                  <span className="rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-emerald-200">
                    Active engagements
                  </span>
                </div>

                <div className="rounded-2xl border border-white/10 bg-black/20 p-3.5 sm:p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-200/80">
                    System vectors
                  </p>
                  <div className="mt-3 space-y-2.5">
                    {systemSignals.map((signal, index) => (
                      <motion.div
                        key={signal.label}
                        className="flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.02] px-3 py-2.5"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 + index * 0.08, duration: 0.45 }}
                      >
                        <span className="text-xs uppercase tracking-[0.14em] text-white/65">
                          {signal.label}
                        </span>
                        <span className={`text-xs font-medium ${signal.tone}`}>
                          {signal.value}
                        </span>
                      </motion.div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-indigo-300/20 bg-gradient-to-br from-indigo-500/15 via-cyan-500/[0.06] to-transparent p-4 sm:p-5">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-200/80 sm:text-xs">
                    Operator advantage
                  </p>
                  <p className="mt-2.5 text-sm leading-relaxed text-white/75">
                    We design, engineer, and ship in one coordinated system so your
                    product moves forward without fragmented handoffs.
                  </p>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  )
}

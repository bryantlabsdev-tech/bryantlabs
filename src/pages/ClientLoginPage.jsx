import { useLocation } from "react-router-dom"
import {
  Activity,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Layers,
  Lock,
  Mail,
  Shield,
  Truck,
} from "lucide-react"
import ClientPortalAccessPreview from "../components/client-portal/ClientPortalAccessPreview"
import { WorkspaceGridOverlay } from "../components/clientPortal/ClientPortalShell"
import Button from "../components/ui/Button"
import GlassCard from "../components/ui/GlassCard"
import { siteSeo } from "../config/seo"
import { usePageMeta } from "../hooks/usePageMeta"

const PAGE_TITLE = "Client Access Workspace | Bryant Labs"
const PAGE_DESCRIPTION =
  "Secure Bryant Labs client portal for milestone tracking, approvals, payment verification, delivery coordination, and operational project visibility."

const OPERATIONAL_MODULES = [
  {
    title: "Active milestone tracking",
    description: "Live phase progress, completion metrics, and delivery ownership across your build.",
    Icon: Layers,
  },
  {
    title: "Delivery queue",
    description: "In-flight phases, sprint lanes, and coordinated handoffs from the Bryant Labs team.",
    Icon: Truck,
  },
  {
    title: "Approval flow",
    description: "Structured sign-off on deliverables before production moves forward.",
    Icon: CheckCircle2,
  },
  {
    title: "Payment verification",
    description: "Milestone billing status, submission tracking, and finance confirmation.",
    Icon: CreditCard,
  },
  {
    title: "Operational updates",
    description: "Project visibility, system states, and recent workspace activity in one view.",
    Icon: Activity,
  },
  {
    title: "Workspace activity",
    description: "Timestamped operational events tied to milestones, billing, and delivery.",
    Icon: Shield,
  },
]

const ACCESS_REQUEST_MAILTO = `mailto:${siteSeo.contactEmail}?subject=${encodeURIComponent(
  "[Client Access] Workspace access request"
)}&body=${encodeURIComponent(
  "Company / project name:\nContact name:\nEmail on file:\n\nBrief context for access:\n"
)}`

export default function ClientLoginPage() {
  const { pathname } = useLocation()

  usePageMeta({
    title: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: pathname,
    robots: "noindex, nofollow",
  })

  return (
    <section className="relative overflow-hidden py-20 sm:py-28 lg:py-36">
      <WorkspaceGridOverlay />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(34,211,238,0.07),transparent_50%)]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-cyan-200/90">
            <Lock className="h-3.5 w-3.5" aria-hidden />
            Secure client access
          </p>
          <h1 className="mt-6 text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
            Client Access Workspace
          </h1>
          <p className="mt-3 text-lg font-medium text-cyan-100/80 sm:text-xl">
            Operational client portal · secure project workspace
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-muted sm:text-lg">
            Bryant Labs runs production-grade client operations — milestone tracking, approvals,
            payment verification, delivery coordination, and real-time project visibility — inside
            a dedicated workspace issued to active engagements.
          </p>
        </div>

        <div className="mx-auto mt-14 max-w-6xl lg:mt-16">
          <ClientPortalAccessPreview />
        </div>

        <div className="mx-auto mt-16 grid gap-8 lg:mt-20 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <GlassCard hover={false} className="h-full border border-white/10 p-7 sm:p-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">
                Operational infrastructure
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-white sm:text-[1.65rem]">
                What your workspace runs
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                The client portal is live for onboarded projects. Each workspace connects to Bryant
                Labs delivery systems — not a marketing mockup, but the same operational surface
                your team uses day to day.
              </p>
              <ul className="mt-8 grid gap-4 sm:grid-cols-2">
                {OPERATIONAL_MODULES.map(({ title, description, Icon }) => (
                  <li
                    key={title}
                    className="rounded-2xl border border-white/[0.1] bg-black/20 p-4 sm:p-5"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-500/10 text-cyan-200">
                      <Icon className="h-4 w-4" aria-hidden />
                    </div>
                    <p className="mt-3 text-sm font-semibold text-white">{title}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/55 sm:text-sm">
                      {description}
                    </p>
                  </li>
                ))}
              </ul>
            </GlassCard>
          </div>

          <div className="lg:col-span-5">
            <GlassCard
              hover={false}
              className="flex h-full flex-col border border-cyan-400/15 bg-[#0a0d14]/80 p-7 shadow-[0_24px_80px_-48px_rgba(34,211,238,0.35)] sm:p-9"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-indigo-400/25 bg-indigo-500/10 text-indigo-200">
                  <KeyRound className="h-5 w-5" aria-hidden />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-200/80">
                    Secure access panel
                  </p>
                  <h2 className="text-xl font-semibold text-white">Enter your workspace</h2>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-muted">
                Access is provisioned during project onboarding. Bryant Labs issues a unique,
                tokenized portal link to your project contacts — there is no public self-serve
                sign-in on this page.
              </p>

              <div className="mt-6 space-y-4 rounded-2xl border border-white/10 bg-black/25 p-4">
                <div className="flex gap-3">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300/90" aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-white">Existing clients</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">
                      Open the secure link from your Bryant Labs onboarding email. Links are
                      project-scoped and remain valid for your active engagement.
                    </p>
                  </div>
                </div>
                <div className="flex gap-3 border-t border-white/[0.08] pt-4">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300/90" aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-white">Requesting access</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">
                      New to Bryant Labs or need a link reissued? Contact the projects team with
                      your company and project name — we verify access before provisioning.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                <Button
                  href={ACCESS_REQUEST_MAILTO}
                  variant="primary"
                  className="w-full sm:flex-1"
                  analyticsCta="Request Client Access"
                >
                  Request workspace access
                </Button>
                <Button
                  href="/#contact"
                  variant="secondary"
                  className="w-full sm:flex-1"
                  analyticsCta="Start a Project"
                >
                  Start a project
                </Button>
              </div>

              <p className="mt-6 text-xs leading-relaxed text-white/40">
                Infrastructure-backed · tokenized links · operational data synced from Bryant Labs
                delivery systems
              </p>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  )
}

import { useLocation } from "react-router-dom"
import {
  Activity,
  CheckCircle2,
  CreditCard,
  KeyRound,
  Layers,
  Link2,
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
  "Secure Bryant Labs client workspace for milestone tracking, approvals, payment verification, and delivery coordination on active projects."

const OPERATIONAL_MODULES = [
  {
    title: "Milestone tracking",
    description: "See where each phase stands — build, review, approval, payment, and delivery.",
    Icon: Layers,
  },
  {
    title: "Delivery queue",
    description: "Files and packages with clear status: uploaded, in review, verified, or approved.",
    Icon: Truck,
  },
  {
    title: "Approval flow",
    description: "Leave comments, request changes, and sign off when a deliverable is ready.",
    Icon: CheckCircle2,
  },
  {
    title: "Payment verification",
    description: "Track milestone payments from submission through finance confirmation.",
    Icon: CreditCard,
  },
  {
    title: "Operational updates",
    description: "A running log of what changed — who did what, and when.",
    Icon: Activity,
  },
  {
    title: "Workspace activity",
    description: "QA uploads, sprint starts, revision windows, and handoffs in one feed.",
    Icon: Shield,
  },
]

const ACCESS_REQUEST_MAILTO = `mailto:${siteSeo.contactEmail}?subject=${encodeURIComponent(
  "[Client Access] Workspace link request"
)}&body=${encodeURIComponent(
  "Company / project name:\nContact name:\nEmail on file:\n\nBrief note (active client / link reissue):\n"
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
            Your project hub — milestones, files, approvals, and updates
          </p>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-white/65 sm:text-lg">
            Active Bryant Labs clients get a private workspace for their build. Track progress,
            review deliverables, confirm payments, and stay aligned with the team — without email
            threads scattered across inboxes.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-6xl sm:mt-14 lg:mt-16">
          <ClientPortalAccessPreview />
        </div>

        <div className="mx-auto mt-14 grid gap-8 sm:mt-16 lg:mt-20 lg:grid-cols-12 lg:gap-10">
          <div className="lg:col-span-7">
            <GlassCard hover={false} className="h-full border border-white/10 p-6 sm:p-8 lg:p-9">
              <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-cyan-200/70">
                Inside the workspace
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-white sm:text-[1.65rem]">
                Built for real project work
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/60 sm:text-base">
                The preview above uses the same components as your live portal. When your project
                is onboarded, you see actual milestones, files, and activity — not a static demo.
              </p>
              <ul className="mt-7 grid gap-3 sm:grid-cols-2 sm:gap-4">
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
              className="flex h-full flex-col border border-cyan-400/15 bg-[#0a0d14]/80 p-6 sm:p-8 lg:p-9"
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-indigo-400/25 bg-indigo-500/10 text-indigo-200">
                  <KeyRound className="h-5 w-5" aria-hidden />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-indigo-200/80">
                    How to get in
                  </p>
                  <h2 className="text-xl font-semibold text-white">Secure access</h2>
                </div>
              </div>

              <p className="mt-5 text-sm leading-relaxed text-white/60">
                There is no public login on this page. Bryant Labs provisions a private,
                tokenized link when your project starts — one workspace per engagement.
              </p>

              <ul className="mt-6 space-y-4">
                <li className="flex gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
                  <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-cyan-300/90" aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-white">Already a client?</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">
                      Open the workspace link from your Bryant Labs onboarding email. It is unique
                      to your project and stays active for the life of the engagement.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-amber-300/90" aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-white">Active client, need a link?</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">
                      Request access below with your company and project name. We verify and
                      reissue links for onboarded work only.
                    </p>
                  </div>
                </li>
                <li className="flex gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300/90" aria-hidden />
                  <div>
                    <p className="text-sm font-medium text-white">New to Bryant Labs?</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">
                      Start with a project conversation. We set up your workspace during onboarding
                      once the engagement is underway.
                    </p>
                  </div>
                </li>
              </ul>

              <div className="mt-8 flex flex-col gap-3">
                <Button
                  href={ACCESS_REQUEST_MAILTO}
                  variant="primary"
                  className="w-full"
                  analyticsCta="Request Client Access"
                >
                  Request workspace link
                </Button>
                <Button
                  href="/#contact"
                  variant="secondary"
                  className="w-full"
                  analyticsCta="Start a Project"
                >
                  Start a project
                </Button>
              </div>

              <p className="mt-6 text-xs leading-relaxed text-white/40">
                Tokenized access · provisioned at onboarding · no self-serve sign-up
              </p>
            </GlassCard>
          </div>
        </div>
      </div>
    </section>
  )
}

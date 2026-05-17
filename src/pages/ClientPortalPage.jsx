import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useParams } from "react-router-dom"
import { introCallCalendlyUrl } from "../config/scheduling"
import { siteSeo } from "../config/seo"
import { normalizeLeadStatus } from "../config/admin"
import { usePageMeta } from "../hooks/usePageMeta"
import { fetchClientPortalLead } from "../lib/clientPortal"

const PAGE_TITLE = "Client Portal | Bryant Labs"
const PAGE_DESCRIPTION = "Secure Bryant Labs project portal."
const FALLBACK_CALENDLY_URL = import.meta.env.VITE_CALENDLY_INTRO_URL?.trim() ?? ""

function formatMaybe(value, fallback = "Not available yet") {
  const text = String(value ?? "").trim()
  return text || fallback
}

function humanizeStatus(status) {
  const normalized = normalizeLeadStatus(status)
  if (!normalized) {
    return "Intake received"
  }
  return normalized
    .split("_")
    .join(" ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function formatCurrency(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) {
    return "Not available yet"
  }

  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount)
}

function PortalUnavailable() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col justify-center px-6 py-20">
      <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan/80">
          Bryant Labs
        </p>
        <h1 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">Portal not available</h1>
        <p className="mt-4 text-sm leading-relaxed text-white/70 sm:text-base">
          This portal link is invalid, expired, or not enabled yet. Contact Bryant Labs and we can
          help with access.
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

  const statusValue = formatMaybe(lead?.project_status, humanizeStatus(lead?.status))
  const nextStep = formatMaybe(lead?.next_step)
  const intakeSummary = formatMaybe(lead?.project_summary)
  const bookingNeeded =
    !["intro_scheduled", "proposal_sent", "closed_won"].includes(normalizeLeadStatus(lead?.status))

  if (loading) {
    return (
      <div className="mx-auto flex min-h-screen w-full max-w-3xl items-center justify-center px-6">
        <p className="text-sm text-white/70">Loading portal…</p>
      </div>
    )
  }

  if (!isAvailable || !lead) {
    return <PortalUnavailable />
  }

  return (
    <section className="relative min-h-screen py-16 sm:py-20">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.14),transparent_58%)]" />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-white/10 bg-black/25 p-6 backdrop-blur-xl sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-cyan/80">
            Bryant Labs Client Portal
          </p>
          <h1 className="mt-4 text-3xl font-semibold text-white sm:text-4xl">
            {formatMaybe(lead.full_name, "Client")}
          </h1>
          <p className="mt-2 text-sm text-white/70 sm:text-base">
            {formatMaybe(lead.company_brand, "Project details")}
          </p>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Project status</p>
            <p className="mt-3 text-lg font-semibold text-white">{statusValue}</p>
            <p className="mt-5 text-xs uppercase tracking-[0.18em] text-white/45">Next step</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/85">
              {nextStep}
            </p>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Payment status</p>
            <p className="mt-3 text-lg font-semibold text-white">
              {formatMaybe(lead.payment_status, "Pending")}
            </p>
            <p className="mt-5 text-xs uppercase tracking-[0.18em] text-white/45">Proposal amount</p>
            <p className="mt-3 text-lg font-semibold text-white">{formatCurrency(lead.proposal_amount)}</p>
            <p className="mt-5 text-xs uppercase tracking-[0.18em] text-white/45">Proposal notes</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/80">
              {formatMaybe(lead.proposal_notes)}
            </p>
          </article>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Intake summary</p>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-white/85">
              {intakeSummary}
            </p>
            <dl className="mt-5 grid gap-3 text-sm text-white/80 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Platform</dt>
                <dd className="mt-1">{formatMaybe(lead.platform_needed)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Timeline</dt>
                <dd className="mt-1">{formatMaybe(lead.desired_timeline)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Budget</dt>
                <dd className="mt-1">{formatMaybe(lead.budget_range)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.16em] text-white/40">Session</dt>
                <dd className="mt-1">
                  {formatMaybe(
                    [lead.selected_session_name, lead.selected_session_price_label]
                      .filter(Boolean)
                      .join(" · "),
                  )}
                </dd>
              </div>
            </dl>
          </article>

          <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <p className="text-xs uppercase tracking-[0.18em] text-white/45">Next actions</p>
            {bookingNeeded && calendlyUrl ? (
              <>
                <p className="mt-3 text-sm text-white/80">
                  Book your intro call to move into the next project phase.
                </p>
                <a
                  href={calendlyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-medium text-ink transition hover:bg-white/90"
                >
                  Book intro call
                </a>
              </>
            ) : (
              <p className="mt-3 text-sm text-white/80">
                Intro call scheduling is in progress. We will follow up by email.
              </p>
            )}

            <p className="mt-8 text-xs uppercase tracking-[0.18em] text-white/45">Contact</p>
            <a
              href={`mailto:${siteSeo.contactEmail}`}
              className="mt-3 inline-block text-sm text-cyan-200/90 underline decoration-white/25 underline-offset-4 hover:text-white"
            >
              {siteSeo.contactEmail}
            </a>
          </article>
        </div>
      </div>
    </section>
  )
}

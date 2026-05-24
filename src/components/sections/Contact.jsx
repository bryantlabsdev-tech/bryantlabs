import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Check, Mail, Send } from "lucide-react"
import { introCallSchedulingCopy, introCallTitle } from "../../config/scheduling"
import {
  getPlatformHintForProjectType,
  getProjectSummaryPlaceholder,
  intakeBudgetFieldLabel,
  intakeBudgetOptions,
  intakeContextOptions,
  intakeSubmitCta,
  landingIntakeDescription,
  landingIntakeMobileLead,
  landingIntakeTitle,
  sessionCreditCopy,
  sessionIntakeContextDescription,
  sessionIntakeContextTitle,
  sessionIntakeExpectationsCopy,
  sessionPathAfterBriefLines,
  sessionPostSuccessFooterHint,
  sessionPostSuccessIntro,
  sessionPostSuccessSteps,
  sessionPostSuccessTitle,
  sessionSendAnotherBriefHint,
  sessionSendAnotherBriefLabel,
  sessionSidebarFlowIntro,
  sessionSidebarNote,
  sessionSidebarWhatNextTitle,
  sessionSuccessMessage,
  sessionTurnstileHelperCopy,
  sessionIntakeSectionEyebrow,
  stageOneSessionPayload,
} from "../../data/sessions"
import { sectionSurface } from "../../lib/sectionSurfaces"
import {
  SessionIntakeError,
  submitSessionIntake,
} from "../../lib/submitSessionIntake"
import { trackIntakeStarted } from "../../lib/analytics"
import Button from "../ui/Button"
import TurnstileWidget from "../ui/TurnstileWidget"
import { isTurnstileConfigured } from "../../lib/turnstileConfig"
import { FormCollapsibleSelect, FormField, FormSection, FormTextarea } from "../ui/FormField"
import GlassCard from "../ui/GlassCard"
import ScrollReveal from "../ui/ScrollReveal"

export default function Contact() {
  const [budgetRange, setBudgetRange] = useState("")
  const [intakeContext, setIntakeContext] = useState("")
  const [intakeSucceeded, setIntakeSucceeded] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [turnstileToken, setTurnstileToken] = useState("")
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0)
  const [submitError, setSubmitError] = useState("")
  const [successMessage, setSuccessMessage] = useState("")
  const hasTrackedIntakeStart = useRef(false)
  const successPanelRef = useRef(null)

  const projectSummaryPlaceholder = useMemo(
    () => getProjectSummaryPlaceholder(intakeContext),
    [intakeContext],
  )

  const platformHint = useMemo(
    () => getPlatformHintForProjectType(intakeContext),
    [intakeContext],
  )

  const referencePlaceholder = intakeContext.includes("Website")
    ? "Current site URL, inspiration, or competitor examples"
    : "Figma, Loom, doc, or live product URL"

  const resetIntakeSuccess = useCallback(() => {
    setIntakeSucceeded(false)
    setSuccessMessage("")
    setSubmitError("")
    setBudgetRange("")
    setIntakeContext("")
    setTurnstileToken("")
    setTurnstileResetSignal((current) => current + 1)
    window.requestAnimationFrame(() => {
      document.getElementById("contact")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      })
    })
  }, [])

  const handleIntakeInteraction = () => {
    if (hasTrackedIntakeStart.current) {
      return
    }

    hasTrackedIntakeStart.current = true
    void trackIntakeStarted()
  }

  const handleTurnstileTokenChange = useCallback((token) => {
    setTurnstileToken(token)
  }, [])

  useEffect(() => {
    if (!intakeSucceeded || !successPanelRef.current) {
      return
    }

    successPanelRef.current.scrollIntoView({
      behavior: "smooth",
      block: "start",
    })
  }, [intakeSucceeded])

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitError("")
    setSuccessMessage("")
    setIntakeSucceeded(false)

    const form = event.currentTarget
    if (!form.checkValidity()) {
      form.reportValidity()
      return
    }

    if (isTurnstileConfigured() && !turnstileToken) {
      setSubmitError("Complete the quick verification check to continue.")
      return
    }

    const formData = new FormData(form)

    setIsSubmitting(true)

    try {
      const { success, checkoutUrl } = await submitSessionIntake({
        session: stageOneSessionPayload,
        formData,
        turnstileToken,
      })

      console.log("Consultation lead saved:", success)

      setSuccessMessage(sessionSuccessMessage)

      if (checkoutUrl) {
        window.location.assign(checkoutUrl)
        return
      }

      setIntakeSucceeded(true)
    } catch (error) {
      if (error instanceof SessionIntakeError) {
        setSubmitError(error.message)

        if (error.code === "turnstile_failed") {
          setTurnstileToken("")
          setTurnstileResetSignal((current) => current + 1)
        }

        console.error("Consultation intake failed:", error.cause ?? error)
        return
      }

      setSubmitError(
        "Something went wrong while sending your brief. Please try again.",
      )
      console.error("Consultation intake failed:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      id="contact"
      className={`scroll-mt-[4.25rem] pb-10 pt-[4.25rem] sm:pb-12 sm:pt-[4.75rem] lg:pb-12 lg:pt-20 ${sectionSurface.settle}`}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-5 lg:px-6">
        <p className="mb-2.5 text-center text-xs font-semibold uppercase tracking-widest text-cyan-300 lg:hidden">
          {sessionIntakeSectionEyebrow}
        </p>
        <p className="mb-4 text-center text-sm leading-snug text-white/60 lg:hidden">
          {landingIntakeMobileLead}
        </p>

        <div className="grid gap-5 lg:grid-cols-2 lg:items-stretch lg:gap-7 xl:gap-8">
          <ScrollReveal className="order-1 flex h-full flex-col lg:order-2">
            {intakeSucceeded ? (
              <GlassCard hover={false} className="h-full min-h-0 flex-1 rounded-2xl p-4 sm:p-5 lg:p-6">
                <div ref={successPanelRef}>
                  <div
                    role="status"
                    aria-live="polite"
                    className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] px-4 py-3 text-sm leading-relaxed text-emerald-50"
                  >
                    {successMessage}
                  </div>
                  <h2 className="mt-6 text-lg font-semibold text-white sm:text-xl">
                    {sessionPostSuccessTitle}
                  </h2>
                  <p className="mt-[0.625rem] text-sm leading-relaxed text-muted sm:text-[0.9375rem]">
                    {sessionPostSuccessIntro}
                  </p>
                  <ul className="mt-5 space-y-3">
                    {sessionPostSuccessSteps.map((step) => (
                      <li
                        key={step}
                        className="flex gap-3 text-sm leading-relaxed text-white/85 sm:text-[0.9375rem]"
                      >
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400/80"
                          aria-hidden
                        />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-[1.625rem] text-sm leading-relaxed text-white/70">
                    {sessionPostSuccessFooterHint}
                  </p>
                  <a
                    href="mailto:projects@bryantlabs.dev"
                    className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-cyan-200 underline-offset-4 transition hover:text-cyan-100 hover:underline"
                  >
                    <Mail className="h-4 w-4 shrink-0 opacity-80" aria-hidden />
                    projects@bryantlabs.dev
                  </a>

                  <div className="mt-8 border-t border-white/[0.08] pt-[1.625rem]">
                    <Button
                      type="button"
                      variant="secondary"
                      className="w-full sm:w-auto"
                      analyticsCta={sessionSendAnotherBriefLabel}
                      onClick={resetIntakeSuccess}
                    >
                      {sessionSendAnotherBriefLabel}
                    </Button>
                    <p className="mt-3 max-w-xl text-xs leading-relaxed text-white/45 sm:text-sm">
                      {sessionSendAnotherBriefHint}
                    </p>
                  </div>
                </div>
              </GlassCard>
            ) : (
              <GlassCard hover={false} className="h-full min-h-0 flex-1 rounded-2xl p-4 sm:p-5 lg:p-6">
                <form
                  className="space-y-4 sm:space-y-[1.125rem]"
                  onSubmit={handleSubmit}
                  onFocusCapture={handleIntakeInteraction}
                  noValidate
                  aria-busy={isSubmitting}
                >
                  <input type="hidden" name="intakeStage" value="quick" />
                  <input type="hidden" name="platform" value={platformHint} />
                  <input type="hidden" name="audience" value="Stage 1 — to be clarified if needed" />
                  <input type="hidden" name="coreFeatures" value="Stage 1 — to be clarified if needed" />
                  <input type="hidden" name="phone" value="" />
                  <input type="hidden" name="company" value="" />

                  <FormSection title="Project details">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <FormCollapsibleSelect
                        label={sessionIntakeContextTitle}
                        description={sessionIntakeContextDescription}
                        name="intakeContext"
                        options={intakeContextOptions}
                        value={intakeContext}
                        onChange={setIntakeContext}
                        placeholder="What are you building?"
                      />
                      <FormCollapsibleSelect
                        label={intakeBudgetFieldLabel}
                        options={intakeBudgetOptions}
                        value={budgetRange}
                        onChange={setBudgetRange}
                        placeholder="Select budget range"
                        optional
                        compact
                      />
                    </div>
                    <input type="hidden" name="budget" value={budgetRange} />
                  </FormSection>

                  <FormSection title="Contact">
                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <FormField
                        label="Name"
                        name="fullName"
                        placeholder="Alex Morgan"
                        autoComplete="name"
                        required
                      />
                      <FormField
                        label="Email"
                        name="email"
                        type="email"
                        placeholder="you@company.com"
                        autoComplete="email"
                        inputMode="email"
                        required
                      />
                    </div>
                  </FormSection>

                  <FormSection
                    title="What you’re solving"
                    description="A few sentences is enough—we’ll follow up with sharp questions if needed."
                  >
                    <FormTextarea
                      label="What are you building—or what problem should this solve?"
                      name="projectSummary"
                      rows={3}
                      placeholder={projectSummaryPlaceholder}
                      required
                    />
                  </FormSection>

                  <FormSection title="Timing">
                    <FormField
                      label="Target timing"
                      name="timeline"
                      placeholder="e.g. 4–6 weeks, Q3, or “flexible”"
                      required
                    />
                  </FormSection>

                  <FormSection title="Optional context">
                    <FormField
                      label="Reference link"
                      name="references"
                      placeholder={referencePlaceholder}
                      optional
                    />
                    <FormTextarea
                      label="Notes (optional)"
                      name="notes"
                      rows={2}
                      placeholder="Stack, constraints, or anything else worth a heads-up."
                      optional
                    />
                  </FormSection>

                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="website_url">Website</label>
                    <input
                      id="website_url"
                      name="website_url"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                    />
                  </div>

                  <div className="space-y-2.5">
                    <TurnstileWidget
                      onTokenChange={handleTurnstileTokenChange}
                      resetSignal={turnstileResetSignal}
                    />
                    <p className="text-[11px] leading-snug text-white/40 sm:text-xs">
                      {sessionTurnstileHelperCopy}
                    </p>

                    {submitError ? (
                      <p
                        className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-100"
                        role="alert"
                        aria-live="polite"
                      >
                        {submitError}
                      </p>
                    ) : null}

                    <p className="text-xs leading-snug text-muted">
                      By sending this brief, you agree to our{" "}
                      <a
                        href="/privacy"
                        className="text-white/80 underline underline-offset-4 transition hover:text-white"
                      >
                        Privacy Policy
                      </a>{" "}
                      and{" "}
                      <a
                        href="/terms"
                        className="text-white/80 underline underline-offset-4 transition hover:text-white"
                      >
                        Terms
                      </a>
                      .
                    </p>

                    <p className="text-[11px] leading-snug text-white/40 sm:text-xs">
                      {sessionIntakeExpectationsCopy}
                    </p>

                    <Button
                      type="submit"
                      className="w-full sm:w-auto"
                      disabled={
                        isSubmitting ||
                        (isTurnstileConfigured() && !turnstileToken)
                      }
                      analyticsCta={intakeSubmitCta}
                    >
                      {isSubmitting ? "Sending…" : intakeSubmitCta}
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </GlassCard>
            )}
          </ScrollReveal>

          <ScrollReveal delay={0.08} className="order-2 mt-5 flex h-full flex-col lg:order-1 lg:mt-0">
            <GlassCard className="h-full min-h-0 flex-1 rounded-2xl p-4 sm:p-5 lg:p-6">
              <p className="hidden text-xs font-semibold uppercase tracking-widest text-cyan-300 lg:block">
                {sessionIntakeSectionEyebrow}
              </p>
              <h1 className="mt-0 hidden text-2xl font-semibold tracking-tight text-white sm:text-3xl lg:mt-2 lg:block xl:text-[2.15rem] xl:leading-[1.14]">
                {landingIntakeTitle}
              </h1>
              <p className="mt-0 hidden text-sm leading-snug text-white/65 sm:text-base lg:mt-2.5 lg:block">
                {landingIntakeDescription}
              </p>

              <div className="lg:mt-6 lg:border-t lg:border-white/[0.08] lg:pt-6">
                <p className="text-sm font-medium text-white">{sessionSidebarWhatNextTitle}</p>
                {sessionSidebarFlowIntro ? (
                  <p className="mt-1 text-sm leading-snug text-muted">
                    {sessionSidebarFlowIntro}
                  </p>
                ) : null}

                <ul className="mt-3 space-y-2.5 text-sm leading-snug text-white/75">
                  {sessionPathAfterBriefLines.map((line) => (
                    <li key={line} className="flex gap-2.5">
                      <span
                        className="mt-2 h-1 w-1 shrink-0 rounded-full bg-cyan-400/60"
                        aria-hidden
                      />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="mt-4 text-sm leading-snug text-white/55">
                {sessionCreditCopy}
              </p>

              <div className="mt-4 rounded-xl border border-white/8 bg-white/[0.03] px-3.5 py-3">
                <p className="text-sm font-medium text-white">{introCallTitle}</p>
                <p className="mt-1.5 text-sm leading-snug text-muted">
                  {introCallSchedulingCopy}
                </p>
              </div>

              <div className="mt-4 flex items-start gap-3">
                <div className="rounded-xl bg-white/[0.05] p-2.5">
                  <Mail className="h-4 w-4 text-cyan-300" />
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">
                    Email
                  </p>
                  <a
                    href="mailto:projects@bryantlabs.dev"
                    className="mt-0.5 block text-sm text-white transition hover:text-cyan-200"
                  >
                    projects@bryantlabs.dev
                  </a>
                </div>
              </div>

              <p className="mt-5 text-sm leading-snug text-white/60 lg:border-t lg:border-white/[0.08] lg:pt-5">
                {sessionSidebarNote}
              </p>
            </GlassCard>
          </ScrollReveal>
        </div>
      </div>
    </section>
  )
}

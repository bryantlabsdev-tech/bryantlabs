import { useCallback, useState } from "react"
import { Check, Loader2 } from "lucide-react"
import {
  submitWorkspaceAccessRequest,
  WorkspaceAccessRequestError,
} from "../../lib/submitWorkspaceAccessRequest"
import { isTurnstileConfigured } from "../../lib/turnstileConfig"
import Button from "../ui/Button"
import { FormField, FormTextarea } from "../ui/FormField"
import TurnstileWidget from "../ui/TurnstileWidget"

function shouldResetTurnstile(code) {
  return (
    code === "turnstile_verification_failed" ||
    code === "turnstile_failed" ||
    code === "http_400"
  )
}

export default function WorkspaceAccessRequestForm() {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  const [succeeded, setSucceeded] = useState(false)
  const [successDetail, setSuccessDetail] = useState("")
  const [turnstileToken, setTurnstileToken] = useState("")
  const [turnstileResetSignal, setTurnstileResetSignal] = useState(0)

  const resetTurnstile = useCallback(() => {
    setTurnstileToken("")
    setTurnstileResetSignal((current) => current + 1)
  }, [])

  const handleTurnstileTokenChange = useCallback((token) => {
    setTurnstileToken(token)
    if (token) {
      setSubmitError("")
    }
  }, [])

  const handleSubmit = async (event) => {
    event.preventDefault()

    if (isSubmitting) {
      return
    }

    setSubmitError("")
    setSucceeded(false)
    setSuccessDetail("")

    const form = event.currentTarget

    if (!form.checkValidity()) {
      form.reportValidity()
      return
    }

    if (isTurnstileConfigured() && !turnstileToken) {
      setSubmitError("Complete the security check before submitting.")
      return
    }

    setIsSubmitting(true)

    try {
      const result = await submitWorkspaceAccessRequest({
        formData: new FormData(form),
        turnstileToken,
      })

      if (!result?.success) {
        setSubmitError("We couldn’t send your request. Please try again.")
        resetTurnstile()
        return
      }

      setSucceeded(true)
      setSuccessDetail(
        result.warning === "email_send_failed"
          ? "Your request was saved. If you don’t hear from us within one business day, email projects@bryantlabs.dev."
          : "We will verify your project details and email your workspace link—usually within one business day.",
      )
      form.reset()
      resetTurnstile()
    } catch (error) {
      if (error instanceof WorkspaceAccessRequestError) {
        setSubmitError(error.message)

        if (shouldResetTurnstile(error.code)) {
          resetTurnstile()
        }

        return
      }

      setSubmitError("Something went wrong. Please try again.")
      resetTurnstile()
    } finally {
      setIsSubmitting(false)
    }
  }

  if (succeeded) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] px-4 py-4"
      >
        <div className="flex gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/15 text-emerald-200">
            <Check className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <p className="text-sm font-medium text-emerald-50">Request received</p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-100/75">{successDetail}</p>
            <button
              type="button"
              onClick={() => {
                setSucceeded(false)
                setSuccessDetail("")
                setSubmitError("")
              }}
              className="mt-3 text-xs font-medium text-cyan-200/90 underline-offset-2 hover:underline"
            >
              Send another request
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <p className="text-xs leading-relaxed text-white/55">
        Active clients: submit your details and we will verify and send your private portal link.
      </p>

      <fieldset disabled={isSubmitting} className="space-y-4">
        <FormField
          label="Your name"
          name="fullName"
          autoComplete="name"
          required
        />
        <FormField
          label="Email on file"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
        />
        <FormField
          label="Company / project name"
          name="companyProject"
          placeholder="Northline Ops"
          required
        />
        <FormTextarea
          label="Brief note"
          name="note"
          optional
          rows={3}
          placeholder="Link reissue, new contact, or context for verification"
        />
      </fieldset>

      <input
        type="text"
        name="website_url"
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden
      />

      <TurnstileWidget onTokenChange={handleTurnstileTokenChange} resetSignal={turnstileResetSignal} />

      {submitError ? (
        <p role="alert" className="rounded-xl border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-xs leading-relaxed text-amber-100/90">
          {submitError}
        </p>
      ) : null}

      <Button
        type="submit"
        variant="primary"
        className="w-full"
        disabled={isSubmitting}
        analyticsCta="Request Client Access"
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Sending request…
          </>
        ) : (
          "Request workspace link"
        )}
      </Button>
    </form>
  )
}

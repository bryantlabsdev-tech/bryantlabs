import { useEffect, useRef } from "react"
import { getTurnstileSiteKey, isTurnstileConfigured } from "../../lib/turnstileConfig"

const TURNSTILE_SCRIPT_SELECTOR = 'script[data-bryantlabs-turnstile="true"]'

function waitForTurnstile(maxMs = 12_000) {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Turnstile unavailable"))
      return
    }

    if (window.turnstile) {
      resolve(window.turnstile)
      return
    }

    const started = Date.now()

    const finish = (api) => {
      clearInterval(pollId)
      clearTimeout(timeoutId)
      resolve(api)
    }

    const pollId = setInterval(() => {
      if (window.turnstile) {
        finish(window.turnstile)
      } else if (Date.now() - started > maxMs) {
        clearInterval(pollId)
        clearTimeout(timeoutId)
        reject(new Error("Turnstile script did not load in time"))
      }
    }, 50)

    const timeoutId = setTimeout(() => {
      clearInterval(pollId)
      reject(new Error("Turnstile script did not load in time"))
    }, maxMs)
  })
}

export default function TurnstileWidget({ onTokenChange, resetSignal = 0 }) {
  const containerRef = useRef(null)
  const widgetIdRef = useRef(null)
  const onTokenChangeRef = useRef(onTokenChange)
  const siteKey = getTurnstileSiteKey()

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange
  }, [onTokenChange])

  useEffect(() => {
    if (!isTurnstileConfigured() || !containerRef.current) {
      return undefined
    }

    let cancelled = false

    const handleToken = (token) => {
      onTokenChangeRef.current(token)
    }

    const handleReset = () => {
      onTokenChangeRef.current("")
    }

    const mountWidget = async () => {
      try {
        const api = await waitForTurnstile()

        if (cancelled || !containerRef.current) {
          return
        }

        if (widgetIdRef.current != null) {
          try {
            api.remove(widgetIdRef.current)
          } catch {
            // ignore cleanup races
          }
          widgetIdRef.current = null
        }

        const render = () => {
          if (cancelled || !containerRef.current) {
            return
          }

          widgetIdRef.current = api.render(containerRef.current, {
            sitekey: siteKey,
            theme: "dark",
            callback: handleToken,
            "expired-callback": handleReset,
            "error-callback": handleReset,
          })
        }

        if (typeof api.ready === "function") {
          api.ready(render)
        } else {
          render()
        }
      } catch {
        if (!cancelled) {
          onTokenChangeRef.current("")
        }
      }
    }

    mountWidget()

    return () => {
      cancelled = true

      if (widgetIdRef.current != null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          // ignore cleanup races
        }
        widgetIdRef.current = null
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (!isTurnstileConfigured() || resetSignal === 0) {
      return
    }

    if (widgetIdRef.current != null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current)
      } catch {
        onTokenChangeRef.current("")
      }
    } else {
      onTokenChangeRef.current("")
    }
  }, [resetSignal])

  if (!isTurnstileConfigured()) {
    return null
  }

  if (typeof document !== "undefined" && !document.querySelector(TURNSTILE_SCRIPT_SELECTOR)) {
    return (
      <p className="text-xs text-amber-100/80" role="status">
        Security check is unavailable in this build. Refresh the page or try again later.
      </p>
    )
  }

  return (
    <div ref={containerRef} className="mt-2 min-h-[65px]" aria-label="Security verification" />
  )
}

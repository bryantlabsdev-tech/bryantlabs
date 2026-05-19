import { useEffect, useRef } from "react"
import { getTurnstileSiteKey, isTurnstileConfigured } from "../../lib/turnstileConfig"

const TURNSTILE_SCRIPT_ID = "bryantlabs-turnstile-script"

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

    const renderWidget = () => {
      if (cancelled || !window.turnstile || !containerRef.current) {
        return
      }

      if (widgetIdRef.current != null) {
        try {
          window.turnstile.remove(widgetIdRef.current)
        } catch {
          // Widget may already be removed during strict-mode cleanup.
        }
        widgetIdRef.current = null
      }

      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: "dark",
        callback: handleToken,
        "expired-callback": handleReset,
        "error-callback": handleReset,
      })
    }

    const loadScript = () => {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID)

      if (!script) {
        script = document.createElement("script")
        script.id = TURNSTILE_SCRIPT_ID
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }

      if (window.turnstile) {
        renderWidget()
        return
      }

      script.addEventListener("load", renderWidget, { once: true })
    }

    loadScript()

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

  return <div ref={containerRef} className="mt-2 min-h-[65px]" />
}

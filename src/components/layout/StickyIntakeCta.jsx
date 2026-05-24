import { useEffect, useState } from "react"
import { useLocation } from "react-router-dom"
import { ArrowUpRight } from "lucide-react"
import { primaryCta } from "../../data/sessions"
import { trackCtaClick } from "../../lib/analytics"

/**
 * Fixed bottom bar on the marketing homepage — intake is no longer only at the page footer.
 */
export default function StickyIntakeCta() {
  const { pathname } = useLocation()
  const isHome = pathname === "/"
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (!isHome) {
      return undefined
    }

    const contactSection = document.getElementById("contact")

    const updateVisibility = () => {
      const scrolled = window.scrollY > 420
      const contactInView =
        contactSection?.getBoundingClientRect().top != null &&
        contactSection.getBoundingClientRect().top < window.innerHeight * 0.55

      setVisible(scrolled && !contactInView)
    }

    updateVisibility()
    window.addEventListener("scroll", updateVisibility, { passive: true })
    window.addEventListener("resize", updateVisibility)

    return () => {
      window.removeEventListener("scroll", updateVisibility)
      window.removeEventListener("resize", updateVisibility)
    }
  }, [isHome])

  if (!isHome || !visible) {
    return null
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(env(safe-area-inset-bottom),0px)]">
      <div className="pointer-events-auto border-t border-white/10 bg-ink/90 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="hidden text-sm text-white/75 sm:block">
            Free project brief · reply in 1–2 business days · no commitment
          </p>
          <p className="text-center text-xs text-white/60 sm:hidden">
            Free brief — we reply by email in 1–2 days
          </p>
          <a
            href="/#contact"
            onClick={() => void trackCtaClick(primaryCta, { href: "/#contact", placement: "sticky_bar" })}
            className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-medium text-ink transition hover:bg-white/90 sm:w-auto"
          >
            {primaryCta}
            <ArrowUpRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
      </div>
    </div>
  )
}

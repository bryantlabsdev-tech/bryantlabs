/**
 * Content-Security-Policy for the marketing site + client portal shell.
 * Applied via vercel.json (keep in sync — run `npm run sync:csp` after edits).
 *
 * Intentionally omits require-trusted-types-for / trusted-types directives so
 * third-party widgets (Cloudflare Turnstile) do not trigger TrustedScript noise.
 */

const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com"

export const CSP_DIRECTIVES = {
  "default-src": ["'self'"],
  "base-uri": ["'self'"],
  "object-src": ["'none'"],
  "frame-ancestors": ["'none'"],
  "form-action": ["'self'"],
  "script-src": ["'self'", TURNSTILE_ORIGIN],
  "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", TURNSTILE_ORIGIN],
  "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "connect-src": [
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    TURNSTILE_ORIGIN,
  ],
  "frame-src": ["'self'", TURNSTILE_ORIGIN],
  "worker-src": ["'self'", "blob:"],
  "manifest-src": ["'self'"],
  "upgrade-insecure-requests": [],
}

export function buildContentSecurityPolicy() {
  return Object.entries(CSP_DIRECTIVES)
    .map(([directive, values]) => {
      if (values.length === 0) {
        return directive
      }

      return `${directive} ${values.join(" ")}`
    })
    .join("; ")
}

export const CONTENT_SECURITY_POLICY = buildContentSecurityPolicy()

export const SECURITY_HEADERS = {
  "Content-Security-Policy": CONTENT_SECURITY_POLICY,
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
}

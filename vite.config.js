import { dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig, loadEnv } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { SECURITY_HEADERS } from "./src/config/contentSecurityPolicy.js"

const projectRoot = dirname(fileURLToPath(import.meta.url))

const TURNSTILE_SCRIPT_TAG = `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer data-bryantlabs-turnstile="true"></script>`

function injectTurnstileAssets(html, siteKey) {
  if (!siteKey) {
    return html
  }

  const preconnect = `<link rel="preconnect" href="https://challenges.cloudflare.com" crossorigin />`

  if (html.includes("challenges.cloudflare.com/turnstile")) {
    return html
  }

  return html.replace(
    "</head>",
    `    ${preconnect}\n    ${TURNSTILE_SCRIPT_TAG}\n  </head>`,
  )
}

function securityHeadersPlugin(mode) {
  return {
    name: "bryantlabs-security-headers",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (!req.url?.startsWith("/api")) {
          for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
            // Production CSP blocks Vite's inline React Refresh preamble in dev.
            if (key === "Content-Security-Policy" && mode === "development") {
              continue
            }

            res.setHeader(key, value)
          }
        }

        next()
      })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "")
  const turnstileSiteKey = env.VITE_TURNSTILE_SITE_KEY?.trim() ?? ""

  return {
    plugins: [
      react(),
      tailwindcss(),
      securityHeadersPlugin(mode),
      {
        name: "bryantlabs-turnstile-csp",
        transformIndexHtml(html) {
          return injectTurnstileAssets(html, turnstileSiteKey)
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes("node_modules")) {
              return undefined
            }

            if (id.includes("react") || id.includes("scheduler")) {
              return "vendor-react"
            }

            if (id.includes("@supabase")) {
              return "vendor-supabase"
            }

            if (id.includes("framer-motion")) {
              return "vendor-motion"
            }

            if (id.includes("lucide-react")) {
              return "vendor-icons"
            }

            return "vendor-misc"
          },
        },
      },
    },
  }
})

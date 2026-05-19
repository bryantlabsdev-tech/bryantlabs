#!/usr/bin/env node
/**
 * Syncs Content-Security-Policy from src/config/contentSecurityPolicy.js into vercel.json.
 */
import { readFileSync, writeFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { CONTENT_SECURITY_POLICY, SECURITY_HEADERS } from "../src/config/contentSecurityPolicy.js"

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const vercelPath = join(root, "vercel.json")
const vercel = JSON.parse(readFileSync(vercelPath, "utf8"))

const headerEntries = Object.entries(SECURITY_HEADERS).map(([key, value]) => ({
  key,
  value: key === "Content-Security-Policy" ? CONTENT_SECURITY_POLICY : value,
}))

const siteHeaders = {
  source: "/((?!api/).*)",
  headers: headerEntries,
}

const apiHeaders = {
  source: "/api/(.*)",
  headers: [{ key: "Cache-Control", value: "no-store" }],
}

vercel.headers = [apiHeaders, siteHeaders]

writeFileSync(vercelPath, `${JSON.stringify(vercel, null, 2)}\n`)
console.log("[sync-vercel-csp] Updated vercel.json security headers")

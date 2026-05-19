function shouldLog() {
  return process.env.WORKSPACE_ACCESS_LOG !== "false"
}

function safeMeta(meta = {}) {
  const copy = { ...meta }
  if (copy.email) {
    copy.emailDomain = String(copy.email).split("@")[1] || null
    delete copy.email
  }
  if (copy.turnstileToken) {
    copy.hasTurnstileToken = Boolean(copy.turnstileToken)
    delete copy.turnstileToken
  }
  return copy
}

export function logWorkspaceAccess(phase, meta = {}) {
  if (!shouldLog()) {
    return
  }

  console.info(
    JSON.stringify({
      source: "request-workspace-access",
      phase,
      at: new Date().toISOString(),
      ...safeMeta(meta),
    }),
  )
}

export function logWorkspaceAccessError(phase, meta = {}) {
  console.error(
    JSON.stringify({
      source: "request-workspace-access",
      phase,
      level: "error",
      at: new Date().toISOString(),
      ...safeMeta(meta),
    }),
  )
}

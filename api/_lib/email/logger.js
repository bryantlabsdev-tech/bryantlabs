function maskEmail(value) {
  const email = String(value ?? "").trim()
  const atIndex = email.indexOf("@")

  if (!email || atIndex < 1) {
    return email || null
  }

  return `${email.slice(0, 2)}***${email.slice(atIndex)}`
}

function safeMeta(meta = {}) {
  const copy = { ...meta }

  if (copy.to) {
    copy.toMasked = maskEmail(copy.to)
    delete copy.to
  }

  if (copy.replyTo) {
    copy.replyToMasked = maskEmail(copy.replyTo)
    delete copy.replyTo
  }

  return copy
}

export function logEmailEvent(phase, meta = {}) {
  console.info(
    JSON.stringify({
      source: "bryantlabs-email",
      phase,
      at: new Date().toISOString(),
      ...safeMeta(meta),
    }),
  )
}

export function logEmailError(phase, meta = {}) {
  console.error(
    JSON.stringify({
      source: "bryantlabs-email",
      phase,
      level: "error",
      at: new Date().toISOString(),
      ...safeMeta(meta),
    }),
  )
}

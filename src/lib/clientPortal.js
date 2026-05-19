export class ClientPortalError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = "ClientPortalError"
    this.status = options.status
    this.code = options.code
  }
}

export async function fetchClientPortalLead(token) {
  const safeToken = String(token ?? "").trim()

  if (!safeToken) {
    throw new ClientPortalError("Portal not available", {
      status: 404,
      code: "portal_not_available",
    })
  }

  const response = await fetch(`/api/client-portal?token=${encodeURIComponent(safeToken)}`)
  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const isTokenUnavailable = response.status === 404 || response.status === 401
    throw new ClientPortalError(payload.error ?? "Portal not available", {
      status: response.status,
      code: isTokenUnavailable ? "portal_not_available" : "portal_unavailable",
    })
  }

  return payload.lead ?? null
}

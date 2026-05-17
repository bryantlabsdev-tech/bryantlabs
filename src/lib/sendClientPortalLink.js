export class ClientPortalLinkEmailError extends Error {
  constructor(message, options = {}) {
    super(message)
    this.name = "ClientPortalLinkEmailError"
    this.status = options.status
    this.details = options.details
  }
}

export async function sendClientPortalLinkEmail({ accessToken, leadId }) {
  if (!accessToken) {
    throw new ClientPortalLinkEmailError(
      "You must be signed in to send the client portal link.",
    )
  }

  const response = await fetch("/api/send-client-portal-link", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      leadId,
    }),
  })

  const details = await response.json().catch(() => ({}))

  if (!response.ok) {
    throw new ClientPortalLinkEmailError(
      details.error ?? "The client portal email could not be sent.",
      {
        status: response.status,
        details,
      },
    )
  }

  return details
}

import { getInboxAddress } from "./send.js"
import { sendTransactionalEmail } from "./send.js"
import {
  buildIntakeClientEmail,
  buildIntakeInternalEmail,
  buildIntroLinkEmail,
  buildPortalLinkEmail,
  buildWorkspaceAccessClientEmail,
  buildWorkspaceAccessInternalEmail,
} from "./templates.js"

export async function sendIntakeEmails(payload) {
  const inbox = getInboxAddress()
  const clientTemplate = buildIntakeClientEmail(payload)
  const internalTemplate = buildIntakeInternalEmail(payload)

  const clientResult = await sendTransactionalEmail({
    to: payload.email,
    subject: clientTemplate.subject,
    html: clientTemplate.html,
    text: clientTemplate.text,
    replyTo: inbox,
    category: "intake_confirmation",
    tags: [{ name: "flow", value: "intake_client" }],
  }).catch((error) => ({ success: false, error }))

  const internalResult = await sendTransactionalEmail({
    to: inbox,
    subject: internalTemplate.subject,
    html: internalTemplate.html,
    text: internalTemplate.text,
    replyTo: payload.email,
    category: "intake_internal",
    tags: [{ name: "flow", value: "intake_internal" }],
  }).catch((error) => ({ success: false, error }))

  return {
    customerConfirmationSent: Boolean(clientResult.success),
    internalNotificationSent: Boolean(internalResult.success),
    provider: clientResult.provider || internalResult.provider || null,
    emailErrors: [clientResult.error, internalResult.error].filter(Boolean),
  }
}

export async function sendWorkspaceAccessEmails(payload) {
  const inbox = getInboxAddress()
  const clientTemplate = buildWorkspaceAccessClientEmail(payload)
  const internalTemplate = buildWorkspaceAccessInternalEmail(payload)

  const clientResult = await sendTransactionalEmail({
    to: payload.email,
    subject: clientTemplate.subject,
    html: clientTemplate.html,
    text: clientTemplate.text,
    replyTo: inbox,
    category: "workspace_access_confirmation",
    tags: [{ name: "flow", value: "workspace_access_client" }],
  }).catch((error) => ({ success: false, error }))

  const internalResult = await sendTransactionalEmail({
    to: inbox,
    subject: internalTemplate.subject,
    html: internalTemplate.html,
    text: internalTemplate.text,
    replyTo: payload.email,
    category: "workspace_access_internal",
    tags: [{ name: "flow", value: "workspace_access_internal" }],
  }).catch((error) => ({ success: false, error }))

  return {
    customerConfirmationSent: Boolean(clientResult.success),
    internalNotificationSent: Boolean(internalResult.success),
    provider: clientResult.provider || internalResult.provider || null,
    emailErrors: [clientResult.error, internalResult.error].filter(Boolean),
  }
}

export async function sendIntroLinkEmail(payload, calendlyUrl) {
  const inbox = getInboxAddress()
  const template = buildIntroLinkEmail({
    fullName: payload.fullName,
    calendlyUrl,
  })

  return sendTransactionalEmail({
    to: payload.email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    replyTo: inbox,
    category: "intro_link",
    tags: [{ name: "flow", value: "intro_link" }],
  })
}

export async function sendPortalLinkEmail({ fullName, email, portalUrl }) {
  const inbox = getInboxAddress()
  const template = buildPortalLinkEmail({ fullName, portalUrl })

  return sendTransactionalEmail({
    to: email,
    subject: template.subject,
    html: template.html,
    text: template.text,
    replyTo: inbox,
    category: "portal_link",
    tags: [{ name: "flow", value: "portal_link" }],
  })
}

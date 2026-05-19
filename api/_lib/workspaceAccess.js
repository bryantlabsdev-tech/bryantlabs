import nodemailer from "nodemailer"
import { logWorkspaceAccess, logWorkspaceAccessError } from "./workspaceAccessLog.js"

const smtpHost = "mail.privateemail.com"
const smtpPort = 587

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

function formatField(label, value) {
  const safeValue = escapeHtml(value || "Not provided")
  return `<p style="margin:0 0 12px;"><strong>${label}:</strong> ${safeValue}</p>`
}

export function readWorkspaceAccessPayload(body) {
  return {
    fullName: String(body.fullName ?? "").trim(),
    email: String(body.email ?? "").trim(),
    companyProject: String(body.companyProject ?? body.company ?? "").trim(),
    note: String(body.note ?? "").trim(),
    submittedAt: String(body.submittedAt ?? new Date().toISOString()).trim(),
    websiteUrl: String(body.website_url ?? body.websiteUrl ?? "").trim(),
    turnstileToken: String(body.turnstileToken ?? "").trim(),
    analyticsSessionId: String(body.analyticsSessionId ?? "").trim(),
    analyticsDisabled: Boolean(body.analyticsDisabled),
  }
}

export function buildWorkspaceAccessProjectSummary(payload) {
  const projectLine = payload.companyProject
    ? `Company / project: ${payload.companyProject}`
    : "Company / project: Not provided"
  const noteLine = payload.note ? `Request note:\n${payload.note}` : ""

  return ["[Client workspace access request]", projectLine, noteLine].filter(Boolean).join("\n\n")
}

/** Shape compatible with insertIntakeConsultationLead / intake email helpers. */
export function mapWorkspaceAccessToIntakePayload(payload) {
  const projectSummary = buildWorkspaceAccessProjectSummary(payload)

  return {
    fullName: payload.fullName,
    email: payload.email,
    company: payload.companyProject,
    projectSummary,
    additionalNotes: payload.note || "Workspace access link request",
    intakeStage: "workspace_access",
    intakeContext: "Workspace access link request",
    sessionId: "workspace-access",
    sessionName: "Workspace access link",
    sessionPriceCents: 0,
    sessionPriceLabel: "—",
    planningSession: "Workspace access link",
    timeline: "Active engagement",
    budgetRange: "Existing client",
    platform: "Client portal",
    audience: "Existing Bryant Labs client",
    coreFeatures: "Workspace portal access",
    referenceLinks: "",
    phone: "",
    leadStatus: "new",
    submittedAt: payload.submittedAt,
  }
}

function buildClientEmailHtml(payload) {
  const greeting = escapeHtml(payload.fullName || "there")

  return `
    <div style="font-family:Inter,Segoe UI,sans-serif;line-height:1.6;color:#111827;max-width:640px;">
      <p style="margin:0 0 16px;">Hi ${greeting},</p>
      <p style="margin:0 0 16px;">We received your Bryant Labs workspace link request.</p>
      <p style="margin:0 0 16px;">Our team will verify your project details and reply by email—usually within one business day—with your private portal link or next steps.</p>
      <p style="margin:0 0 16px;">If you are not yet an active Bryant Labs client, we will let you know how to get started.</p>
      <p style="margin:0;">— Bryant Labs</p>
    </div>
  `
}

function buildInternalEmailHtml(payload) {
  return `
    <div style="font-family:Inter,Segoe UI,sans-serif;line-height:1.6;color:#111827;max-width:720px;">
      <h1 style="margin:0 0 16px;font-size:20px;">Workspace access link requested</h1>
      ${formatField("Name", payload.fullName)}
      ${formatField("Email", payload.email)}
      ${formatField("Company / project", payload.companyProject)}
      ${formatField("Note", payload.note)}
      ${formatField("Submitted at", payload.submittedAt)}
    </div>
  `
}

function createTransport() {
  return nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  })
}

async function sendTrackedWorkspaceEmail(transporter, { type, to, mailOptions }) {
  logWorkspaceAccess("email_send_start", { type, to })

  try {
    const info = await transporter.sendMail({ ...mailOptions, to })
    logWorkspaceAccess("email_send_ok", {
      type,
      to,
      messageId: info?.messageId ?? null,
    })
    return { success: true, messageId: info?.messageId ?? null }
  } catch (error) {
    logWorkspaceAccessError("email_send_failed", {
      type,
      to,
      error: error?.message ?? String(error),
    })
    return { success: false, error: error?.message ?? String(error) }
  }
}

export async function sendWorkspaceAccessEmails(payload) {
  const emailUser = process.env.EMAIL_USER
  const emailPassword = process.env.EMAIL_PASSWORD

  if (!emailUser || !emailPassword) {
    const error = new Error("Email service is not configured.")
    error.code = "config_missing"
    throw error
  }

  const transporter = createTransport()
  const fromAddress = `Bryant Labs <${emailUser}>`

  const clientResult = await sendTrackedWorkspaceEmail(transporter, {
    type: "client_confirmation",
    to: payload.email,
    mailOptions: {
      from: fromAddress,
      replyTo: emailUser,
      subject: "Your Bryant Labs workspace link request",
      html: buildClientEmailHtml(payload),
    },
  })

  const internalResult = await sendTrackedWorkspaceEmail(transporter, {
    type: "internal_notification",
    to: emailUser,
    mailOptions: {
      from: fromAddress,
      replyTo: payload.email,
      subject: `[Workspace access] ${payload.companyProject || payload.fullName}`,
      html: buildInternalEmailHtml(payload),
    },
  })

  return {
    customerConfirmationSent: clientResult.success,
    internalNotificationSent: internalResult.success,
    emailErrors: [
      !clientResult.success ? clientResult.error : null,
      !internalResult.success ? internalResult.error : null,
    ].filter(Boolean),
  }
}

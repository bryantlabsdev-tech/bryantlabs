import nodemailer from "nodemailer"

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

export function mapWorkspaceAccessToLeadRow(payload) {
  const projectLine = payload.companyProject
    ? `Company / project: ${payload.companyProject}`
    : "Company / project: Not provided"
  const noteLine = payload.note ? `Request note:\n${payload.note}` : ""
  const projectSummary = ["[Client workspace access request]", projectLine, noteLine]
    .filter(Boolean)
    .join("\n\n")

  return {
    full_name: payload.fullName,
    email: payload.email,
    company_brand: payload.companyProject || null,
    project_summary: projectSummary,
    additional_notes: payload.note || null,
    intake_stage: "workspace_access",
    status: "new",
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

export async function sendWorkspaceAccessEmails(payload) {
  const emailUser = process.env.EMAIL_USER
  const emailPassword = process.env.EMAIL_PASSWORD

  if (!emailUser || !emailPassword) {
    throw new Error("Email service is not configured.")
  }

  const transporter = createTransport()
  const fromAddress = `Bryant Labs <${emailUser}>`

  const clientResult = await transporter.sendMail({
    from: fromAddress,
    to: payload.email,
    replyTo: emailUser,
    subject: "Your Bryant Labs workspace link request",
    html: buildClientEmailHtml(payload),
  })

  const internalResult = await transporter.sendMail({
    from: fromAddress,
    to: emailUser,
    replyTo: payload.email,
    subject: `[Workspace access] ${payload.companyProject || payload.fullName}`,
    html: buildInternalEmailHtml(payload),
  })

  return {
    customerConfirmationSent: Boolean(clientResult?.messageId),
    internalNotificationSent: Boolean(internalResult?.messageId),
  }
}

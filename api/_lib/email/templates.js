import {
  escapeHtml,
  formatFieldHtml,
  formatFieldIfHtml,
  htmlToPlainText,
  wrapTransactionalEmail,
} from "./html.js"

function paragraph(text) {
  return `<p style="margin:0 0 16px;color:#374151;">${text}</p>`
}

export function buildIntakeClientEmail(payload) {
  if (payload.previewLink) {
    const subject = "Your Bryant Labs homepage preview"
    const lines = [
      "Your free homepage preview is ready. Open the link to edit your design or copy it for later.",
      payload.launchRequested
        ? "We received your request to discuss the $500 Starter website. We’ll reply within 1–2 business days. You haven’t placed an order."
        : "Want changes? Reply to this email. The preview is free. A finished one-page Starter site is $500, payable before launch.",
      "Anyone with this link can see the business name and services in your design.",
      payload.marketingRequested ? "You requested Bryant Labs website tips and offers. Reply unsubscribe to opt out." : "",
    ].filter(Boolean)
    const bodyHtml = paragraph(lines[0]) +
      paragraph(`<a href="${escapeHtml(payload.previewLink)}">Open my preview</a>`) +
      lines.slice(1).map(paragraph).join("")
    return { subject, html: wrapTransactionalEmail({title: subject, preheader: lines[0], bodyHtml}),
      text: [lines[0], payload.previewLink, ...lines.slice(1)].join("\n\n") }
  }
  const greeting = escapeHtml(payload.fullName || "there")
  const isQuick = String(payload.intakeStage ?? "").trim() === "quick"

  const followUp = isQuick
    ? "If we need more detail for a useful estimate, we will ask a few targeted questions before suggesting paid discovery."
    : "Paid planning sessions are scheduled only after intake review. Session fees are credited toward your project kickoff deposit when you move forward."

  const bodyHtml = [
    paragraph(`Hi ${greeting},`),
    paragraph("Thank you for sending your project brief to Bryant Labs."),
    paragraph(
      "Our team will review what you shared and follow up by email with next steps. We typically respond within one to two business days.",
    ),
    paragraph(
      "If your project looks like a fit, we may suggest a short complimentary intro call when it helps align scope and sequencing.",
    ),
    paragraph(followUp),
    paragraph(
      "Development does not begin until proposal, milestones, and kickoff deposit are approved.",
    ),
    paragraph("— Bryant Labs"),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "We received your project brief",
    title: "Brief received",
    bodyHtml,
  })

  return {
    subject:
      isQuick ? "Your Bryant Labs brief was received" : "Your Bryant Labs project intake was received",
    html,
    text: htmlToPlainText(html),
  }
}

export function buildIntakeInternalEmail(payload) {
  const bodyHtml = [
    formatFieldIfHtml("Intake stage", payload.intakeStage),
    formatFieldIfHtml("Engagement shape", payload.intakeContext),
    formatFieldHtml("Name", payload.fullName),
    formatFieldHtml("Email", payload.email),
    formatFieldIfHtml("Phone", payload.phone),
    formatFieldHtml("Preferred next step", payload.planningSession),
    formatFieldHtml("Project summary", payload.projectSummary),
    formatFieldHtml("Platform", payload.platform),
    formatFieldHtml("Budget range", payload.budgetRange),
    formatFieldHtml("Timeline", payload.timeline),
    formatFieldHtml("Company or brand", payload.company),
    formatFieldHtml("Audience", payload.audience),
    formatFieldHtml("Core features", payload.coreFeatures),
    formatFieldIfHtml("Reference links", payload.referenceLinks),
    formatFieldIfHtml("Additional notes", payload.additionalNotes),
    formatFieldHtml("Submitted at", payload.submittedAt),
    formatFieldHtml("Lead status", payload.leadStatus || "new"),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "New intake submitted",
    title: "New intake submitted",
    bodyHtml,
    footerNote: "Internal notification · Bryant Labs",
  })

  return {
    subject: "New Bryant Labs intake submitted",
    html,
    text: htmlToPlainText(html),
  }
}

export function buildWorkspaceAccessClientEmail(payload) {
  const greeting = escapeHtml(payload.fullName || "there")

  const bodyHtml = [
    paragraph(`Hi ${greeting},`),
    paragraph("We received your Bryant Labs workspace link request."),
    paragraph(
      "Our team will verify your project details and reply by email—usually within one business day—with your private portal link or next steps.",
    ),
    paragraph(
      "If you are not yet an active Bryant Labs client, we will let you know how to get started.",
    ),
    paragraph("— Bryant Labs"),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "Workspace link request received",
    title: "Workspace link request",
    bodyHtml,
  })

  return {
    subject: "Your Bryant Labs workspace link request",
    html,
    text: htmlToPlainText(html),
  }
}

export function buildWorkspaceAccessInternalEmail(payload) {
  const bodyHtml = [
    formatFieldHtml("Name", payload.fullName),
    formatFieldHtml("Email", payload.email),
    formatFieldHtml("Company / project", payload.companyProject),
    formatFieldIfHtml("Note", payload.note),
    formatFieldHtml("Submitted at", payload.submittedAt),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "Workspace access requested",
    title: "Workspace access requested",
    bodyHtml,
    footerNote: "Internal notification · Bryant Labs",
  })

  return {
    subject: `[Workspace access] ${payload.companyProject || payload.fullName}`,
    html,
    text: htmlToPlainText(html),
  }
}

export function buildIntroLinkEmail({ fullName, calendlyUrl }) {
  const greeting = escapeHtml(fullName || "there")
  const safeUrl = escapeHtml(calendlyUrl)

  const bodyHtml = [
    paragraph(`Hi ${greeting},`),
    paragraph("Thank you for sharing your project details with Bryant Labs."),
    paragraph(
      "We reviewed your intake and would like to schedule a short complimentary intro call to better understand your goals, timeline, and next steps.",
    ),
    paragraph(`You can choose a time here:<br><a href="${safeUrl}" style="color:#2563eb;">${safeUrl}</a>`),
    paragraph(
      "This intro call is free and focused on fit, scope, and next steps. If deeper planning is needed, we will recommend a paid discovery or strategy session.",
    ),
    paragraph("— Bryant Labs"),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "Schedule your Bryant Labs intro call",
    title: "Schedule your intro call",
    bodyHtml,
  })

  return {
    subject: "Schedule your Bryant Labs intro call",
    html,
    text: htmlToPlainText(html),
  }
}

export function buildPortalLinkEmail({ fullName, portalUrl }) {
  const greeting = escapeHtml(fullName || "there")
  const safeUrl = escapeHtml(portalUrl)

  const bodyHtml = [
    paragraph(`Hi ${greeting},`),
    paragraph("Your Bryant Labs workspace is now available."),
    paragraph(`Use your secure portal link:<br><a href="${safeUrl}" style="color:#2563eb;">${safeUrl}</a>`),
    paragraph(
      "Inside your workspace you can review project updates, milestone progress, payment tracking, and next actions as we coordinate delivery.",
    ),
    paragraph("If you need support or onboarding help, reply to this email and our team will assist."),
    paragraph("— Bryant Labs"),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "Your Bryant Labs workspace is ready",
    title: "Your workspace is ready",
    bodyHtml,
  })

  return {
    subject: "Your Bryant Labs client workspace",
    html,
    text: htmlToPlainText(html),
  }
}

export function buildTestEmail({ recipientEmail, provider }) {
  const bodyHtml = [
    paragraph("This is a Bryant Labs transactional email test."),
    paragraph(`Provider: ${escapeHtml(provider)}`),
    paragraph(`Recipient: ${escapeHtml(recipientEmail)}`),
    paragraph(`Sent at: ${escapeHtml(new Date().toISOString())}`),
    paragraph("If you received this message, outbound email configuration is working."),
  ].join("")

  const html = wrapTransactionalEmail({
    preheader: "Bryant Labs email test",
    title: "Email infrastructure test",
    bodyHtml,
  })

  return {
    subject: "Bryant Labs email test",
    html,
    text: htmlToPlainText(html),
  }
}

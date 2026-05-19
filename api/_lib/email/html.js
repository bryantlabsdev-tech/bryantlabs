const SITE_URL = "https://bryantlabs.dev"

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
}

export function htmlToPlainText(html) {
  return String(html ?? "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<li>/gi, "- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export function formatFieldHtml(label, value) {
  const safeValue = escapeHtml(value || "Not provided")
  return `<p style="margin:0 0 12px;color:#374151;"><strong style="color:#111827;">${escapeHtml(label)}:</strong> ${safeValue}</p>`
}

export function formatFieldIfHtml(label, value) {
  const trimmed = String(value ?? "").trim()
  return trimmed ? formatFieldHtml(label, trimmed) : ""
}

export function wrapTransactionalEmail({ preheader, title, bodyHtml, footerNote }) {
  const safePreheader = escapeHtml(preheader || title || "Bryant Labs")
  const safeTitle = escapeHtml(title || "Bryant Labs")
  const safeFooter = escapeHtml(footerNote || "Bryant Labs · Custom software studio")

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f5f7;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${safePreheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f4f5f7;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
          <tr>
            <td style="padding:24px 28px 8px;border-bottom:1px solid #f3f4f6;">
              <p style="margin:0;font-size:13px;letter-spacing:0.12em;text-transform:uppercase;color:#6b7280;">Bryant Labs</p>
              <p style="margin:6px 0 0;font-size:20px;font-weight:600;color:#111827;">${safeTitle}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;color:#374151;font-size:15px;line-height:1.65;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px 24px;border-top:1px solid #f3f4f6;color:#6b7280;font-size:12px;line-height:1.5;">
              <p style="margin:0 0 8px;">${safeFooter}</p>
              <p style="margin:0;"><a href="${SITE_URL}" style="color:#2563eb;text-decoration:none;">bryantlabs.dev</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

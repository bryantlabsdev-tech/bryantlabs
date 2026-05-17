export function getServerAdminEmail() {
  return String(
    process.env.ADMIN_EMAIL ??
      process.env.APPROVED_ADMIN_EMAIL ??
      process.env.VITE_ADMIN_EMAIL ??
      "",
  )
    .trim()
    .toLowerCase()
}

export function isServerApprovedAdminEmail(email) {
  const approvedEmail = getServerAdminEmail()

  if (!approvedEmail || !email) {
    return false
  }

  return String(email).trim().toLowerCase() === approvedEmail
}

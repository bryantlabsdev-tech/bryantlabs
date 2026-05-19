export { getEmailConfig, getEmailStatusForHealth, formatFromAddress } from "./config.js"
export { sendTransactionalEmail, verifyEmailTransport, getInboxAddress } from "./send.js"
export {
  buildIntakeClientEmail,
  buildIntakeInternalEmail,
  buildWorkspaceAccessClientEmail,
  buildWorkspaceAccessInternalEmail,
  buildIntroLinkEmail,
  buildPortalLinkEmail,
  buildTestEmail,
} from "./templates.js"

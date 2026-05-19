import { normalizeMilestoneStatus } from "../../lib/milestonePayments"

export function isMilestoneWaitingOnClient(status) {
  return ["awaiting_client_review", "payment_requested"].includes(normalizeMilestoneStatus(status))
}

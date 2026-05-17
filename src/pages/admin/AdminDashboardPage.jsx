import { useState } from "react"
import AdminAnalytics from "../../components/admin/AdminAnalytics"
import AdminOps from "../../components/admin/AdminOps"
import AdminToast from "../../components/admin/AdminToast"
import ConfirmDialog from "../../components/admin/ConfirmDialog"
import LeadDetailDrawer from "../../components/admin/LeadDetailDrawer"
import LeadMetrics from "../../components/admin/LeadMetrics"
import LeadsEmptyState from "../../components/admin/LeadsEmptyState"
import LeadsTable from "../../components/admin/LeadsTable"
import Button from "../../components/ui/Button"
import GlassCard from "../../components/ui/GlassCard"
import { canResetSiteAnalytics } from "../../config/admin"
import { useAdminAuth } from "../../hooks/useAdminAuth"
import { useAppErrors } from "../../hooks/useAppErrors"
import { useConsultationLeads } from "../../hooks/useConsultationLeads"
import { usePageMeta } from "../../hooks/usePageMeta"
import { useSiteAnalytics } from "../../hooks/useSiteAnalytics"
import { trackIntroLinkSent, trackLeadStatusUpdated } from "../../lib/analytics"
import { calculateDepositAmount, toNumberOrNull } from "../../lib/milestonePayments"
import { sendClientPortalLinkEmail } from "../../lib/sendClientPortalLink"
import { sendIntroLinkEmail } from "../../lib/sendIntroLinkEmail"

const dashboardTabs = [
  { id: "leads", label: "Leads" },
  { id: "analytics", label: "Analytics" },
  { id: "ops", label: "Ops" },
]

function generatePortalToken(length = 32) {
  const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
  const tokenLength = Math.max(24, Number(length) || 32)

  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(tokenLength)
    crypto.getRandomValues(bytes)
    return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("")
  }

  return Array.from({ length: tokenLength }, () =>
    alphabet[Math.floor(Math.random() * alphabet.length)],
  ).join("")
}

export default function AdminDashboardPage() {
  usePageMeta({
    title: "Admin Dashboard | Bryant Labs",
    description: "Private Bryant Labs admin dashboard.",
    path: "/admin",
    robots: "noindex, nofollow",
  })

  const { session, userEmail, signOut } = useAdminAuth()
  const {
    leads,
    loading,
    loadingMore,
    hasMore,
    error,
    reloadLeads,
    loadMoreLeads,
    updateLeadStatus,
    updateLeadNotes,
    markIntroLinkScheduled,
    updateFollowUp,
    updateLeadPortal,
  } = useConsultationLeads()
  const {
    summary,
    loading: analyticsLoading,
    error: analyticsError,
    reloadAnalytics,
    resetAnalytics,
  } = useSiteAnalytics()
  const {
    errors: appErrors,
    unresolvedCount,
    loading: opsLoading,
    error: opsError,
    resolvingErrorId,
    reloadErrors,
    resolveError,
    formatErrorTime,
  } = useAppErrors()
  const [activeTab, setActiveTab] = useState("leads")
  const [selectedLead, setSelectedLead] = useState(null)
  const [updatingLeadId, setUpdatingLeadId] = useState(null)
  const [savingNotesLeadId, setSavingNotesLeadId] = useState(null)
  const [sendingIntroLinkLeadId, setSendingIntroLinkLeadId] = useState(null)
  const [sendingPortalLinkLeadId, setSendingPortalLinkLeadId] = useState(null)
  const [savingFollowUpLeadId, setSavingFollowUpLeadId] = useState(null)
  const [savingPortalLeadId, setSavingPortalLeadId] = useState(null)
  const [enablingPortalLeadId, setEnablingPortalLeadId] = useState(null)
  const [statusError, setStatusError] = useState("")
  const [signingOut, setSigningOut] = useState(false)
  const [showResetAnalyticsConfirm, setShowResetAnalyticsConfirm] = useState(false)
  const [resettingAnalytics, setResettingAnalytics] = useState(false)
  const [analyticsToastMessage, setAnalyticsToastMessage] = useState("")
  const [errorToastMessage, setErrorToastMessage] = useState("")
  const [analyticsResetError, setAnalyticsResetError] = useState("")
  const showResetAnalyticsAction =
    activeTab === "analytics" && canResetSiteAnalytics(userEmail)

  const handleStatusChange = async (lead, nextStatus) => {
    if (lead.status === nextStatus) {
      return
    }

    setUpdatingLeadId(lead.id)
    setStatusError("")

    try {
      const updatedLead = await updateLeadStatus(lead.id, nextStatus)
      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )
      void trackLeadStatusUpdated(
        {
          lead_id: lead.id,
          previous_status: lead.status,
          next_status: nextStatus,
        },
        session?.user,
      )
    } catch (updateError) {
      setStatusError(
        updateError?.message ?? "We could not update this lead status.",
      )
    } finally {
      setUpdatingLeadId(null)
    }
  }

  const handleSaveNotes = async (lead, adminNotes) => {
    setSavingNotesLeadId(lead.id)

    try {
      const updatedLead = await updateLeadNotes(lead.id, adminNotes)
      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )
    } finally {
      setSavingNotesLeadId(null)
    }
  }

  const handleSaveFollowUp = async (lead, { nextFollowUpDate, followUpNote }) => {
    setSavingFollowUpLeadId(lead.id)

    try {
      const updatedLead = await updateFollowUp(lead.id, {
        nextFollowUpDate,
        followUpNote,
      })
      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )
    } finally {
      setSavingFollowUpLeadId(null)
    }
  }

  const handleSendIntroLink = async (lead) => {
    const accessToken = session?.access_token

    if (!accessToken) {
      throw new Error("You must be signed in to send intro links.")
    }

    if (!lead.email) {
      throw new Error("This lead does not have an email address.")
    }

    setSendingIntroLinkLeadId(lead.id)

    try {
      await sendIntroLinkEmail({
        accessToken,
        leadId: lead.id,
        fullName: lead.full_name,
        email: lead.email,
      })

      const updatedLead = await markIntroLinkScheduled(lead.id)
      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )
      void trackIntroLinkSent({ lead_id: lead.id }, session?.user)
    } finally {
      setSendingIntroLinkLeadId(null)
    }
  }

  const handleSendClientPortalLink = async (lead) => {
    const accessToken = session?.access_token

    if (!accessToken) {
      throw new Error("You must be signed in to send portal links.")
    }

    if (sendingPortalLinkLeadId === lead.id) {
      return lead
    }

    setSendingPortalLinkLeadId(lead.id)

    try {
      const result = await sendClientPortalLinkEmail({
        accessToken,
        leadId: lead.id,
      })

      const portalToken = String(result?.portalToken ?? "").trim()
      const portalUrl = String(result?.portalUrl ?? "").trim()

      const updatedLead = await updateLeadPortal(
        lead.id,
        {
          portal_enabled: true,
          portal_token: portalToken || lead.portal_token || null,
          updated_at: new Date().toISOString(),
        },
        null,
      )

      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )

      setAnalyticsToastMessage(
        portalUrl
          ? "Client portal link sent successfully."
          : "Client portal email sent successfully.",
      )
      return updatedLead
    } catch (error) {
      setErrorToastMessage(error?.message ?? "Could not send client portal link.")
      throw error
    } finally {
      setSendingPortalLinkLeadId(null)
    }
  }

  const handleSavePortal = async (lead, updates) => {
    setSavingPortalLeadId(lead.id)

    try {
      const totalProjectAmount = toNumberOrNull(updates.totalProjectAmount)
      const depositPercent = toNumberOrNull(updates.depositPercent) ?? 25
      const amountPaid = toNumberOrNull(updates.amountPaid) ?? 0
      const depositAmount = calculateDepositAmount(totalProjectAmount, depositPercent)

      const updatedLead = await updateLeadPortal(
        lead.id,
        {
          portal_enabled: Boolean(updates.portalEnabled),
          portal_token: updates.portalToken || null,
          project_status: updates.projectStatus || null,
          next_step: updates.nextStep || null,
          payment_status: updates.paymentStatus || null,
          total_project_amount: totalProjectAmount,
          deposit_percent: depositPercent,
          deposit_amount: depositAmount,
          amount_paid: amountPaid,
          deposit_status: updates.depositStatus || "pending",
          deposit_paid_at: updates.depositPaidAt || null,
          current_milestone: updates.currentMilestone || null,
          milestone_payment_status: updates.milestonePaymentStatus || null,
          milestone_notes: updates.milestoneNotes || null,
          milestones: updates.milestones ?? [],
        },
        "Client portal fields updated",
      )

      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )
    } finally {
      setSavingPortalLeadId(null)
    }
  }

  const handleEnableClientPortal = async (lead) => {
    setEnablingPortalLeadId(lead.id)

    try {
      const updatedLead = await updateLeadPortal(
        lead.id,
        {
          portal_enabled: true,
          portal_token: lead.portal_token || generatePortalToken(),
        },
        "Client portal enabled",
      )

      setSelectedLead((current) =>
        current?.id === updatedLead.id ? updatedLead : current,
      )

      return updatedLead
    } finally {
      setEnablingPortalLeadId(null)
    }
  }

  const handleSignOut = async () => {
    setSigningOut(true)

    try {
      await signOut()
    } finally {
      setSigningOut(false)
    }
  }

  const handleRefresh = () => {
    if (activeTab === "analytics") {
      reloadAnalytics()
      return
    }

    if (activeTab === "ops") {
      reloadErrors()
      return
    }

    reloadLeads()
  }

  const handleConfirmResetAnalytics = async () => {
    setResettingAnalytics(true)
    setAnalyticsResetError("")

    try {
      await resetAnalytics()
      setShowResetAnalyticsConfirm(false)
      setAnalyticsToastMessage("Analytics reset successfully")
    } catch (resetError) {
      setAnalyticsResetError(
        resetError?.message ?? "We could not reset analytics right now.",
      )
    } finally {
      setResettingAnalytics(false)
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.24em] text-cyan/80">
            Bryant Labs Admin
          </p>
          <h1 className="mt-3 text-3xl font-semibold text-gradient sm:text-4xl">
            {activeTab === "analytics"
              ? "Studio overview"
              : activeTab === "ops"
                ? "System operations"
                : "Consultation leads"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            {activeTab === "analytics"
              ? "Marketing & intake funnel — readable at a glance."
              : activeTab === "ops"
                ? "Monitor recent API failures, email issues, and configuration problems without exposing secrets."
                : "Track intake submissions, update pipeline status, and keep private follow-up notes in one place."}
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
          <GlassCard hover={false} className="w-full px-4 py-3 text-sm text-white/80 sm:w-auto">
            Signed in as{" "}
            <span className="break-all text-white sm:break-normal">{userEmail}</span>
          </GlassCard>
          <Button
            variant="secondary"
            onClick={handleRefresh}
            disabled={
              activeTab === "analytics"
                ? analyticsLoading
                : activeTab === "ops"
                  ? opsLoading
                  : loading
            }
            className="w-full sm:w-auto"
          >
            Refresh
          </Button>
          {showResetAnalyticsAction ? (
            <Button
              variant="secondary"
              onClick={() => {
                setAnalyticsResetError("")
                setShowResetAnalyticsConfirm(true)
              }}
              disabled={analyticsLoading || resettingAnalytics}
              className="w-full sm:w-auto"
            >
              Reset Analytics
            </Button>
          ) : null}
          <Button
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full sm:w-auto"
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </Button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {dashboardTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-11 rounded-full px-4 py-2 text-sm font-medium transition ${
              activeTab === tab.id
                ? "bg-white text-ink"
                : "border border-white/10 bg-white/[0.04] text-white/75 hover:border-white/20 hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "analytics" ? (
        <div className="mt-8">
          {analyticsResetError ? (
            <p
              className="mb-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
              role="alert"
            >
              {analyticsResetError}
            </p>
          ) : null}
          <AdminAnalytics
            summary={summary}
            loading={analyticsLoading}
            error={analyticsError}
            leadsCaptured={leads.length}
          />
        </div>
      ) : activeTab === "ops" ? (
        <div className="mt-8">
          <AdminOps
            errors={appErrors}
            unresolvedCount={unresolvedCount}
            loading={opsLoading}
            error={opsError}
            resolvingErrorId={resolvingErrorId}
            onResolveError={resolveError}
            formatErrorTime={formatErrorTime}
          />
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {!loading ? <LeadMetrics leads={leads} /> : null}

          {error ? (
            <p
              className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          {statusError ? (
            <p
              className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100"
              role="alert"
            >
              {statusError}
            </p>
          ) : null}

          {loading ? (
            <GlassCard hover={false} className="px-6 py-16 text-center text-sm text-muted">
              Loading leads…
            </GlassCard>
          ) : leads.length === 0 ? (
            <LeadsEmptyState />
          ) : (
            <LeadsTable
              leads={leads}
              hasMore={hasMore}
              loadingMore={loadingMore}
              onLoadMore={loadMoreLeads}
              updatingLeadId={updatingLeadId}
              onLeadSelect={setSelectedLead}
              onStatusChange={handleStatusChange}
            />
          )}
        </div>
      )}

      <LeadDetailDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onStatusChange={handleStatusChange}
        onSaveNotes={handleSaveNotes}
        onSaveFollowUp={handleSaveFollowUp}
        onSendIntroLink={handleSendIntroLink}
        onSendClientPortalLink={handleSendClientPortalLink}
        onSavePortal={handleSavePortal}
        onEnableClientPortal={handleEnableClientPortal}
        updatingStatus={updatingLeadId === selectedLead?.id}
        savingNotes={savingNotesLeadId === selectedLead?.id}
        savingFollowUp={savingFollowUpLeadId === selectedLead?.id}
        sendingIntroLink={sendingIntroLinkLeadId === selectedLead?.id}
        sendingClientPortalLink={sendingPortalLinkLeadId === selectedLead?.id}
        savingPortal={savingPortalLeadId === selectedLead?.id}
        enablingPortal={enablingPortalLeadId === selectedLead?.id}
      />

      <ConfirmDialog
        open={showResetAnalyticsConfirm}
        title="Reset analytics"
        description="Are you sure? This permanently deletes analytics data."
        confirmLabel="Reset analytics"
        loading={resettingAnalytics}
        onCancel={() => {
          if (!resettingAnalytics) {
            setShowResetAnalyticsConfirm(false)
          }
        }}
        onConfirm={handleConfirmResetAnalytics}
      />

      <AdminToast
        message={analyticsToastMessage}
        onDismiss={() => setAnalyticsToastMessage("")}
      />
      <AdminToast
        message={errorToastMessage}
        variant="error"
        onDismiss={() => setErrorToastMessage("")}
      />
    </div>
  )
}

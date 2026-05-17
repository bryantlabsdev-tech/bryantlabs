import { useCallback, useEffect, useState } from "react"
import { getSupabaseClient } from "../lib/supabaseClient"

let hasLoggedLeadActivitiesSchemaIssue = false

function isLeadActivitiesSchemaIssue(error) {
  const message = String(error?.message ?? "").toLowerCase()
  const details = String(error?.details ?? "").toLowerCase()
  const code = String(error?.code ?? "").toUpperCase()
  const combined = `${message} ${details}`

  return (
    combined.includes("lead_activities") &&
    (combined.includes("does not exist") ||
      combined.includes("schema cache") ||
      combined.includes("could not find") ||
      code === "PGRST205" ||
      code === "42P01")
  )
}

function isLeadActivitiesRlsIssue(error) {
  const message = String(error?.message ?? "").toLowerCase()
  const details = String(error?.details ?? "").toLowerCase()
  return (
    message.includes("row-level security") ||
    details.includes("row-level security") ||
    message.includes("permission denied")
  )
}

function logLeadActivitiesDiagnosis(error) {
  if (hasLoggedLeadActivitiesSchemaIssue) {
    return
  }

  hasLoggedLeadActivitiesSchemaIssue = true
  console.error("[Bryant Labs] lead_activities query failed diagnostics", {
    error,
    checks: [
      "Confirm public.lead_activities table exists",
      "Run supabase/lead_activities.sql migration in production",
      "Confirm PostgREST schema cache has refreshed",
      "Confirm RLS policy public.is_approved_bryantlabs_admin() allows admin reads",
      "Confirm query uses exact table name: lead_activities",
    ],
  })
}

export function useLeadActivities(leadId, syncKey) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [schemaUnavailable, setSchemaUnavailable] = useState(false)

  const load = useCallback(async () => {
    if (!leadId || schemaUnavailable) {
      setItems([])
      return
    }

    setLoading(true)

    try {
      const supabase = getSupabaseClient()
      const { data, error } = await supabase
        .from("lead_activities")
        .select("id, created_at, event_type, summary, metadata")
        .eq("lead_id", leadId)
        .order("created_at", { ascending: false })
        .limit(50)

      if (error) {
        throw error
      }

      setItems(data ?? [])
    } catch (error) {
      if (isLeadActivitiesSchemaIssue(error)) {
        logLeadActivitiesDiagnosis(error)
        setSchemaUnavailable(true)
      } else if (isLeadActivitiesRlsIssue(error)) {
        console.error("[Bryant Labs] lead_activities read blocked by RLS/policies", {
          error,
        })
      }
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [leadId, schemaUnavailable])

  useEffect(() => {
    queueMicrotask(() => {
      void load()
    })
  }, [load, syncKey])

  return {
    items,
    loading,
    schemaUnavailable,
    reloadActivities: load,
  }
}

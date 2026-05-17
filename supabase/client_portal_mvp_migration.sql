-- Bryant Labs client portal MVP migration
-- Idempotent and safe for repeated runs.

begin;

alter table public.consultation_leads
  add column if not exists portal_token text;

alter table public.consultation_leads
  add column if not exists portal_enabled boolean not null default false;

alter table public.consultation_leads
  add column if not exists project_status text not null default 'intake_received';

alter table public.consultation_leads
  add column if not exists next_step text;

alter table public.consultation_leads
  add column if not exists proposal_amount numeric;

alter table public.consultation_leads
  add column if not exists proposal_notes text;

alter table public.consultation_leads
  add column if not exists payment_status text not null default 'pending';

create unique index if not exists consultation_leads_portal_token_unique_idx
  on public.consultation_leads (portal_token)
  where portal_token is not null;

comment on column public.consultation_leads.portal_token is
  'Secure token used for client portal lookup.';
comment on column public.consultation_leads.portal_enabled is
  'Whether the client-facing portal is enabled for this lead.';
comment on column public.consultation_leads.project_status is
  'Client-facing project status value shown in portal.';
comment on column public.consultation_leads.next_step is
  'Client-facing next action guidance shown in portal.';
comment on column public.consultation_leads.proposal_amount is
  'Proposed project estimate amount for client portal display.';
comment on column public.consultation_leads.proposal_notes is
  'Client-facing proposal/estimate notes.';
comment on column public.consultation_leads.payment_status is
  'Client-facing payment status value shown in portal.';

commit;

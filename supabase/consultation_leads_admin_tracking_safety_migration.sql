-- Bryant Labs admin tracking safety migration for consultation_leads
-- Idempotent: safe to run multiple times in production.
-- Purpose: ensure admin dashboard + intro link + follow-up flows have required columns.

begin;

alter table public.consultation_leads
  add column if not exists admin_notes text;

alter table public.consultation_leads
  add column if not exists last_contacted_at timestamptz;

alter table public.consultation_leads
  add column if not exists next_follow_up_at timestamptz;

alter table public.consultation_leads
  add column if not exists follow_up_note text;

alter table public.consultation_leads
  add column if not exists intro_link_sent_at timestamptz;

alter table public.consultation_leads
  add column if not exists updated_at timestamptz not null default now();

comment on column public.consultation_leads.admin_notes is
  'Private admin-only notes captured in CRM drawer.';
comment on column public.consultation_leads.last_contacted_at is
  'Last outbound or operational touch timestamp.';
comment on column public.consultation_leads.next_follow_up_at is
  'Optional follow-up reminder timestamp.';
comment on column public.consultation_leads.follow_up_note is
  'Optional short note paired with follow-up date.';
comment on column public.consultation_leads.intro_link_sent_at is
  'Set when intro scheduling link is sent from admin dashboard.';
comment on column public.consultation_leads.updated_at is
  'Last row update timestamp for CRM operations.';

commit;


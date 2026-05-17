-- Bryant Labs client portal milestone-delivery + payment tracking
-- Idempotent, safe for repeated runs.

begin;

alter table public.consultation_leads
  add column if not exists total_project_amount numeric;

alter table public.consultation_leads
  add column if not exists deposit_percent numeric not null default 25;

alter table public.consultation_leads
  add column if not exists deposit_amount numeric;

alter table public.consultation_leads
  add column if not exists amount_paid numeric not null default 0;

alter table public.consultation_leads
  add column if not exists current_milestone text;

alter table public.consultation_leads
  add column if not exists milestone_payment_status text not null default 'pending';

alter table public.consultation_leads
  add column if not exists milestone_notes text;

alter table public.consultation_leads
  add column if not exists milestones jsonb not null default '[]'::jsonb;

comment on column public.consultation_leads.total_project_amount is
  'Total project investment amount for milestone-based delivery.';
comment on column public.consultation_leads.deposit_percent is
  'Required start deposit percent (default 25).';
comment on column public.consultation_leads.deposit_amount is
  'Computed start deposit amount based on total project amount and deposit_percent.';
comment on column public.consultation_leads.amount_paid is
  'Amount already paid against total project amount.';
comment on column public.consultation_leads.current_milestone is
  'Current delivery phase title shown to client.';
comment on column public.consultation_leads.milestone_payment_status is
  'Payment status for the active milestone.';
comment on column public.consultation_leads.milestone_notes is
  'Client-facing notes for milestone delivery and billing.';
comment on column public.consultation_leads.milestones is
  'JSON milestone list: title, description, amount, status (pending|due|paid|completed).';

commit;

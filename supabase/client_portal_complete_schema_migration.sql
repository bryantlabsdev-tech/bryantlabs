-- Bryant Labs complete client portal schema hardening
-- Production-safe: additive, idempotent, no destructive changes.

begin;

-- Core portal access columns
alter table public.consultation_leads
  add column if not exists portal_token text;

alter table public.consultation_leads
  add column if not exists portal_enabled boolean not null default false;

alter table public.consultation_leads
  add column if not exists portal_expires_at timestamptz;

-- Portal-facing project status and guidance
alter table public.consultation_leads
  add column if not exists project_status text not null default 'intake_received';

alter table public.consultation_leads
  add column if not exists next_step text;

-- Legacy proposal fields still referenced by older flows
alter table public.consultation_leads
  add column if not exists proposal_amount numeric;

alter table public.consultation_leads
  add column if not exists proposal_notes text;

alter table public.consultation_leads
  add column if not exists payment_status text not null default 'pending';

-- Milestone-based payment model
alter table public.consultation_leads
  add column if not exists total_project_amount numeric;

alter table public.consultation_leads
  add column if not exists deposit_percent numeric not null default 25;

alter table public.consultation_leads
  add column if not exists deposit_amount numeric;

alter table public.consultation_leads
  add column if not exists deposit_status text not null default 'pending';

alter table public.consultation_leads
  add column if not exists deposit_paid_at timestamptz;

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

-- Normalize null milestone payloads from partial legacy records.
update public.consultation_leads
set milestones = '[]'::jsonb
where milestones is null;

-- Constraints (guarded for idempotency)
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultation_leads_deposit_status_chk'
  ) then
    alter table public.consultation_leads
      add constraint consultation_leads_deposit_status_chk
      check (deposit_status in ('pending', 'due', 'paid'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultation_leads_milestone_payment_status_chk'
  ) then
    alter table public.consultation_leads
      add constraint consultation_leads_milestone_payment_status_chk
      check (milestone_payment_status in ('pending', 'due', 'paid', 'completed'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultation_leads_total_project_amount_positive_chk'
  ) then
    alter table public.consultation_leads
      add constraint consultation_leads_total_project_amount_positive_chk
      check (total_project_amount is null or total_project_amount > 0);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultation_leads_deposit_percent_range_chk'
  ) then
    alter table public.consultation_leads
      add constraint consultation_leads_deposit_percent_range_chk
      check (deposit_percent >= 0 and deposit_percent <= 100);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultation_leads_amount_paid_nonnegative_chk'
  ) then
    alter table public.consultation_leads
      add constraint consultation_leads_amount_paid_nonnegative_chk
      check (amount_paid >= 0);
  end if;
end $$;

-- Useful indexes
create unique index if not exists consultation_leads_portal_token_unique_idx
  on public.consultation_leads (portal_token)
  where portal_token is not null;

create index if not exists consultation_leads_portal_enabled_idx
  on public.consultation_leads (portal_enabled);

create index if not exists consultation_leads_deposit_status_idx
  on public.consultation_leads (deposit_status);

create index if not exists consultation_leads_milestone_payment_status_idx
  on public.consultation_leads (milestone_payment_status);

create index if not exists consultation_leads_portal_expires_at_idx
  on public.consultation_leads (portal_expires_at);

-- Optional generated remaining balance (safe if absent)
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'consultation_leads'
      and column_name = 'remaining_balance'
  ) then
    execute '
      alter table public.consultation_leads
      add column remaining_balance numeric
      generated always as (
        greatest(coalesce(total_project_amount, 0) - coalesce(amount_paid, 0), 0)
      ) stored
    ';
  end if;
end $$;

commit;

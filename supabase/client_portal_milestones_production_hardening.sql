-- Bryant Labs milestone payment hardening (production-safe)
-- Idempotent, additive only, no destructive changes.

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

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'consultation_leads_milestone_payment_status_chk'
  ) then
    alter table public.consultation_leads
      add constraint consultation_leads_milestone_payment_status_chk
      check (
        milestone_payment_status in ('pending', 'due', 'paid', 'completed')
      );
  end if;
end $$;

create index if not exists consultation_leads_milestone_payment_status_idx
  on public.consultation_leads (milestone_payment_status);

create index if not exists consultation_leads_remaining_balance_idx
  on public.consultation_leads (remaining_balance);

comment on column public.consultation_leads.remaining_balance is
  'Generated remaining balance: total_project_amount - amount_paid (never below zero).';

commit;

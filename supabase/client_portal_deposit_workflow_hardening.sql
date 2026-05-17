-- Bryant Labs deposit workflow hardening
-- Idempotent and non-destructive.

begin;

alter table public.consultation_leads
  add column if not exists deposit_status text not null default 'pending';

alter table public.consultation_leads
  add column if not exists deposit_paid_at timestamptz;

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

create index if not exists consultation_leads_deposit_status_idx
  on public.consultation_leads (deposit_status);

comment on column public.consultation_leads.deposit_status is
  'Deposit workflow status: pending, due, or paid.';
comment on column public.consultation_leads.deposit_paid_at is
  'Timestamp when start deposit is confirmed paid.';

commit;

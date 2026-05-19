-- Bryant Labs milestone workflow productionization
-- Enforces lifecycle transitions server-side and logs milestone status changes.
-- Safe, additive, and idempotent.

begin;

create table if not exists public.lead_milestone_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  lead_id uuid not null references public.consultation_leads(id) on delete cascade,
  milestone_id text not null,
  previous_status text,
  next_status text not null,
  actor_email text,
  metadata jsonb not null default '{}'::jsonb
);

create index if not exists lead_milestone_events_lead_created_idx
  on public.lead_milestone_events (lead_id, created_at desc);

create index if not exists lead_milestone_events_milestone_idx
  on public.lead_milestone_events (lead_id, milestone_id);

create or replace function public.canonical_milestone_status(raw_status text)
returns text
language plpgsql
immutable
as $$
declare
  value text := lower(coalesce(trim(raw_status), 'draft'));
begin
  if value = 'pending' then
    return 'draft';
  end if;
  if value = 'due' then
    return 'payment_requested';
  end if;
  if value = 'paid' then
    return 'payment_verified';
  end if;
  if value in (
    'draft',
    'in_progress',
    'awaiting_client_review',
    'approved',
    'payment_requested',
    'payment_submitted',
    'payment_verified',
    'completed',
    'blocked'
  ) then
    return value;
  end if;
  return 'draft';
end $$;

create or replace function public.milestone_transition_allowed(previous_status text, next_status text)
returns boolean
language plpgsql
immutable
as $$
begin
  if previous_status = next_status then
    return true;
  end if;

  if previous_status = 'draft' then
    return next_status in ('in_progress', 'blocked');
  end if;
  if previous_status = 'in_progress' then
    return next_status in ('awaiting_client_review', 'blocked');
  end if;
  if previous_status = 'awaiting_client_review' then
    return next_status in ('approved', 'in_progress', 'blocked');
  end if;
  if previous_status = 'approved' then
    return next_status in ('payment_requested', 'blocked');
  end if;
  if previous_status = 'payment_requested' then
    return next_status in ('payment_submitted', 'blocked');
  end if;
  if previous_status = 'payment_submitted' then
    return next_status in ('payment_verified', 'payment_requested', 'blocked');
  end if;
  if previous_status = 'payment_verified' then
    return next_status in ('completed', 'blocked');
  end if;
  if previous_status = 'completed' then
    return next_status in ('in_progress', 'blocked');
  end if;
  if previous_status = 'blocked' then
    return next_status in (
      'draft',
      'in_progress',
      'awaiting_client_review',
      'approved',
      'payment_requested',
      'payment_submitted',
      'payment_verified'
    );
  end if;

  return false;
end $$;

create or replace function public.canonicalize_milestones(raw_milestones jsonb)
returns jsonb
language plpgsql
as $$
declare
  item jsonb;
  normalized jsonb;
  status text;
  now_iso text := now()::text;
  result jsonb := '[]'::jsonb;
begin
  if raw_milestones is null or jsonb_typeof(raw_milestones) <> 'array' then
    return '[]'::jsonb;
  end if;

  for item in
    select value
    from jsonb_array_elements(raw_milestones)
  loop
    status := public.canonical_milestone_status(item->>'status');
    normalized := jsonb_set(item, '{status}', to_jsonb(status), true);

    if status in ('in_progress', 'awaiting_client_review', 'approved', 'payment_requested', 'payment_submitted', 'payment_verified', 'completed')
      and coalesce(normalized->>'started_at', '') = '' then
      normalized := jsonb_set(normalized, '{started_at}', to_jsonb(coalesce(normalized->>'paid_at', normalized->>'completed_at', now_iso)), true);
    end if;

    if status in ('awaiting_client_review', 'approved', 'payment_requested', 'payment_submitted', 'payment_verified', 'completed')
      and coalesce(normalized->>'delivered_at', '') = '' then
      normalized := jsonb_set(normalized, '{delivered_at}', to_jsonb(coalesce(normalized->>'completed_at', normalized->>'started_at', now_iso)), true);
    end if;

    if status in ('approved', 'payment_requested', 'payment_submitted', 'payment_verified', 'completed')
      and coalesce(normalized->>'approved_at', '') = '' then
      normalized := jsonb_set(normalized, '{approved_at}', to_jsonb(coalesce(normalized->>'completed_at', normalized->>'delivered_at', now_iso)), true);
    end if;

    if status in ('payment_verified', 'completed')
      and coalesce(normalized->>'paid_at', '') = '' then
      normalized := jsonb_set(normalized, '{paid_at}', to_jsonb(coalesce(normalized->>'completed_at', normalized->>'approved_at', now_iso)), true);
    end if;

    if status = 'completed'
      and coalesce(normalized->>'completed_at', '') = '' then
      normalized := jsonb_set(normalized, '{completed_at}', to_jsonb(coalesce(normalized->>'paid_at', normalized->>'approved_at', now_iso)), true);
    end if;

    result := result || jsonb_build_array(normalized);
  end loop;

  return result;
end $$;

create or replace function public.validate_consultation_lead_milestones()
returns trigger
language plpgsql
as $$
declare
  current_item jsonb;
  previous_item jsonb;
  current_status text;
  previous_status text;
  previous_milestone_status text := null;
  milestone_index integer := 0;
begin
  if new.milestones is null then
    new.milestones := '[]'::jsonb;
  end if;

  if jsonb_typeof(new.milestones) <> 'array' then
    raise exception 'milestones must be a json array';
  end if;

  new.milestones := public.canonicalize_milestones(new.milestones);

  for current_item in
    select value
    from jsonb_array_elements(new.milestones)
    order by coalesce((value->>'sort_order')::numeric, 0)
  loop
    milestone_index := milestone_index + 1;
    current_status := public.canonical_milestone_status(current_item->>'status');

    if current_status not in (
      'draft',
      'in_progress',
      'awaiting_client_review',
      'approved',
      'payment_requested',
      'payment_submitted',
      'payment_verified',
      'completed',
      'blocked'
    ) then
      raise exception 'Invalid milestone status: %', current_status;
    end if;

    if tg_op = 'UPDATE' then
      select value into previous_item
      from jsonb_array_elements(coalesce(old.milestones, '[]'::jsonb))
      where coalesce(value->>'id', '') = coalesce(current_item->>'id', '')
      limit 1;

      if previous_item is not null then
        previous_status := public.canonical_milestone_status(previous_item->>'status');
        if not public.milestone_transition_allowed(previous_status, current_status) then
          raise exception 'Invalid milestone transition for %: % -> %',
            coalesce(current_item->>'title', current_item->>'id', 'milestone'),
            previous_status,
            current_status;
        end if;
      end if;
    end if;

    if current_status = 'in_progress' and lower(coalesce(new.deposit_status, 'pending')) <> 'paid' then
      raise exception 'Cannot start work before deposit is paid';
    end if;

    if milestone_index > 1 and coalesce(previous_milestone_status, 'draft') <> 'completed'
      and current_status not in ('draft', 'blocked') then
      raise exception 'Milestones must unlock in order. Complete prior milestone first.';
    end if;

    previous_milestone_status := current_status;
  end loop;

  return new;
end $$;

drop trigger if exists trg_validate_consultation_lead_milestones on public.consultation_leads;
create trigger trg_validate_consultation_lead_milestones
before insert or update of milestones, deposit_status
on public.consultation_leads
for each row
execute function public.validate_consultation_lead_milestones();

create or replace function public.log_consultation_lead_milestone_events()
returns trigger
language plpgsql
as $$
declare
  current_item jsonb;
  previous_item jsonb;
  current_status text;
  previous_status text;
  actor text := nullif(current_setting('request.jwt.claim.email', true), '');
begin
  if tg_op <> 'UPDATE' then
    return new;
  end if;

  if old.milestones is not distinct from new.milestones then
    return new;
  end if;

  for current_item in
    select value
    from jsonb_array_elements(coalesce(new.milestones, '[]'::jsonb))
  loop
    select value into previous_item
    from jsonb_array_elements(coalesce(old.milestones, '[]'::jsonb))
    where coalesce(value->>'id', '') = coalesce(current_item->>'id', '')
    limit 1;

    current_status := public.canonical_milestone_status(current_item->>'status');
    previous_status := case
      when previous_item is null then null
      else public.canonical_milestone_status(previous_item->>'status')
    end;

    if previous_status is distinct from current_status then
      insert into public.lead_milestone_events (
        lead_id,
        milestone_id,
        previous_status,
        next_status,
        actor_email,
        metadata
      )
      values (
        new.id,
        coalesce(current_item->>'id', 'unknown'),
        previous_status,
        current_status,
        coalesce(actor, nullif(current_setting('request.jwt.claim.sub', true), ''), 'system'),
        jsonb_build_object(
          'milestone_title', coalesce(current_item->>'title', ''),
          'from', previous_status,
          'to', current_status,
          'sort_order', coalesce(current_item->>'sort_order', '')
        )
      );
    end if;
  end loop;

  return new;
end $$;

drop trigger if exists trg_log_consultation_lead_milestone_events on public.consultation_leads;
create trigger trg_log_consultation_lead_milestone_events
after update of milestones
on public.consultation_leads
for each row
execute function public.log_consultation_lead_milestone_events();

commit;

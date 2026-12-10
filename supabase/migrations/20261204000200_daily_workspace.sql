begin;

create table public.daily_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  task_date date not null,
  title text not null check (btrim(title) <> ''),
  description text,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  due_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, id)
);

-- A task can have many completion attempts and at most one current completion.
create table public.task_completions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null,
  user_id uuid not null default auth.uid(),
  completed_at timestamptz not null default now(),
  reopened_at timestamptz check (reopened_at >= completed_at),
  unique (user_id, task_id, id),
  foreign key (user_id, task_id) references public.daily_tasks (user_id, id) on delete cascade
);

create table public.blockchain_proofs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  task_id uuid not null,
  completion_id uuid not null,
  wallet_address text not null check (wallet_address ~ '^0x[0-9a-f]{40}$'),
  transaction_hash text not null check (transaction_hash ~ '^0x[0-9a-f]{64}$'),
  chain_id bigint not null check (chain_id > 0),
  contract_address text not null check (contract_address ~ '^0x[0-9a-f]{40}$'),
  log_index integer not null check (log_index >= 0),
  verification_status text not null default 'pending'
    check (verification_status in ('pending', 'verified', 'rejected')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, task_id, completion_id)
    references public.task_completions (user_id, task_id, id) on delete restrict,
  check ((verification_status = 'verified') = (verified_at is not null))
);

create table public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  report_date date not null,
  summary text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, report_date)
);

create index daily_tasks_user_date_idx on public.daily_tasks (user_id, task_date);
create unique index task_completions_current_idx
  on public.task_completions (task_id) where reopened_at is null;
create index blockchain_proofs_completion_idx
  on public.blockchain_proofs (user_id, task_id, completion_id);

-- A transaction can emit several logs. Only one verified proof can claim each log.
create unique index blockchain_proofs_verified_log_idx
  on public.blockchain_proofs (chain_id, transaction_hash, log_index)
  where verification_status = 'verified';

create trigger daily_tasks_set_updated_at
  before update on public.daily_tasks
  for each row execute function portfolio_internal.set_updated_at();

create function portfolio_internal.record_task_reopened()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.reopened_at is not null then
    raise exception 'This completion has already been reopened' using errcode = '55000';
  end if;
  new.reopened_at := statement_timestamp();
  return new;
end;
$$;

revoke all on function portfolio_internal.record_task_reopened() from public, anon, authenticated, service_role;

create trigger task_completions_record_reopened
  before update on public.task_completions
  for each row execute function portfolio_internal.record_task_reopened();

create function portfolio_internal.protect_verified_proof()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.verification_status = 'verified' then
    raise exception 'Verified blockchain proofs are immutable' using errcode = '55000';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function portfolio_internal.protect_verified_proof() from public, anon, authenticated, service_role;

create trigger blockchain_proofs_protect_verified
  before update or delete on public.blockchain_proofs
  for each row execute function portfolio_internal.protect_verified_proof();

create trigger blockchain_proofs_set_updated_at
  before update on public.blockchain_proofs
  for each row execute function portfolio_internal.set_updated_at();

create trigger daily_reports_set_updated_at
  before update on public.daily_reports
  for each row execute function portfolio_internal.set_updated_at();

alter table public.daily_tasks enable row level security;
alter table public.task_completions enable row level security;
alter table public.blockchain_proofs enable row level security;
alter table public.daily_reports enable row level security;

revoke all on table public.daily_tasks, public.task_completions, public.blockchain_proofs, public.daily_reports
  from public, anon, authenticated, service_role;

grant select, delete on table public.daily_tasks, public.daily_reports
  to authenticated;
grant select on table public.task_completions, public.blockchain_proofs to authenticated;

-- Owners and IDs come from database defaults. Owners may archive their tasks.
grant insert (task_date, title, description, priority, due_at),
      update (task_date, title, description, priority, due_at, archived_at)
  on table public.daily_tasks to authenticated;
grant insert (task_id) on table public.task_completions to authenticated;
grant update (reopened_at) on table public.task_completions to authenticated;
grant insert (report_date, summary), update (report_date, summary)
  on table public.daily_reports to authenticated;

-- Supabase's privileged backend role is reserved for a future trusted verifier.
grant select, insert on table public.blockchain_proofs to service_role;
grant update (verification_status, verified_at) on table public.blockchain_proofs to service_role;
grant select on table public.task_completions to service_role;

create policy "Owners can read tasks" on public.daily_tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners can create tasks" on public.daily_tasks
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners can edit tasks" on public.daily_tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owners can delete tasks" on public.daily_tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Owners can read completions" on public.task_completions
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners can mark their tasks complete" on public.task_completions
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners can reopen their tasks" on public.task_completions
  for update to authenticated
  using ((select auth.uid()) = user_id and reopened_at is null)
  with check ((select auth.uid()) = user_id and reopened_at is not null);

create policy "Owners can read blockchain proofs" on public.blockchain_proofs
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "Owners can read reports" on public.daily_reports
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Owners can create reports" on public.daily_reports
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Owners can edit reports" on public.daily_reports
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Owners can delete reports" on public.daily_reports
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The caller's permissions and RLS apply to both underlying tables.
create view public.daily_task_status
with (security_invoker = true) as
select
  tasks.*,
  case when completions.task_id is null then 'open' else 'completed' end as status,
  completions.completed_at
from public.daily_tasks as tasks
left join public.task_completions as completions
  on completions.user_id = tasks.user_id
  and completions.task_id = tasks.id
  and completions.reopened_at is null;

revoke all on table public.daily_task_status from public, anon, authenticated, service_role;
grant select on table public.daily_task_status to authenticated;

commit;

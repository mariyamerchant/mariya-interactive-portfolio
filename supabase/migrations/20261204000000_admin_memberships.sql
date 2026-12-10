begin;

create table public.admin_memberships (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.admin_memberships enable row level security;

revoke all on table public.admin_memberships from public, anon, authenticated;
grant select on table public.admin_memberships to authenticated;

create policy "Users can read their own admin membership"
  on public.admin_memberships
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

commit;

begin;

create table public.experience (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  organization text not null check (btrim(organization) <> ''),
  role text not null check (btrim(role) <> ''),
  employment_type text not null check (btrim(employment_type) <> ''),
  started_on date not null,
  ended_on date check (ended_on >= started_on),
  description text,
  responsibilities text[] not null default '{}',
  technology_stack text[] not null default '{}',
  thumbnail_url text,
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create index experience_profile_idx on public.experience (profile_id);
create trigger experience_set_updated_at before update on public.experience
  for each row execute function portfolio_internal.set_updated_at();

alter table public.experience enable row level security;
revoke all on public.experience from public, anon, authenticated, service_role;
grant select on public.experience to anon, authenticated;
grant insert, update, delete on public.experience to authenticated;

create policy "Anyone can read published experience" on public.experience
  for select to anon, authenticated using (
    published_at <= now() and exists (
      select 1 from public.profiles p where p.id = profile_id and p.published_at <= now()
    )
  );

create policy "Admins can manage experience" on public.experience
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

commit;

begin;

alter table public.profiles
  add column tagline text,
  add column contact_email text,
  add column linkedin_url text,
  add column github_url text,
  add column medium_url text,
  add column resume_url text;

alter table public.education
  add column date_label text,
  add column related_link text;

alter table public.skills
  add column category text,
  add column icon text;

alter table public.projects
  add column technology_stack text[],
  add column features text[],
  add column thumbnail_url text;

alter table public.certifications
  add column logo_url text,
  add column announcement_url text;

-- One explicitly selected profile drives this site's public pages.
create table public.portfolio_site (
  singleton boolean primary key default true check (singleton),
  profile_id uuid not null references public.profiles (id) on delete restrict
);

create table public.research_entries (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  kind text not null check (kind in ('article', 'ongoing', 'published')),
  description text,
  url text,
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create table public.portfolio_links (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (btrim(label) <> ''),
  url text not null check (url ~ '^https?://'),
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  updated_at timestamptz not null default now()
);

create index research_entries_profile_idx on public.research_entries (profile_id);
create index portfolio_links_profile_idx on public.portfolio_links (profile_id);

create trigger research_entries_set_updated_at
  before update on public.research_entries
  for each row execute function portfolio_internal.set_updated_at();
create trigger portfolio_links_set_updated_at
  before update on public.portfolio_links
  for each row execute function portfolio_internal.set_updated_at();

alter table public.portfolio_site enable row level security;
alter table public.research_entries enable row level security;
alter table public.portfolio_links enable row level security;

revoke all on public.portfolio_site, public.research_entries, public.portfolio_links
  from public, anon, authenticated, service_role;
grant select on public.portfolio_site, public.research_entries, public.portfolio_links to anon, authenticated;
grant insert, update, delete on public.research_entries, public.portfolio_links to authenticated;

create policy "Anyone can read the public site selection" on public.portfolio_site
  for select to anon, authenticated using (true);

create policy "Anyone can read published research" on public.research_entries
  for select to anon, authenticated
  using (published_at <= now() and exists (
    select 1 from public.profiles p where p.id = profile_id and p.published_at <= now()
  ));

create policy "Anyone can read published links" on public.portfolio_links
  for select to anon, authenticated
  using (published_at <= now() and exists (
    select 1 from public.profiles p where p.id = profile_id and p.published_at <= now()
  ));

create policy "Admins can manage research" on public.research_entries
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

create policy "Admins can manage links" on public.portfolio_links
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

commit;

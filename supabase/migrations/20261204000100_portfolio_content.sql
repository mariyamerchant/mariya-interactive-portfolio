begin;

-- This schema is for policy helpers. Keep it out of the Data API's exposed schemas.
create schema portfolio_internal;
revoke all on schema portfolio_internal from public, anon, authenticated;
grant usage on schema portfolio_internal to authenticated;

create function portfolio_internal.is_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_memberships
    where user_id = (select auth.uid())
  );
$$;

revoke all on function portfolio_internal.is_admin() from public, anon, authenticated;
grant execute on function portfolio_internal.is_admin() to authenticated;

create function portfolio_internal.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;

revoke all on function portfolio_internal.set_updated_at() from public, anon, authenticated;

-- Portfolio-facing fields only. Supabase Auth keeps account credentials and email separately.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (btrim(display_name) <> ''),
  headline text,
  bio text,
  avatar_url text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (btrim(title) <> ''),
  summary text not null check (btrim(summary) <> ''),
  description text,
  project_url text,
  repository_url text,
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, slug),
  unique (profile_id, id)
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (btrim(name) <> ''),
  description text,
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (profile_id, slug),
  unique (profile_id, id)
);

create table public.education (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  institution text not null check (btrim(institution) <> ''),
  qualification text not null check (btrim(qualification) <> ''),
  description text,
  started_on date,
  ended_on date,
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ended_on >= started_on)
);

create table public.certifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  issuer text not null check (btrim(issuer) <> ''),
  credential_url text,
  issued_on date,
  expires_on date,
  sort_order integer not null default 0 check (sort_order >= 0),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_on >= issued_on)
);

create table public.project_skills (
  profile_id uuid not null,
  project_id uuid not null,
  skill_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (profile_id, project_id, skill_id),
  foreign key (profile_id, project_id) references public.projects (profile_id, id) on delete cascade,
  foreign key (profile_id, skill_id) references public.skills (profile_id, id) on delete cascade
);

create index education_profile_id_idx on public.education (profile_id);
create index certifications_profile_id_idx on public.certifications (profile_id);
create index project_skills_profile_skill_idx on public.project_skills (profile_id, skill_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function portfolio_internal.set_updated_at();

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function portfolio_internal.set_updated_at();

create trigger skills_set_updated_at
  before update on public.skills
  for each row execute function portfolio_internal.set_updated_at();

create trigger education_set_updated_at
  before update on public.education
  for each row execute function portfolio_internal.set_updated_at();

create trigger certifications_set_updated_at
  before update on public.certifications
  for each row execute function portfolio_internal.set_updated_at();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.skills enable row level security;
alter table public.education enable row level security;
alter table public.certifications enable row level security;
alter table public.project_skills enable row level security;

revoke all on table
  public.profiles, public.projects, public.skills, public.education, public.certifications, public.project_skills
  from public, anon, authenticated, service_role;

grant select on table
  public.profiles, public.projects, public.skills, public.education, public.certifications, public.project_skills
  to anon, authenticated;

grant insert, update, delete on table
  public.profiles, public.projects, public.skills, public.education, public.certifications, public.project_skills
  to authenticated;

create policy "Anyone can read published profiles" on public.profiles
  for select to anon, authenticated
  using (published_at <= now());

create policy "Anyone can read published projects" on public.projects
  for select to anon, authenticated
  using (
    published_at <= now()
    and exists (
      select 1 from public.profiles
      where profiles.id = projects.profile_id and profiles.published_at <= now()
    )
  );

create policy "Anyone can read published skills" on public.skills
  for select to anon, authenticated
  using (
    published_at <= now()
    and exists (
      select 1 from public.profiles
      where profiles.id = skills.profile_id and profiles.published_at <= now()
    )
  );

create policy "Anyone can read published education" on public.education
  for select to anon, authenticated
  using (
    published_at <= now()
    and exists (
      select 1 from public.profiles
      where profiles.id = education.profile_id and profiles.published_at <= now()
    )
  );

create policy "Anyone can read published certifications" on public.certifications
  for select to anon, authenticated
  using (
    published_at <= now()
    and exists (
      select 1 from public.profiles
      where profiles.id = certifications.profile_id and profiles.published_at <= now()
    )
  );

create policy "Anyone can read links between published projects and skills" on public.project_skills
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projects
      where projects.profile_id = project_skills.profile_id
        and projects.id = project_skills.project_id
        and projects.published_at <= now()
    )
    and exists (
      select 1 from public.skills
      where skills.profile_id = project_skills.profile_id
        and skills.id = project_skills.skill_id
        and skills.published_at <= now()
    )
  );

-- A membership is required for draft reads and every portfolio write.
create policy "Admins can manage profiles" on public.profiles
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

create policy "Admins can manage projects" on public.projects
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

create policy "Admins can manage skills" on public.skills
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

create policy "Admins can manage education" on public.education
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

create policy "Admins can manage certifications" on public.certifications
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

create policy "Admins can manage project_skills" on public.project_skills
  for all to authenticated
  using ((select portfolio_internal.is_admin()))
  with check ((select portfolio_internal.is_admin()));

commit;

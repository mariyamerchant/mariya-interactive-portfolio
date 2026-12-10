-- Run once after the Studio migration. Replace the placeholder with the intended
-- administrator's Supabase Auth user UUID. Review the public copy below first.
begin;

do $studio$
declare
  owner_id uuid := '006740b5-319f-459b-8ebf-0efd2fc94ed0';
begin
  -- Serialize initialization, including accidental duplicate submissions.
  lock table public.portfolio_site, public.profiles, public.projects, public.skills,
    public.education, public.certifications, public.research_entries, public.project_skills
    in share row exclusive mode;

  if exists (select 1 from public.portfolio_site where profile_id = owner_id) then
    raise notice 'Portfolio Studio is already initialized for this profile.';
    return;
  end if;

  if exists (select 1 from public.portfolio_site) then
    raise exception 'Portfolio Studio already has a selected profile.';
  end if;

  if not exists (select 1 from public.admin_memberships where user_id = owner_id) then
    raise exception 'Set owner_id to a confirmed administrator Auth user UUID.';
  end if;

  insert into public.profiles (id, display_name, headline, tagline, bio, linkedin_url, published_at)
    values (owner_id, 'Mariya Merchant', 'Blending technology, data and creativity to build intelligent, impactful and human-centered solutions.', 'AI · Data · Technology · Research', 'I’m Mariya Merchant. I’m interested in AI, data analysis and software development, especially how software can turn data into decisions people can use.

My projects range from a Python and SQLite outfit recommender to Power BI dashboards for procurement and obesity data. I also write about AI, decision-making and digital identity.', 'https://in.linkedin.com/in/mariya-merchant-3932612b1', now())
    on conflict (id) do nothing;

  if not exists (select 1 from public.profiles where id = owner_id and published_at <= now()) then
    raise exception 'Review and publish the selected existing profile before initializing.';
  end if;

  insert into public.skills (profile_id, slug, name, description, icon, sort_order, published_at)
    select owner_id, seed.slug, seed.name, seed.description, seed.icon, seed.sort_order, now()
    from (values
      ('python', 'Python', 'A programming language used for data analysis, automation, and application development.', 'python', 0),
      ('sql', 'SQL', 'A language for querying and working with relational databases.', 'sql', 1),
      ('power-bi', 'Power BI', 'A tool for visualizing data and building interactive reports.', 'power-bi', 2),
      ('ai', 'AI / ML', 'Methods for building systems that learn patterns from data or assist with tasks.', 'ai', 3),
      ('cloud', 'Cloud', 'On-demand infrastructure and services for running applications and storing data.', 'cloud', 4),
      ('development', 'Development', 'Designing, implementing, and maintaining software.', 'development', 5),
      ('dbms', 'DBMS', 'Database management systems organize, store, and retrieve data.', 'dbms', 6),
      ('testing', 'Testing', 'Checking software behavior against requirements and catching regressions.', 'testing', 7),
      ('git', 'Git', 'A version control tool for recording and reviewing changes to code.', 'git', 8)
    ) as seed (slug, name, description, icon, sort_order)
    where not exists (
      select 1 from public.skills existing
      where existing.profile_id = owner_id
        and lower(btrim(existing.slug)) = lower(btrim(seed.slug))
    )
    on conflict (profile_id, slug) do nothing;

  insert into public.projects (profile_id, slug, title, summary, technology_stack, sort_order, published_at)
    select owner_id, seed.slug, seed.title, seed.summary, seed.technology_stack, seed.sort_order, now()
    from (values
      ('outfitdiaries', 'OutfitDiaries', 'A fashion styling application that recommends outfits by occasion, season and style using Python and SQLite.', array['Python', 'SQLite'], 0),
      ('sap-procurement-analytics', 'SAP Procurement Analytics', 'A Power BI dashboard for vendor performance, spending trends, delivery delays and payment status, aligned with SAP procurement processes.', array['Power BI', 'SAP'], 1),
      ('obesity-dashboard', 'Obesity Dashboard', 'An interactive Power BI report for exploring patterns and comparing categories in obesity data.', array['Power BI', 'Data'], 2),
      ('netflix-eda', 'Netflix EDA', 'A Python analysis of how the Netflix catalog varies by title type, release year, genre and production country.', array['Python', 'EDA'], 3)
    ) as seed (slug, title, summary, technology_stack, sort_order)
    where not exists (
      select 1 from public.projects existing
      where existing.profile_id = owner_id
        and lower(btrim(existing.slug)) = lower(btrim(seed.slug))
    )
    on conflict (profile_id, slug) do nothing;

  insert into public.education (profile_id, qualification, institution, date_label, related_link, sort_order, description, published_at)
    select owner_id, seed.qualification, seed.institution, seed.date_label, seed.related_link, seed.sort_order, seed.description, now()
    from (values
      ('MSc IT', 'Usha Pravin Gandhi College of Arts, Commerce and Science', '2026 – Present', 'https://in.linkedin.com/in/mariya-merchant-3932612b1', 0, null),
      ('B.Sc. IT', 'MKES Nagindas Khandwala College', '2023 – 2026', '/projects/outfitdiaries', 1, 'Final-year project: OutfitDiaries, a Python and SQLite fashion styling application.')
    ) as seed (qualification, institution, date_label, related_link, sort_order, description)
    where not exists (
      select 1 from public.education existing
      where existing.profile_id = owner_id
        and lower(btrim(existing.qualification)) = lower(btrim(seed.qualification))
        and lower(btrim(existing.institution)) = lower(btrim(seed.institution))
    );

  insert into public.certifications (profile_id, title, issuer, announcement_url, sort_order, published_at)
    select owner_id, seed.title, seed.issuer, seed.announcement_url, seed.sort_order, now()
    from (values
      ('AWS Cloud Practitioner Essentials', 'AWS', 'https://in.linkedin.com/in/mariya-merchant-3932612b1', 0),
      ('IBM Data Science Professional Certificate', 'IBM', null, 1)
    ) as seed (title, issuer, announcement_url, sort_order)
    where not exists (
      select 1 from public.certifications existing
      where existing.profile_id = owner_id
        and lower(btrim(existing.title)) = lower(btrim(seed.title))
        and lower(btrim(existing.issuer)) = lower(btrim(seed.issuer))
    );

  insert into public.research_entries (profile_id, title, kind, sort_order, description, published_at)
    select owner_id, seed.title, seed.kind, seed.sort_order, seed.description, now()
    from (values
      ('Digital Twins and the Future of Human Identity', 'article', 0, null),
      ('The Comfort of Not Thinking: How AI Is Quietly Reshaping Human Decision-Making', 'article', 1, null),
      ('Ongoing research', 'ongoing', 2, 'Research interests include AI, human decision-making and digital identity.')
    ) as seed (title, kind, sort_order, description)
    where not exists (
      select 1 from public.research_entries existing
      where existing.profile_id = owner_id
        and lower(btrim(existing.title)) = lower(btrim(seed.title))
        and lower(btrim(existing.kind)) = lower(btrim(seed.kind))
    );

  insert into public.project_skills (profile_id, project_id, skill_id)
    select owner_id, p.id, s.id
    from (values
      ('outfitdiaries', 'python'),
      ('outfitdiaries', 'ai'),
      ('outfitdiaries', 'dbms'),
      ('sap-procurement-analytics', 'power-bi'),
      ('obesity-dashboard', 'power-bi'),
      ('netflix-eda', 'python')
    ) as seed (project_slug, skill_slug)
    join public.projects p on p.profile_id = owner_id and p.slug = seed.project_slug
    join public.skills s on s.profile_id = owner_id and s.slug = seed.skill_slug
    on conflict do nothing;

  insert into public.portfolio_site (profile_id) values (owner_id);
end
$studio$;

commit;

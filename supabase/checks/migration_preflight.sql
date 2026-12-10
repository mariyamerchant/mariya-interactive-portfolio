-- Read-only. A missing migration history table is normal on projects that have
-- only used the SQL Editor. If it exists, inspect its versions separately.
select
  current_setting('server_version') as postgres_version,
  to_regclass('auth.users') as auth_users,
  to_regprocedure('auth.uid()') as auth_uid_function,
  to_regnamespace('portfolio_internal') as existing_helper_schema,
  to_regclass('supabase_migrations.schema_migrations') as migration_history_table;

-- Any row means this public object name is already in use. relkind values
-- include r (table), p (partitioned table), v (view), and i (index).
select c.relname as object_name, c.relkind as object_type,
       pg_get_userbyid(c.relowner) as owner,
       c.relrowsecurity as rls_enabled, c.reloptions
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'admin_memberships', 'profiles', 'projects', 'skills', 'education',
    'certifications', 'project_skills', 'daily_tasks', 'task_completions',
    'blockchain_proofs', 'daily_reports', 'daily_task_status',
    'portfolio_site', 'research_entries', 'portfolio_links',
    'research_entries_profile_idx', 'portfolio_links_profile_idx',
    'education_profile_id_idx', 'certifications_profile_id_idx',
    'project_skills_profile_skill_idx', 'daily_tasks_user_date_idx',
    'task_completions_current_idx', 'blockchain_proofs_completion_idx',
    'blockchain_proofs_verified_log_idx'
  )
order by c.relname;

select tablename, policyname, roles, cmd, permissive, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'admin_memberships', 'profiles', 'projects', 'skills', 'education',
    'certifications', 'project_skills', 'daily_tasks', 'task_completions',
    'blockchain_proofs', 'daily_reports', 'portfolio_site', 'research_entries', 'portfolio_links'
  )
order by tablename, policyname;

select c.relname as table_name, k.conname as constraint_name,
       pg_get_constraintdef(k.oid) as definition
from pg_constraint as k
join pg_class as c on c.oid = k.conrelid
join pg_namespace as n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'admin_memberships', 'profiles', 'projects', 'skills', 'education',
    'certifications', 'project_skills', 'daily_tasks', 'task_completions',
    'blockchain_proofs', 'daily_reports', 'portfolio_site', 'research_entries', 'portfolio_links'
  )
order by c.relname, k.conname;

-- These are effective grants, including inherited and column-level grants.
-- A grant can still be restricted by RLS. If the dashboard shows only the
-- last result, highlight the SELECT statement you want and run it separately.
select c.relname as object_name, r.rolname as role_name,
       has_any_column_privilege(r.oid, c.oid, 'SELECT') as can_select,
       has_any_column_privilege(r.oid, c.oid, 'INSERT') as can_insert,
       has_any_column_privilege(r.oid, c.oid, 'UPDATE') as can_update,
       has_table_privilege(r.oid, c.oid, 'DELETE') as can_delete,
       has_table_privilege(r.oid, c.oid, 'TRUNCATE') as can_truncate,
       r.rolbypassrls as bypass_rls
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace
cross join pg_roles as r
where n.nspname = 'public' and c.relkind in ('r', 'p', 'v')
  and c.relname in (
    'admin_memberships', 'profiles', 'projects', 'skills', 'education',
    'certifications', 'project_skills', 'daily_tasks', 'task_completions',
    'blockchain_proofs', 'daily_reports', 'daily_task_status',
    'portfolio_site', 'research_entries', 'portfolio_links'
  )
  and r.rolname in ('anon', 'authenticated', 'service_role')
order by c.relname, r.rolname;

-- Phase 2B.4.3 Read-Only Verification SQL (SELECT queries only)
-- Safe to run in the Supabase SQL Editor for `studentos-db-test-clean`.
-- Performs ZERO modifications.

-- 1. Verify public.admin_set_department_status metadata, volatility, SECURITY DEFINER, search_path
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  pg_get_function_result(p.oid) as return_type,
  case p.provolatile
    when 'v' then 'VOLATILE'
    when 's' then 'STABLE'
    when 'i' then 'IMMUTABLE'
  end as volatility,
  p.prosecdef as security_definer,
  p.proconfig as config_settings
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'admin_set_department_status';

-- 2. Verify EXECUTE privileges (expect authenticated = true; anon/public = false)
select
  has_function_privilege('anon', 'public.admin_set_department_status(uuid, boolean)', 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', 'public.admin_set_department_status(uuid, boolean)', 'EXECUTE') as authenticated_can_execute;

select
  grantee,
  privilege_type
from information_schema.role_routine_grants
where routine_schema = 'public'
  and routine_name = 'admin_set_department_status'
order by grantee;

-- 3. Verify department rows and assigned head counts (no private student data)
select
  d.id,
  d.code,
  d.name,
  d.is_active,
  count(m.user_id) as assigned_heads_count,
  d.updated_at
from app.departments as d
left join app.department_head_memberships as m
  on m.department_id = d.id
group by d.id, d.code, d.name, d.is_active, d.updated_at
order by d.code, d.id;

-- 4. Verify existing triggers on app.departments remain intact (protect, touch, audit)
select
  t.tgname as trigger_name,
  pg_get_triggerdef(t.oid) as trigger_definition
from pg_trigger as t
where not t.tgisinternal
  and t.tgrelid = 'app.departments'::regclass
order by t.tgname;

-- 5. Export live app.manage_publication() definition so the publication guard
--    can be added without guessing its signature or overwriting existing logic.
select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as args,
  pg_get_functiondef(p.oid) as definition
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'app'
  and p.proname = 'manage_publication';

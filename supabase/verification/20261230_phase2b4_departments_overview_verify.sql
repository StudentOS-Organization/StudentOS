-- Phase 2B.4.4.2 Department Overview Read-Only Verification SQL (SELECT only)
-- Safe to run in the Supabase SQL Editor for `studentos-db-test-clean`.
-- Performs ZERO modifications.

-- 1. Verify function signature, return columns, volatility, SECURITY DEFINER, search_path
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
  and p.proname = 'admin_list_departments_overview';

-- 2. Verify EXECUTE permissions (expect anon = false, authenticated = true)
select
  has_function_privilege('anon', 'public.admin_list_departments_overview(boolean)', 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', 'public.admin_list_departments_overview(boolean)', 'EXECUTE') as authenticated_can_execute;

select
  grantee,
  privilege_type
from information_schema.role_routine_grants
where routine_schema = 'public'
  and routine_name = 'admin_list_departments_overview'
order by grantee;

-- 3. Verify saved function definition
select pg_get_functiondef(p.oid) as definition
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname = 'admin_list_departments_overview';

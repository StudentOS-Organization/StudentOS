-- Phase 2B.4.3 Publication Guard Read-Only Verification SQL (SELECT only)
-- Safe to run in the Supabase SQL Editor for `studentos-db-test-clean`.
-- Performs ZERO modifications.

-- 1. Verify app.manage_publication() metadata (expect VOLATILE, security_definer = false, search_path='')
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
where n.nspname = 'app'
  and p.proname = 'manage_publication';

-- 2. Verify updated function definition contains the department_is_active guards
select pg_get_functiondef(p.oid) as definition
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace
where n.nspname = 'app'
  and p.proname = 'manage_publication';

-- 3. Verify existing trigger attachments remain intact
select
  t.tgrelid::regclass as table_name,
  t.tgname as trigger_name,
  pg_get_triggerdef(t.oid) as trigger_definition
from pg_trigger as t
where not t.tgisinternal
  and t.tgfoid = (
    select p.oid
    from pg_proc as p
    join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'app'
      and p.proname = 'manage_publication'
  )
order by table_name::text, t.tgname;

-- Phase 2B.4.3 (DRAFT - REVIEW BEFORE EXECUTING): Department Management
-- Target project: studentos-db-test-clean
--
-- Included in this migration:
-- 1. `public.admin_set_department_status(p_department_id uuid, p_is_active boolean)`
--    - Admin-only SECURITY DEFINER RPC with `SET search_path = ''` (default VOLATILE).
--    - Calls `app.require_admin()` and locks the department row with `FOR UPDATE`.
--    - Safe idempotent handling (no redundant UPDATE / audit row if status unchanged).
--    - Blocks deactivation if any rows exist in `app.department_head_memberships`.
--    - Raises clear errors: 22023 (null input), P0002 (not found), P0001 (conflict).
--    - Preserves existing protect, touch (`updated_at`), and audit triggers on `app.departments`.
--    - Never deletes departments or official content.
--    - Revokes EXECUTE from PUBLIC and anon; grants EXECUTE only to authenticated.
--
-- 2. `app.manage_publication()` guard — PENDING LIVE FUNCTION DEFINITION (NOT EXECUTED BELOW):
--    `app.manage_publication()` is NOT stored in this repository, so replacing it blindly
--    would risk overwriting existing transition rules, signature, or `published_at` logic.
--    Run the read-only export query in
--    `supabase/verification/20261230_phase2b4_department_management_verify.sql`
--    to inspect the live definition before applying the guarded patch snippet at the bottom.
--
-- Rollback guidance (DO NOT RUN AUTOMATICALLY — keep for manual recovery only):
--   drop function if exists public.admin_set_department_status(uuid, boolean);
--   -- If `app.manage_publication()` is later patched, restore its saved pre-migration definition.

create or replace function public.admin_set_department_status(
  p_department_id uuid,
  p_is_active boolean
)
returns table (
  department_id uuid,
  code text,
  name text,
  is_active boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_dept record;
begin
  perform app.require_admin();

  if p_department_id is null or p_is_active is null then
    raise exception 'Department ID and active status are required.'
      using errcode = '22023';
  end if;

  -- Lock the department row to serialize concurrent deactivation vs. head assignment.
  select
    d.id,
    d.code,
    d.name,
    d.is_active
  into v_dept
  from app.departments as d
  where d.id = p_department_id
  for update;

  if not found then
    raise exception 'Department not found.'
      using errcode = 'P0002';
  end if;

  -- Idempotent: avoid redundant UPDATE so touch/audit triggers do not fire unnecessarily.
  if v_dept.is_active = p_is_active then
    return query
    select
      v_dept.id,
      v_dept.code,
      v_dept.name,
      v_dept.is_active;
    return;
  end if;

  -- Block deactivation while any Department Heads are still assigned.
  if not p_is_active then
    if exists (
      select 1
      from app.department_head_memberships as dhm
      where dhm.department_id = p_department_id
    ) then
      raise exception 'Cannot deactivate a department with assigned Department Heads. Remove all Department Heads first.'
        using errcode = 'P0001';
    end if;
  end if;

  -- Update fires existing protect, touch (updated_at), and audit triggers.
  return query
  update app.departments as d
  set is_active = p_is_active
  where d.id = p_department_id
  returning
    d.id,
    d.code,
    d.name,
    d.is_active;
end;
$$;

revoke all on function public.admin_set_department_status(uuid, boolean) from public;
revoke all on function public.admin_set_department_status(uuid, boolean) from anon;
grant execute on function public.admin_set_department_status(uuid, boolean) to authenticated;

comment on function public.admin_set_department_status(uuid, boolean) is
  'Admin-only idempotent toggle for app.departments.is_active; blocks deactivation while Department Heads are assigned.';

-- ===========================================================================
-- PENDING: app.manage_publication() guard snippet (DO NOT UNCOMMENT BLINDLY)
-- ===========================================================================
-- After retrieving the exact live definition of `app.manage_publication()` via:
--   select pg_get_functiondef(p.oid)
--   from pg_proc as p
--   join pg_namespace as n on n.oid = p.pronamespace
--   where n.nspname = 'app' and p.proname = 'manage_publication';
--
-- Add the following check inside `app.manage_publication()` ONLY on the branch
-- where the new status is `'published'` (preserving draft, archive, cancel,
-- transition rules, and `published_at` semantics verbatim):
--
--   if new.status::text = 'published' then
--     if not app.department_is_active(new.department_id) then
--       raise exception 'Cannot publish official content under an inactive department.'
--         using errcode = '23514';
--     end if;
--   end if;
--
-- Note:
-- - ErrCode `23514` is `check_violation` (constraint-style error).
-- - Archiving/cancelling existing content under an inactive department remains allowed.
-- - Do NOT alter `new.published_at` handling.

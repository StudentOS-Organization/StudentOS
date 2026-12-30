-- Phase 2B.3.3 (DRAFT - DO NOT EXECUTE YET): Admin Management Public RPCs
-- Review carefully before executing in the Supabase SQL Editor (`studentos-db-test-clean`).
--
-- Design & security properties:
-- 1. Does NOT expose the `app` schema to PostgREST / Data API.
-- 2. Does NOT modify existing tables, triggers, functions, RLS policies, or Storage policies.
-- 3. Every function is `SECURITY DEFINER` with `SET search_path = ''` and fully qualified names.
-- 4. Every function independently calls `app.require_admin()` before any read or write.
-- 5. Mutation wrappers reuse the existing `app.admin_*` functions via `PERFORM`,
--    preserving all existing database constraints, triggers, and last-admin protection.
-- 6. Mutation wrappers explicitly block self-modification (`target = auth.uid()`).
-- 7. Read RPCs return only minimal account/department management fields (no private student
--    sources, documents, deadlines, audit logs, tokens, passwords, or auth metadata).
-- 8. Revokes EXECUTE from PUBLIC and anon; grants EXECUTE only to authenticated.
-- 9. Forward-only and idempotent (CREATE OR REPLACE). No service-role key required.
--
-- IMPORTANT PRE-EXECUTION CHECKS:
-- - Confirm `app.require_admin()` verifies an active Admin session (and whether it also checks
--   `email_confirmed_at` or `auth.uid() is not null`).
-- - Confirm `app.admin_set_account_status` and `app.admin_set_role` enforce last-admin protection.
-- - Confirm `app.department_head_memberships` allows at most one active row per user, or note
--   that the LATERAL ... LIMIT 1 below returns only the most recently assigned row.
-- - Confirm `auth.users` is readable by the function owner role (default `postgres` in Supabase).

-- ---------------------------------------------------------------------------
-- 1. Mutation wrapper: account status (pending / active / rejected / suspended)
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_account_status(
  p_target_user_id uuid,
  p_new_status text
)
returns table (
  user_id uuid,
  role text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status app.account_status;
begin
  perform app.require_admin();

  if p_target_user_id is null then
    raise exception 'Target user ID is required.'
      using errcode = '22023';
  end if;

  if p_target_user_id = auth.uid() then
    raise exception 'Admins cannot change their own account status.'
      using errcode = '42501';
  end if;

  if p_new_status is null or p_new_status not in ('pending', 'active', 'rejected', 'suspended') then
    raise exception 'Invalid account status.'
      using errcode = '22023';
  end if;

  v_status := p_new_status::app.account_status;

  perform app.admin_set_account_status(p_target_user_id, v_status);

  return query
  select
    p.id,
    p.role::text,
    p.status::text
  from app.profiles as p
  where p.id = p_target_user_id
  limit 1;
end;
$$;

revoke all on function public.admin_set_account_status(uuid, text) from public;
revoke all on function public.admin_set_account_status(uuid, text) from anon;
grant execute on function public.admin_set_account_status(uuid, text) to authenticated;

comment on function public.admin_set_account_status(uuid, text) is
  'Admin-only wrapper for app.admin_set_account_status; blocks self-status changes.';

-- ---------------------------------------------------------------------------
-- 2. Mutation wrapper: role change (student / department_head / admin)
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_role(
  p_target_user_id uuid,
  p_new_role text
)
returns table (
  user_id uuid,
  role text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role app.user_role;
begin
  perform app.require_admin();

  if p_target_user_id is null then
    raise exception 'Target user ID is required.'
      using errcode = '22023';
  end if;

  if p_target_user_id = auth.uid() then
    raise exception 'Admins cannot change their own role.'
      using errcode = '42501';
  end if;

  if p_new_role is null or p_new_role not in ('student', 'department_head', 'admin') then
    raise exception 'Invalid role.'
      using errcode = '22023';
  end if;

  v_role := p_new_role::app.user_role;

  perform app.admin_set_role(p_target_user_id, v_role);

  return query
  select
    p.id,
    p.role::text,
    p.status::text
  from app.profiles as p
  where p.id = p_target_user_id
  limit 1;
end;
$$;

revoke all on function public.admin_set_role(uuid, text) from public;
revoke all on function public.admin_set_role(uuid, text) from anon;
grant execute on function public.admin_set_role(uuid, text) to authenticated;

comment on function public.admin_set_role(uuid, text) is
  'Admin-only wrapper for app.admin_set_role; blocks self-role changes.';

-- ---------------------------------------------------------------------------
-- 3. Mutation wrapper: assign department head
-- ---------------------------------------------------------------------------
create or replace function public.admin_assign_head(
  p_target_user_id uuid,
  p_department_id uuid
)
returns table (
  user_id uuid,
  role text,
  status text,
  department_id uuid
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_admin();

  if p_target_user_id is null or p_department_id is null then
    raise exception 'Target user ID and department ID are required.'
      using errcode = '22023';
  end if;

  if p_target_user_id = auth.uid() then
    raise exception 'Admins cannot change their own department head assignment.'
      using errcode = '42501';
  end if;

  perform app.admin_assign_head(p_target_user_id, p_department_id);

  return query
  select
    p.id,
    p.role::text,
    p.status::text,
    m.department_id
  from app.profiles as p
  left join lateral (
    select dhm.department_id
    from app.department_head_memberships as dhm
    where dhm.user_id = p.id
    order by dhm.assigned_at desc
    limit 1
  ) as m on true
  where p.id = p_target_user_id
  limit 1;
end;
$$;

revoke all on function public.admin_assign_head(uuid, uuid) from public;
revoke all on function public.admin_assign_head(uuid, uuid) from anon;
grant execute on function public.admin_assign_head(uuid, uuid) to authenticated;

comment on function public.admin_assign_head(uuid, uuid) is
  'Admin-only wrapper for app.admin_assign_head; blocks self-assignment changes.';

-- ---------------------------------------------------------------------------
-- 4. Mutation wrapper: remove department head
-- ---------------------------------------------------------------------------
create or replace function public.admin_remove_head(
  p_target_user_id uuid
)
returns table (
  user_id uuid,
  role text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform app.require_admin();

  if p_target_user_id is null then
    raise exception 'Target user ID is required.'
      using errcode = '22023';
  end if;

  if p_target_user_id = auth.uid() then
    raise exception 'Admins cannot remove their own department head assignment.'
      using errcode = '42501';
  end if;

  perform app.admin_remove_head(p_target_user_id);

  return query
  select
    p.id,
    p.role::text,
    p.status::text
  from app.profiles as p
  where p.id = p_target_user_id
  limit 1;
end;
$$;

revoke all on function public.admin_remove_head(uuid) from public;
revoke all on function public.admin_remove_head(uuid) from anon;
grant execute on function public.admin_remove_head(uuid) to authenticated;

comment on function public.admin_remove_head(uuid) is
  'Admin-only wrapper for app.admin_remove_head; blocks self-removal changes.';

-- ---------------------------------------------------------------------------
-- 5. Read-only RPC: paginated account listing (no private student data)
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_accounts(
  p_status text default null,
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  user_id uuid,
  full_name text,
  email text,
  role text,
  status text,
  department_id uuid,
  department_code text,
  department_name text,
  created_at timestamptz,
  updated_at timestamptz,
  total_count bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status app.account_status := null;
  v_limit integer;
  v_offset integer;
begin
  perform app.require_admin();

  if p_status is not null then
    if p_status not in ('pending', 'active', 'rejected', 'suspended') then
      raise exception 'Invalid account status filter.'
        using errcode = '22023';
    end if;
    v_status := p_status::app.account_status;
  end if;

  v_limit := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset := greatest(coalesce(p_offset, 0), 0);

  return query
  select
    p.id,
    p.full_name,
    u.email::text,
    p.role::text,
    p.status::text,
    dept.department_id,
    dept.department_code,
    dept.department_name,
    p.created_at,
    p.updated_at,
    count(*) over () as total_count
  from app.profiles as p
  left join auth.users as u
    on u.id = p.id
  left join lateral (
    select
      d.id as department_id,
      d.code as department_code,
      d.name as department_name
    from app.department_head_memberships as dhm
    join app.departments as d
      on d.id = dhm.department_id
    where dhm.user_id = p.id
    order by dhm.assigned_at desc
    limit 1
  ) as dept on true
  where v_status is null
     or p.status = v_status
  order by
    case when p.status = 'pending'::app.account_status then 0 else 1 end,
    p.created_at desc,
    p.id asc
  limit v_limit
  offset v_offset;
end;
$$;

revoke all on function public.admin_list_accounts(text, integer, integer) from public;
revoke all on function public.admin_list_accounts(text, integer, integer) from anon;
grant execute on function public.admin_list_accounts(text, integer, integer) to authenticated;

comment on function public.admin_list_accounts(text, integer, integer) is
  'Admin-only paginated list of accounts with minimal management fields and optional email.';

-- ---------------------------------------------------------------------------
-- 6. Read-only RPC: department listing
-- ---------------------------------------------------------------------------
create or replace function public.admin_list_departments(
  p_include_inactive boolean default false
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
begin
  perform app.require_admin();

  return query
  select
    d.id,
    d.code,
    d.name,
    d.is_active
  from app.departments as d
  where coalesce(p_include_inactive, false)
     or d.is_active = true
  order by d.code asc, d.id asc
  limit 200;
end;
$$;

revoke all on function public.admin_list_departments(boolean) from public;
revoke all on function public.admin_list_departments(boolean) from anon;
grant execute on function public.admin_list_departments(boolean) to authenticated;

comment on function public.admin_list_departments(boolean) is
  'Admin-only list of departments (id, code, name, is_active).';

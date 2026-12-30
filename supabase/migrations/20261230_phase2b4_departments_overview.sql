-- Phase 2B.4.4.2 (DRAFT - REVIEW BEFORE EXECUTING): Department Overview RPC
-- Target project: studentos-db-test-clean
--
-- Creates `public.admin_list_departments_overview(p_include_inactive boolean default true)`:
-- - Admin-only SECURITY DEFINER RPC with `SET search_path = ''` (default VOLATILE).
-- - Calls `perform app.require_admin();` (advisory lock + FOR UPDATE, so MUST NOT be STABLE).
-- - Returns one row per department with head slot counts (max 2) and ordered `heads` JSONB array.
-- - Uses LEFT JOINs so departments without assigned heads are included with `heads = '[]'::jsonb`.
-- - Uses only `app.departments`, `app.department_head_memberships`, `app.profiles`, and
--   `auth.users(email)` — zero private student sources, deadlines, tokens, or auth metadata.
-- - Revokes EXECUTE from PUBLIC and anon; grants EXECUTE only to authenticated.
-- - Forward-only and idempotent (CREATE OR REPLACE). Does not modify existing migrations or tables.
--
-- Rollback guidance (DO NOT RUN AUTOMATICALLY — keep for manual recovery only):
--   drop function if exists public.admin_list_departments_overview(boolean);

create or replace function public.admin_list_departments_overview(
  p_include_inactive boolean default true
)
returns table (
  department_id uuid,
  code text,
  name text,
  is_active boolean,
  max_heads integer,
  occupied_slots integer,
  available_slots integer,
  heads jsonb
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
    d.is_active,
    2 as max_heads,
    count(dhm.user_id)::integer as occupied_slots,
    greatest(2 - count(dhm.user_id)::integer, 0) as available_slots,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'user_id', dhm.user_id,
          'full_name', p.full_name,
          'email', u.email::text,
          'slot', dhm.slot,
          'assigned_at', dhm.assigned_at
        )
        order by dhm.slot asc, dhm.assigned_at asc, dhm.user_id asc
      ) filter (where dhm.user_id is not null),
      '[]'::jsonb
    ) as heads
  from app.departments as d
  left join app.department_head_memberships as dhm
    on dhm.department_id = d.id
  left join app.profiles as p
    on p.id = dhm.user_id
  left join auth.users as u
    on u.id = dhm.user_id
  where coalesce(p_include_inactive, true)
     or d.is_active = true
  group by d.id, d.code, d.name, d.is_active
  order by d.code asc, d.id asc;
end;
$$;

revoke all on function public.admin_list_departments_overview(boolean) from public;
revoke all on function public.admin_list_departments_overview(boolean) from anon;
grant execute on function public.admin_list_departments_overview(boolean) to authenticated;

comment on function public.admin_list_departments_overview(boolean) is
  'Admin-only list of departments with head slot counts (max 2) and assigned Department Head details.';

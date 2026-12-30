-- Phase 2B.1: Least-privilege access status lookup for authenticated users.
-- Review this file carefully before executing it in the Supabase SQL Editor.
--
-- Security properties:
-- 1. Does NOT expose the `app` schema to PostgREST / Data API.
-- 2. Does NOT modify existing tables, triggers, RLS policies, or Storage policies.
-- 3. Does NOT accept any user_id parameter; identity is derived strictly from auth.uid().
-- 4. Uses `SECURITY DEFINER` with an empty `search_path` (all references fully qualified).
-- 5. Returns only the minimum required fields: user_id, role, status.
-- 6. Revokes EXECUTE from PUBLIC and anon; grants EXECUTE only to authenticated.
-- 7. Forward-only and idempotent (CREATE OR REPLACE).

create or replace function public.get_my_access_status()
returns table (
  user_id uuid,
  role text,
  status text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.role::text,
    p.status::text
  from app.profiles as p
  where auth.uid() is not null
    and p.id = auth.uid()
  limit 1;
$$;

revoke all on function public.get_my_access_status() from public;
revoke all on function public.get_my_access_status() from anon;
grant execute on function public.get_my_access_status() to authenticated;

comment on function public.get_my_access_status() is
  'Returns the authenticated caller''s own user_id, role, and status from app.profiles without exposing the app schema.';

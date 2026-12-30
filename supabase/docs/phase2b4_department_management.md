# Phase 2B.4.3 — Department Management Database Migration

Status: **Draft (unexecuted)**. Review carefully before running in `studentos-db-test-clean`.

## Files
- **Migration:** `supabase/migrations/20261230_phase2b4_department_management.sql`
- **Read-only verification:** `supabase/verification/20261230_phase2b4_department_management_verify.sql`

## What the Migration Implements
### 1. `public.admin_set_department_status(p_department_id uuid, p_is_active boolean)`
- `SECURITY DEFINER`, `SET search_path = ''`, `language plpgsql` (default `VOLATILE`, matching `app.require_admin()` advisory-lock / `FOR UPDATE` requirements).
- Calls `perform app.require_admin();` first.
- Rejects `null` arguments with SQLSTATE `22023`.
- Locks the target `app.departments` row with `FOR UPDATE` to prevent race conditions with concurrent head assignments.
- Raises `P0002` (`no_data_found`) if the department UUID does not exist.
- Returns the existing row **without** issuing an `UPDATE` if `is_active` already equals `p_is_active` (safe idempotency, no spurious audit log entry).
- Raises `P0001` (`raise_exception`, mapped to HTTP `409 conflict` by the backend RPC helper) if `p_is_active = false` while any rows exist in `app.department_head_memberships` for that department.
- Updates only `app.departments.is_active`, preserving the existing `protect`, `touch` (`updated_at`), and `audit` triggers.
- Never deletes departments or official content.
- Revokes `EXECUTE` from `PUBLIC` and `anon`; grants `EXECUTE` only to `authenticated`.
- Returns `(department_id uuid, code text, name text, is_active boolean)`.

### 2. `app.manage_publication()` Publication Guard (Separate Migration Ready for Review)
- **Migration:** `supabase/migrations/20261230_phase2b4_publication_guard.sql`
- **Read-only verification:** `supabase/verification/20261230_phase2b4_publication_guard_verify.sql`
- Updates `app.manage_publication()` using the exact live definition retrieved from `studentos-db-test-clean`:
  - **INSERT:** if `new.status = 'published'`, requires `coalesce(app.department_is_active(new.department_id), false)` to be `true`; otherwise raises `'Cannot publish official content under an inactive department.'` (`errcode = '23514'`).
  - **UPDATE:** only when `old.status is distinct from new.status and new.status = 'published'`, requires `coalesce(app.department_is_active(new.department_id), false)` to be `true`; otherwise raises the same `23514` exception.
  - Preserves signature, `RETURNS trigger`, `LANGUAGE plpgsql`, `SET search_path TO ''`, `SECURITY INVOKER` (no `SECURITY DEFINER`), default `VOLATILE`, `withdrawn` mapping, allowed transitions, `published_at` / `clock_timestamp()` / `coalesce()` logic, and trigger attachments verbatim.
  - Does not block archiving/cancelling existing published content or ordinary edits that keep `status = 'published'` unchanged.

### 3. `public.admin_list_departments_overview(p_include_inactive boolean default true)` (Draft Ready for Review)
- **Migration:** `supabase/migrations/20261230_phase2b4_departments_overview.sql`
- **Read-only verification:** `supabase/verification/20261230_phase2b4_departments_overview_verify.sql`
- `SECURITY DEFINER`, `SET search_path = ''`, default `VOLATILE` (calls `app.require_admin()`).
- Returns one row per department: `(department_id, code, name, is_active, max_heads, occupied_slots, available_slots, heads)`.
- `heads` is a deterministically ordered JSONB array (`slot asc, assigned_at asc, user_id asc`) of `{ user_id, full_name, email, slot, assigned_at }`, returning `[]` when no heads are assigned.
- `p_include_inactive = true` (default) includes all departments; `false` returns active departments only.
- Revokes `EXECUTE` from `PUBLIC`/`anon`; grants only to `authenticated`.
- Manual rollback only: `drop function if exists public.admin_list_departments_overview(boolean);`

## Assumptions to Confirm Before Executing
- `app.departments` columns match `(id uuid, code text, name text, is_active boolean, created_at, updated_at)`.
- `app.department_head_memberships.department_id` holds active head assignments (if soft-deleted rows ever exist, filter accordingly).
- `app.require_admin()` enforces an active Main Admin session (no `STABLE` declaration).
- Updating `app.departments.is_active` is allowed by the existing `protect` trigger when called by the `SECURITY DEFINER` owner (`postgres`).
- Confirm whether `backend/app/core/supabase_rpc.py` should map SQLSTATE `P0002` to HTTP `404` in Phase 2B.4.4 (currently unmapped SQLSTATEs on HTTP `400` return `503`).

## Verification Steps
1. Execute `supabase/migrations/20261230_phase2b4_department_management.sql` in Supabase SQL Editor.
2. Run all queries in `supabase/verification/20261230_phase2b4_department_management_verify.sql` (strictly `SELECT`-only) and confirm:
   - `volatility = 'VOLATILE'`, `security_definer = true`, `config_settings = {search_path=}`
   - `anon_can_execute = false`, `authenticated_can_execute = true`
   - `protect`, `touch`, and `audit` triggers remain present on `app.departments`
3. Test safely as Admin (and verify Student/anon denial) during Phase 2B.4.4/2B.4.5.

## Rollback Guidance (Manual Only — Do Not Run Automatically)
```sql
drop function if exists public.admin_set_department_status(uuid, boolean);
```
If `app.manage_publication()` is patched later, save its pre-migration `pg_get_functiondef` output first so you can restore it verbatim if needed.

-- Phase 2B.4.3 (DRAFT - REVIEW BEFORE EXECUTING): Publication Guard
-- Target project: studentos-db-test-clean
--
-- Updates `app.manage_publication()` ONLY to require `app.department_is_active(new.department_id)`
-- when inserting a `published` record or transitioning an existing record into `published`.
--
-- Preserves verbatim:
-- - Signature, trigger return type, LANGUAGE plpgsql, SET search_path TO ''
-- - Function security (INVOKER, no SECURITY DEFINER) and default VOLATILE volatility
-- - Existing `withdrawn` calculation (`archived` vs `cancelled`)
-- - Existing allowed status transitions
-- - Existing `published_at` / `clock_timestamp()` / `coalesce()` semantics
-- - Existing trigger attachments on `app.official_documents` and `app.department_deadlines`
--
-- Note: Uses `coalesce(..., false)` so NULL fails closed.
--
-- Rollback guidance (DO NOT RUN AUTOMATICALLY — keep for manual recovery only):
--   Re-run the original pre-migration `CREATE OR REPLACE FUNCTION app.manage_publication()`
--   definition saved prior to executing this migration.

CREATE OR REPLACE FUNCTION app.manage_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare withdrawn text := case tg_table_name
  when 'official_documents' then 'archived' else 'cancelled' end;
begin
  if tg_op = 'INSERT' then
    if new.status not in ('draft','published') then
      raise exception 'new records must be draft or published' using errcode = '23514';
    end if;
    if new.status = 'published'
       and not coalesce(app.department_is_active(new.department_id), false) then
      raise exception 'Cannot publish official content under an inactive department.'
        using errcode = '23514';
    end if;
    new.published_at := case when new.status = 'published' then clock_timestamp() end;
  else
    if new.status <> old.status and not (
         (old.status = 'draft'     and new.status = 'published') or
         (old.status = 'published' and new.status = withdrawn) or
         (old.status = withdrawn   and new.status = 'published')) then
      raise exception 'status change % to % is not allowed', old.status, new.status
        using errcode = '23514';
    end if;
    if old.status is distinct from new.status
       and new.status = 'published'
       and not coalesce(app.department_is_active(new.department_id), false) then
      raise exception 'Cannot publish official content under an inactive department.'
        using errcode = '23514';
    end if;
    new.published_at := coalesce(old.published_at,
      case when new.status = 'published' then clock_timestamp() end);
  end if;
  return new;
end
$function$;

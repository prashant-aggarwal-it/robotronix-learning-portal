-- Option 1 Batch 1: enforce subscription at resource predicates without altering
-- selected_academy_organization() or its legacy-compatible organization choice.
-- These predicates are used by restrictive RLS policies across core and
-- dependent Academy tables. Preserve revocation history and every row policy.
BEGIN;
DO $patch$
DECLARE
 v_sig text;
 v_def text;
 v_anchor text;
 v_guard text;
BEGIN
 FOR v_sig,v_anchor,v_guard IN
  SELECT * FROM (VALUES
   ('saas.can_access_academy_record(text,uuid)',
    ' IF org IS NULL OR p_id IS NULL THEN RETURN false; END IF;',
    ' IF NOT public.saas_subscription_access_v1(org) THEN RETURN false; END IF;'),
   ('saas.can_access_academy_dependent(text,uuid)',
    ' IF saas.selected_academy_organization() IS NULL OR p_id IS NULL THEN RETURN false; END IF;',
    ' IF NOT public.saas_subscription_access_v1(saas.selected_academy_organization()) THEN RETURN false; END IF;')
  ) AS guards(signature,anchor,guard)
 LOOP
  SELECT pg_get_functiondef(to_regprocedure(v_sig)) INTO v_def;
  IF v_def IS NULL THEN RAISE EXCEPTION 'Expected Academy predicate missing: %',v_sig; END IF;
  IF position(v_guard IN v_def)>0 THEN CONTINUE; END IF;
  IF position(v_anchor IN v_def)=0 THEN
   RAISE EXCEPTION 'Unexpected Academy predicate structure: %',v_sig;
  END IF;
  EXECUTE replace(v_def,v_anchor,v_anchor||chr(10)||v_guard);
  IF position(v_guard IN pg_get_functiondef(to_regprocedure(v_sig)))=0 THEN
   RAISE EXCEPTION 'Academy subscription predicate installation failed: %',v_sig;
  END IF;
 END LOOP;
END $patch$;
COMMIT;

-- Robotronix Option 1 Batch 1 — verified direct Academy RLS subscription gate.
-- Replay this single migration against the pre-Batch-1 schema. Keep the
-- original saas.selected_academy_organization() and all existing RLS policies.
-- SaaS members with inactive subscriptions lose Admin AND per-record access;
-- legacy standalone/no-membership behavior is unchanged.
-- DEV authenticated tests validated active / expired / restored subscriptions.
-- Historic exploratory DEV migration attempts remain recorded in remote DEV
-- migration history; do NOT replay them in production.
BEGIN;

CREATE OR REPLACE FUNCTION saas.can_administer_selected_academy()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $function$
 SELECT EXISTS(
 SELECT 1 FROM saas.memberships m
 JOIN saas.organizations o ON o.id=m.organization_id
 JOIN saas.module_entitlements e ON e.organization_id=o.id AND e.module_key='academy'
 WHERE m.user_id=auth.uid()
  AND m.organization_id=saas.selected_academy_organization()
  AND m.status='active' AND m.role_key IN ('owner','admin')
  AND o.status='active' AND e.enabled
  AND public.saas_subscription_access_v1(o.id)
 );
$function$;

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

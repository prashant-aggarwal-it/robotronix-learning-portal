-- Option 1 Batch 1: defend Admin operations without changing
-- saas.selected_academy_organization(), which must remain compatible
-- with existing direct PostgREST organization selection.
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
COMMIT;

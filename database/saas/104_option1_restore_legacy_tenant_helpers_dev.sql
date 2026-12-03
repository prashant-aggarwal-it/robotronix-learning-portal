-- Option 1 Batch 1: safety rollback of candidate direct-RLS subscription helpers.
-- Active customer reads failed in authenticated DEV QA after migrations 102/103.
-- Restore the exact pre-Batch-1 helper predicates; this DOES NOT resolve the
-- proven direct Data API expiry bypass. Keep follow-up closed until a verified fix.
BEGIN;
CREATE OR REPLACE FUNCTION saas.selected_academy_organization()
RETURNS uuid LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'pg_catalog'
AS $function$
DECLARE raw_headers text; selected text; actor uuid:=auth.uid(); org uuid;
BEGIN
 IF actor IS NULL THEN RETURN NULL; END IF;
 raw_headers:=current_setting('request.headers',true);
 IF raw_headers IS NULL OR raw_headers='' THEN RETURN NULL; END IF;
 BEGIN selected:=(raw_headers::jsonb)->>'x-organization-id';
 EXCEPTION WHEN invalid_text_representation THEN RETURN NULL; END;
 IF selected IS NULL OR selected !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RETURN NULL; END IF;
 org:=selected::uuid;
 IF NOT EXISTS (
 SELECT 1 FROM saas.memberships m JOIN saas.organizations o ON o.id=m.organization_id
 JOIN saas.module_entitlements e ON e.organization_id=o.id AND e.module_key='academy' AND e.enabled
 WHERE m.user_id=actor AND m.organization_id=org AND m.status='active' AND o.status='active'
 ) THEN RETURN NULL; END IF;
 RETURN org;
END $function$;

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
 );
$function$;
COMMIT;

-- Option 1 Batch 1: directly enforce the existing active-subscription window in tenant RLS context.
-- Verified in DEV using a synthetic Academy owner and synthetic student:
-- HTTP Academy API and service RPC denied expired subscription, but direct
-- PostgREST select of public.students still returned the owned row.
--
-- Scope: two existing tenant-context helpers only. This preserves all legacy
-- policies and organization ownership rules, and changes no table contents.
-- saas.has_organization_membership() deliberately stays unchanged: it is
-- also a historical revocation marker preventing fallback to legacy Admin RLS.
BEGIN;

CREATE OR REPLACE FUNCTION saas.selected_academy_organization()
RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
DECLARE
 raw_headers text;
 selected text;
 actor uuid := auth.uid();
 org uuid;
BEGIN
 IF actor IS NULL THEN RETURN NULL; END IF;
 raw_headers := current_setting('request.headers', true);
 IF raw_headers IS NULL OR raw_headers = '' THEN RETURN NULL; END IF;
 BEGIN
  selected := (raw_headers::jsonb)->>'x-organization-id';
 EXCEPTION WHEN invalid_text_representation THEN RETURN NULL;
 END;
 IF selected IS NULL OR selected !~*
   '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 THEN RETURN NULL; END IF;
 org := selected::uuid;

 IF NOT EXISTS (
  SELECT 1
  FROM saas.memberships m
  JOIN saas.organizations o ON o.id=m.organization_id
  JOIN saas.module_entitlements e
   ON e.organization_id=o.id AND e.module_key='academy' AND e.enabled
  WHERE m.user_id=actor AND m.organization_id=org
   AND m.status='active' AND o.status='active'
 ) THEN RETURN NULL; END IF;

 -- A selected organization is not an Academy authorization context when its
 -- current subscription is inactive, expired, missing, or suspended.
 IF NOT EXISTS (
  SELECT 1 FROM saas.platform_subscriptions s
  WHERE s.organization_id=org AND s.status IN ('trial','active')
   AND s.started_at<=now() AND (s.ends_at IS NULL OR s.ends_at>now())
   AND s.id=(
    SELECT latest.id FROM saas.platform_subscriptions latest
    WHERE latest.organization_id=org
    ORDER BY latest.started_at DESC,latest.id DESC LIMIT 1
   )
 ) THEN RETURN NULL; END IF;

 RETURN org;
END
$function$;

CREATE OR REPLACE FUNCTION saas.can_administer_selected_academy()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'pg_catalog'
AS $function$
 SELECT EXISTS (
  SELECT 1
  FROM saas.memberships m
  JOIN saas.organizations o ON o.id=m.organization_id
  JOIN saas.module_entitlements e
   ON e.organization_id=o.id AND e.module_key='academy'
  WHERE m.user_id=auth.uid()
   AND m.organization_id=saas.selected_academy_organization()
   AND m.status='active'
   AND m.role_key IN ('owner','admin')
   AND o.status='active'
   AND e.enabled
   AND EXISTS (
    SELECT 1 FROM saas.platform_subscriptions s
    WHERE s.organization_id=o.id AND s.status IN ('trial','active')
     AND s.started_at<=now() AND (s.ends_at IS NULL OR s.ends_at>now())
     AND s.id=(
      SELECT latest.id FROM saas.platform_subscriptions latest
      WHERE latest.organization_id=o.id
      ORDER BY latest.started_at DESC,latest.id DESC LIMIT 1
     )
   )
 );
$function$;

-- No function called from this guard is being granted to browser roles.
DO $verify$
BEGIN
 IF has_function_privilege('anon','saas.selected_academy_organization()','EXECUTE')
    OR has_function_privilege('anon','saas.can_administer_selected_academy()','EXECUTE')
 THEN RAISE EXCEPTION 'Unexpected anonymous execution privilege'; END IF;
 IF position('platform_subscriptions' IN pg_get_functiondef(
    'saas.selected_academy_organization()'::regprocedure))=0
    OR position('platform_subscriptions' IN pg_get_functiondef(
    'saas.can_administer_selected_academy()'::regprocedure))=0
 THEN RAISE EXCEPTION 'Inline Academy subscription guard missing'; END IF;
END $verify$;
COMMIT;

-- Step 2: direct CRM APIs for SaaS-linked tenants must honor live subscription
-- entitlements and active SaaS membership. Standalone CRM tenants stay unchanged.
begin;
create or replace function public.saas_connect_tenant_allowed_v1(p_actor_id uuid,p_tenant_id uuid)
returns boolean language sql stable security definer set search_path=pg_catalog as $fn$
 select case when p_actor_id is null or p_tenant_id is null then false
  when not exists(select 1 from saas.legacy_tenant_links l where l.crm_tenant_id=p_tenant_id)
   then true
  else exists(
   select 1 from saas.legacy_tenant_links l
   join saas.memberships m on m.organization_id=l.organization_id
    and m.user_id=p_actor_id and m.status='active'
   join saas.organizations o on o.id=l.organization_id and o.status='active'
   join saas.module_entitlements e on e.organization_id=l.organization_id
    and e.module_key='crm' and e.enabled
   where l.crm_tenant_id=p_tenant_id
    and public.saas_subscription_access_v1(l.organization_id)
  ) end;
$fn$;
revoke all on function public.saas_connect_tenant_allowed_v1(uuid,uuid) from public,anon,authenticated;
grant execute on function public.saas_connect_tenant_allowed_v1(uuid,uuid) to service_role;
commit;

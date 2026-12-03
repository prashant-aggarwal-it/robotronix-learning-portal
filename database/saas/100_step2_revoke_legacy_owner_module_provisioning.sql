-- Step 2: module activation is controlled by Platform Super Admin subscriptions.
-- The obsolete owner RPC can bypass the central subscription workflow when
-- an existing organization has no module_entitlements rows.
-- Preserve the function for historical schema compatibility, but deny browser users.
begin;
revoke all on function public.saas_provision_owned_modules(text[]) from public, anon, authenticated;
grant execute on function public.saas_provision_owned_modules(text[]) to service_role;
commit;

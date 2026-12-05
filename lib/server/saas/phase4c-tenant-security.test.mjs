import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const context=fs.readFileSync("lib/server/saas/organization-context.ts","utf8");
const org=fs.readFileSync("app/api/platform/organizations/route.ts","utf8");
const modules=fs.readFileSync("app/api/platform/organization-modules/route.ts","utf8");
const links=fs.readFileSync("app/api/platform/organization-links/route.ts","utf8");
const admin=fs.readFileSync("lib/server/saas/platform-admin.ts","utf8");

test("tenant resolution checks active membership through a server-side RPC",()=>{
 assert.match(context,/auth\.getUser\(bearer\)/);
 assert.match(context,/!user\.email_confirmed_at/);
 assert.match(context,/saas_authorized_organizations/);
 assert.match(context,/resolveAuthorizedOrganization\(organizations,organizationId\)/);
});
test("cross-tenant ID cannot select unauthorized organization",()=>{
 assert.match(context,/if\(!match\)throw new SaaSAccessError\(403/);
 assert.match(context,/if\(organizations\.length===1\)return organizations\[0\]/);
});
test("module authorization requires membership and entitlement",()=>{
 assert.match(context,/saas_authorized_module_entitlements/);
 assert.match(context,/requireModuleAccess\(enabled,organization\)/);
 assert.match(modules,/getAuthorizedModuleEntitlements\(token,organizationId\)/);
});
test("organization selector cookie is never authentication",()=>{
 assert.match(org,/getAuthorizedOrganizations\(bearerFrom\(request\)\)/);
 assert.match(org,/httpOnly:true/);
 assert.match(org,/sameSite:"strict"/);
 assert.ok(org.includes("resolveAuthorizedOrganization(organizations,staleSavedSelection?null:requested)"));
});
test("module links require independent module membership checks",()=>{
 assert.match(links,/getAuthorizedModuleEntitlements\(bearer,organizationId\)/);
 assert.match(links,/saas_resolve_module_links/);
});
test("platform role is separately verified and never grants tenant membership",()=>{
 assert.match(admin,/saas_is_platform_admin_v1/);
 assert.doesNotMatch(admin,/insert\s+into\s+saas\.memberships/i);
});

test("SaaS-linked CRM direct URLs are subscription-gated without blocking standalone workspaces",()=>{
 const auth=fs.readFileSync("lib/server/connect-auth.ts","utf8");
 const routes=fs.readFileSync("app/api/connect/workspaces/route.ts","utf8");
 const guard=fs.readFileSync("database/saas/101_step2_crm_subscription_route_guard.sql","utf8");
 assert.ok(auth.includes('saas_connect_tenant_allowed_v1'));
 assert.ok(auth.includes('segments[3]==="workspaces"'));
 assert.ok(routes.includes('saas_connect_tenant_allowed_v1'));
 assert.ok(routes.includes('saas_authorized_organizations'));
 assert.ok(guard.includes('public.saas_subscription_access_v1(l.organization_id)'));
 assert.ok(guard.includes("e.module_key='crm' and e.enabled"));
 assert.ok(guard.includes('from public,anon,authenticated'));
});
test("Tasks direct API authorization requires selected SaaS subscription and linked membership",()=>{
 const auth=fs.readFileSync("lib/server/tasks/auth.ts","utf8");
 assert.ok(auth.includes("getAuthorizedOrganizations(token)"));
 assert.ok(auth.includes("getAuthorizedModuleEntitlements(token,organization.id)"));
 assert.ok(auth.includes("modules.tasks!==true"));
 assert.ok(auth.includes('saas_resolve_module_links'));
 assert.ok(auth.includes('links.tasks?.status!=="ready"'));
 assert.ok(auth.includes('organizations.length===1?organizations[0]:null'));
});

test("multi-organization Tasks avoids denying legitimate dual membership without a selected tenant",()=>{
 const auth=fs.readFileSync("lib/server/tasks/auth.ts","utf8");
 assert.ok(auth.includes("const candidates=selected?[selected]:organizations"));
 assert.ok(auth.includes("for(const organization of candidates)"));
 assert.ok(auth.includes("getAuthorizedModuleEntitlements(token,organization.id)"));
 assert.ok(auth.includes("if(saved&&!selected)"));
});

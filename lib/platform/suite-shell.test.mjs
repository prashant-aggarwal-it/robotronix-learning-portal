import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const source=path=>fs.readFileSync(path,"utf8");
test("all existing module headers share Suite identity without nesting duplicate shells",()=>{
 assert.match(source("components/AppShell.tsx"),/<SuiteContextLink module="portal"\/>/);
 assert.match(source("features/connect/ConnectTopbar.tsx"),/<SuiteContextLink module="crm"\/>/);
 assert.match(source("features/tasks/v2/TasksV2Dashboard.tsx"),/<SuiteContextLink module="tasks"\/>/);
});
test("organization switching is server authorized and re-enters canonical module discovery",()=>{
 const sw=source("components/SuiteOrganizationSwitcher.tsx");
 assert.match(sw,/api\/platform\/organizations/);
 assert.match(sw,/Authorization.*Bearer/);
 assert.match(sw,/window\.location\.assign\("\/workspace"\)/);
 assert.doesNotMatch(sw,/localStorage\.setItem/);
});
test("suite discovery fails closed on unverified SaaS organization scope",()=>{
 const page=source("app/suite/page.tsx");
 assert.match(page,/organizationUnavailable/);
 assert.match(page,/!organizationUnavailable/);
 assert.match(page,/organization-modules/);
 assert.match(page,/my-products/);
});

test("Admin keeps existing routes within accessible collapsible work groups",()=>{
 const portal=source("components/AppShell.tsx");
 assert.match(portal,/suiteNavSection/);
 assert.match(portal,/<summary className="navGroupLabel">/);
 assert.match(portal,/\(tenantNav\?\?navByRole\.admin\)\.filter/);
 for(const href of ["/admin/students","/admin/courses","/admin/enrollments","/admin/finance","/admin/trainer-finance","/admin/notifications"]){
  assert.ok(portal.includes('href:"'+href+'"'),"Missing retained Admin route "+href);
 }
});

test("invited SaaS owners use the shared Suite entry without exposing legacy Admin",()=>{
 const workspace=source("app/workspace/page.tsx");
 const suite=source("app/suite/page.tsx");
 assert.ok(workspace.includes('className="suiteHome"'));
 assert.ok(workspace.includes("SuiteOrganizationSwitcher"));
 assert.ok(workspace.includes("suiteModuleById"));
 assert.ok(workspace.includes("organization-links?organizationId="));
 assert.ok(workspace.includes('org.slug+"/manage"'));
 assert.ok(!workspace.includes('href="/admin"'));
 assert.ok(suite.includes('router.replace("/workspace")'));
 assert.ok(suite.includes('capabilities.mode==="combined"'));
});
test("shared switcher uses canonical server-scoped product discovery",()=>{
 const hook=source("lib/platform/use-authorized-products.ts");
 const products=source("app/api/platform/my-products/route.ts");
 assert.ok(hook.includes('fetch("/api/platform/my-products"'));
 assert.ok(hook.includes('robotronix:organization-changed'));
 assert.ok(products.includes("getAuthorizedOrganizations(token)"));
 assert.ok(products.includes("getAuthorizedModuleEntitlements(token,selected.id)"));
 assert.ok(products.includes('db.rpc("saas_resolve_module_links"'));
 assert.ok(products.includes('"/"+selected.slug+"/manage"'));
 assert.ok(products.includes('links.crm?.status==="ready"'));
 assert.ok(products.includes('links.tasks?.status==="ready"'));
 assert.ok(products.includes('requiresOrganizationSelection:true'));
});
test("workspace tiles and settings use subscription-aware module entitlements",()=>{
 const workspace=source("app/workspace/page.tsx");
 assert.ok(workspace.includes("organization-modules?organizationId="));
 assert.ok(workspace.includes("entitlements?.[x.id]===true"));
 assert.ok(workspace.includes("entitlements?.academy===true"));
 assert.ok(workspace.includes('links?.crm.status==="ready"'));
 assert.ok(workspace.includes('links?.tasks.status==="ready"'));
});
test("customer-facing configuration cannot self-provision subscriptions",()=>{
 const settings=source("app/onboarding/products/page.tsx");
 const migration=source("database/saas/100_step2_revoke_legacy_owner_module_provisioning.sql");
 assert.ok(settings.includes('"/api/platform/organization-modules?organizationId="'));
 assert.ok(!settings.includes('client.rpc("saas_provision_owned_modules"'));
 assert.ok(migration.includes('revoke all on function public.saas_provision_owned_modules(text[]) from public, anon, authenticated;'));
});

test("SaaS Academy reuses original Admin shell but keeps legacy Admin routes isolated",()=>{
 const shell=source("components/AppShell.tsx");
 const owner=source("app/[academySlug]/manage/page.tsx");
 const records=source("app/[academySlug]/manage/records/page.tsx");
 assert.ok(shell.includes("tenantAcademy"));
 assert.ok(shell.includes('tenantBase+"/records?kind="'));
 assert.ok(shell.includes("tenantNav??navByRole.admin"));
 assert.ok(shell.includes("!tenantAcademy&&<AdminRecordHistory/>"));
 assert.ok(owner.includes('<AcademyDashboard'));
 const dashboard=source("features/academy/AcademyDashboard.tsx");
 assert.ok(dashboard.includes('loadAcademyDashboardReads(tenant.organizationId)'));
 assert.ok(dashboard.includes('tenantAcademy={tenant?{slug:tenant.slug}:undefined}'));
 assert.ok(source("app/admin/page.tsx").includes("<AcademyDashboard/>"));
 assert.ok(owner.includes('useTenantAcademyAccess(academySlug)'));
 assert.ok(source('lib/platform/academy-access.mjs').includes('organization-modules?organizationId='));
 assert.ok(records.includes('useTenantAcademyAccess(academySlug)'));
 assert.ok(!owner.includes('listAdminStudents('));
 assert.ok(records.includes('<AppShell role="admin" tenantAcademy={{slug:academySlug,activeKind:kind}}>'));
 assert.ok(records.includes('/api/platform/academy-records?organizationId='));
});

test("Option 1 places a single authorized Suite app switcher in shared topbars, not feature sidebars",()=>{
 const header=source("components/SuiteHeader.tsx");
 const switcher=source("components/ApplicationSwitcher.tsx");
 assert.match(header,/<ApplicationSwitcher current={current}\/>/);
 assert.match(header,/<SuiteOrganizationSwitcher\/>/);
 assert.match(header,/<TenantIdentity/);
 assert.match(header,/<ThemeSwitcher\/>/);
 assert.match(header,/<SignOutButton\/>/);
 assert.match(switcher,/useAuthorizedProducts\(\)/);
 assert.match(switcher,/\/workspace/);
 for(const path of ["components/AppShell.tsx","features/connect/ConnectTopbar.tsx",
  "features/tasks/v2/TasksV2Dashboard.tsx","features/tasks/v2/TasksV2Connected.tsx"]){
  assert.ok(source(path).includes("<SuiteHeader current="),path+" must mount shared Suite header");
 }
 for(const path of ["components/AppShell.tsx","features/connect/ConnectSidebar.tsx",
  "features/tasks/v2/TasksV2Dashboard.tsx","features/tasks/v2/TasksV2Connected.tsx"]){
  assert.ok(!source(path).includes('<ApplicationSwitcher current='),path+" duplicates sidebar app navigation");
 }
 assert.ok(source("features/connect/ConnectSidebar.tsx").includes('aria-label="Connect navigation"'));
 assert.ok(source("features/tasks/v2/TasksV2Dashboard.tsx").includes("<TasksPrimaryNav"));
 assert.ok(source("components/AppShell.tsx").includes("tenantNav??navByRole.admin"));
});

test("Suite app navigation never exposes legacy global Admin to tenant members",()=>{
 const crm=source("features/connect/ConnectTopbar.tsx");
 const switcher=source("components/ApplicationSwitcher.tsx");
 const products=source("app/api/platform/my-products/route.ts");
 assert.ok(!crm.includes('href="/admin"'));
 assert.ok(switcher.includes("useAuthorizedProducts"));
 assert.ok(products.includes("getAuthorizedModuleEntitlements(token,selected.id)"));
 assert.ok(products.includes('"/"+selected.slug+"/manage"'));
});

test("Option 1 Batch 3 uses one original Student Directory and StudentProfile implementation",()=>{
 const legacyList=source("app/admin/students/page.tsx");
 const legacyDetail=source("app/admin/students/[id]/page.tsx");
 const tenantList=source("app/[academySlug]/manage/students/page.tsx");
 const tenantDetail=source("app/[academySlug]/manage/students/[id]/page.tsx");
 const list=source("features/academy/students/StudentDirectory.tsx");
 const detail=source("features/academy/students/StudentProfile.tsx");
 const form=source("components/admin/StudentForm.tsx");
 assert.ok(legacyList.includes("<StudentDirectory/>"));
 assert.ok(tenantList.includes("<StudentDirectory tenant="));
 assert.ok(legacyDetail.includes("<StudentProfile id={id}/>"));
 assert.ok(tenantDetail.includes("<StudentProfile id={id} tenant="));
 for(const required of ["GridSearch","GridReset","SortableTh","Pagination","exportStudentWorkbook","KpiCard"])
  assert.ok(list.includes(required),"Original directory capability missing: "+required);
 assert.ok(detail.includes("FamilyStudentAccess")&&detail.includes("PortalAccessPanel"));
 assert.ok(detail.includes("tenant?<section"));
 assert.ok(form.includes("createTenantStudent")&&form.includes("createAdminStudent"));
 assert.ok(form.includes("updateTenantStudent")&&form.includes("updateAdminStudent"));
 assert.ok(source("components/AppShell.tsx").includes('href:tenantBase+"/students"'));
 assert.ok(source("app/[academySlug]/manage/records/page.tsx").includes('router.replace("/"+academySlug+"/manage/students")'));
});
test("Batch 3 API enforces live capability and service-only student/guardian ownership RPC",()=>{
 const svc=source("lib/server/saas/student-profile-service.ts");
 const sql=source("database/saas/103_option1_shared_student_profile.sql");
 const del=source("database/saas/104_option1_student_delete_dependency_guard.sql");
 assert.ok(svc.includes('requireAuthorizedTenantCapability(token,orgId,"academy","academy.students.manage")'));
 assert.ok(svc.includes('db.rpc("saas_academy_student_profile_v1"'));
 assert.ok(sql.includes('saas.academy_students'));
 assert.ok(sql.includes('public.saas_subscription_access_v1'));
 assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.saas_academy_student_profile_v1'));
 assert.ok(sql.includes('TO service_role'));
 assert.ok(del.includes("pg_constraint")&&del.includes("linked_record_guard"));
 assert.ok(!source("app/[academySlug]/manage/students/[id]/page.tsx").includes("getAdminStudent"));
 assert.ok(!source("app/[academySlug]/manage/students/page.tsx").includes("listAdminStudents"));
});


test("Phase 1C route layouts gate child mounting without changing global roles",()=>{
 const tenant=source("app/[academySlug]/manage/layout.tsx");
 const legacy=source("app/admin/layout.tsx");
 const boundary=source("components/TenantAcademyRouteBoundary.tsx");
 const hook=source("lib/platform/use-tenant-academy-access.ts");
 assert.ok(tenant.includes("key={pathname}")&&tenant.includes("<TenantAcademyRouteBoundary"));
 assert.ok(legacy.includes('<RoleGuard key={pathname} allow={["admin"]}>{children}</RoleGuard>'));
 assert.ok(boundary.indexOf("if(state.loading)")<boundary.indexOf("<TenantAcademyAccessContext.Provider"));
 assert.ok(boundary.indexOf("if(invalidated||!state.access)")<boundary.indexOf("<TenantAcademyAccessContext.Provider"));
 assert.ok(boundary.includes('robotronix:organization-changed')&&boundary.includes('SIGNED_OUT'));
 assert.ok(hook.includes("useContext(TenantAcademyAccessContext)"));
 assert.ok(hook.includes("Academy authorization boundary required"));
 assert.ok(!boundary.includes("profiles.role")&&!boundary.includes("service_role"));
 for(const route of ["page.tsx","records/page.tsx","students/page.tsx","students/new/page.tsx","students/[id]/page.tsx","email/page.tsx","email/notifications/page.tsx"])
  assert.ok(fs.existsSync("app/[academySlug]/manage/"+route));
});

test("Phase 1D reuses original read repositories with a pinned authenticated organization",()=>{
 const reads=source("lib/platform/academy-repository-reads.ts");
 for(const fn of ["listAdminStudents","listAdminCourses","listAdminTrainers","listAdminEnrollments","listAdminCohorts"])assert.ok(reads.includes(fn+"(client)"));
 assert.ok(reads.includes('accessToken:async()=>token')&&reads.includes('"x-organization-id":organizationId'));
 assert.ok(!reads.includes("SERVICE_ROLE"));
 assert.ok(source("features/academy/students/student-directory-data.ts").includes("loadAcademyDirectoryReads(organizationId,true)"));
 assert.ok(source("features/academy/trainers/TrainerDirectory.tsx").includes("loadAcademyDirectoryReads(tenant.organizationId,false)"));
 assert.ok(source("app/admin/trainers/page.tsx").includes("<TrainerDirectory/>"));
 assert.ok(source("app/[academySlug]/manage/trainers/page.tsx").includes("<TrainerDirectory"));
});

# Step 3 — Original Academy to SaaS integration inventory

Branch: `fix/platform-admin-customer-hub-audit` (development only).

## Authorization architecture

- Legacy Admin screens under `app/admin/**` use `RoleGuard allow={["admin"]}` and `lib/repository.ts`, which primarily reads original Portal data via RLS and selected organization context.
- A newly invited SaaS owner receives `saas.memberships.role_key='owner'`, **not** a global `profiles.role='admin'`. Reusing unmodified `/admin/**` would not authorize the owner, and changing their global profile role would violate role separation.
- Organization scope must be verified on the server. `GET /api/platform/organizations`, `GET /api/platform/organization-modules`, `requireAuthorizedTenantCapability` and `saas_academy_v1` provide tenant-aware foundations.
- Original `AppShell` is a presentation component, not an authorization gate. It is safe to reuse with `tenantAcademy` navigation that contains only certified routes. NotificationBell and AdminRecordHistory remain disabled in scoped mode until their data paths are certified.

## First tenant-safe batch implemented

| Feature | Reused UI | Tenant-scoped data | Destination |
|---|---|---|---|
| Owner dashboard | AppShell, AdminPageHeader, KpiCard, MiniBars | `saas_admin_academy_overview` | `/[academySlug]/manage` |
| Students | AppShell, GridSearch, SortableTh, Pagination | `/api/platform/academy-records` / `saas_academy_v1` | `/[academySlug]/manage/records?kind=students` |
| Trainers | Same shared Admin UI | Same tenant-scoped API | `...?kind=trainers` |
| Courses | Same shared Admin UI | Same tenant-scoped API | `...?kind=courses` |
| Enrollments | Same shared Admin UI | Same tenant-scoped API | `...?kind=enrollments` |
| Team/family invitations and trainer linking | Existing SaaS pages | Existing SaaS membership APIs | `/workspace/*` |
| Academy email | Existing tenant Academy settings | Existing tenant-scoped backend | `/[academySlug]/manage/email` |

For newly invited owners, only this certified subset is currently linked. Original global Admin pages remain unchanged and available to existing legacy users.

## Remaining original Academy workflows — NOT certified for invited SaaS owners

| Original legacy pages | Next integration requirement |
|---|---|
| `app/admin/students/[id]`, `students/new`, `onboarding/**` | Map full forms, guardians, family onboarding and related records to tenant-scoped CRUD and access rules |
| `app/admin/trainers/[id]`, `trainers/new` | Trainer profiles, availability, credentials and module assignment with organization ownership |
| `app/admin/courses/[id]`, `courses/new`, `cohorts/**`, `batches/**` | Full course/catalog/cohort operations and template ownership checks |
| `app/admin/enrollments/[id]` | Enrollment lifecycle, holds, session accounting and cross-tenant student/course/trainer validation |
| `app/admin/classes/**`, `schedule`, `scheduling-v2`, `cohort-scheduling` | Class delivery, attendance, schedules, instructor ownership and Zoom joins |
| `app/admin/progress/**` | Observations, projects, alerts and learner-family record isolation |
| `app/admin/finance`, `invoices`, `trainer-finance/**` | Payments, personal/financial data isolation, Razorpay, invoices and payroll; prohibit cross-tenant mutation |
| `app/admin/messages/**`, `notifications`, `reminders`, `community` | Thread membership, notification recipients, SMTP routing and owner/team visibility |
| `app/admin/zoom/**`, `alerts`, `audit`, `system-logs` | Resource ownership, recordings, audit scope, administrative capabilities |

Do **not** add these legacy destinations to `tenantAcademy` navigation until the requested owner and role can perform their actions through independently authorization-checked tenant services.

## Release gates for each remaining feature batch

1. Identify legacy page and all API/RPC/repository reads and writes, including background, realtime and export paths.
2. Check selected organization, active membership, role/capability, module entitlement, subscription, record ownership, cross-tenant identifiers, and stale organization selection.
3. Reuse original UI components with tenant-safe data adapters; do not give SaaS owners a `profiles.admin` global role.
4. Check original legacy user regressions and prevent exposing foreign students, trainers, class records, payouts or messaging.
5. Pass source contracts, typecheck, Next.js build and authenticated DEV-only two-tenant E2E before enabling the route.

## Environment boundaries

- DEV Supabase project: `uzzuquxeeqonxeqcuohh`
- PROD Supabase project must not be modified.
- Do not merge or deploy without approval.

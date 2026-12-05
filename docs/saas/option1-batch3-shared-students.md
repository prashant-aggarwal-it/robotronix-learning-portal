# Robotronix Option 1 — Batch 3 Shared Academy Student Directory

## Scope
DEV only, branch `fix/platform-admin-customer-hub-audit`. No CRM, Tasks, Super Admin, production, merge or deployment changes.

The canonical rich Student Directory and profile are:
- `features/academy/students/StudentDirectory.tsx`
- `features/academy/students/StudentProfile.tsx`
- `components/admin/StudentForm.tsx` (original form, shared)

Legacy route adapters:
- `/admin/students`
- `/admin/students/[id]`
- `/admin/students/new` (original wrapper, shared StudentForm)

Tenant route adapters:
- `/[academySlug]/manage/students`
- `/[academySlug]/manage/students/[id]`
- `/[academySlug]/manage/students/new`

`/manage/records?kind=students` is redirected only **after verified access** to the shared Student Directory. Other record kinds keep their existing routes.

## Original capabilities inventoried
- Full learner directory, updated/name/grade/status/course/trainer/delivery/progress sorting.
- Name/school/city/parent search, course/trainer/learning-status/delivery filters, reset, pagination and page size.
- KPI counts, paused enrollment notice, profile-incomplete indicators.
- Workbook export scopes (filtered, current page, active, all).
- Detailed learner profile and guardian form: DOB, school, city, country, timezone, address/billing, family contacts, parent login email, interests, source, class preferences, edit/delete/validation.
- Original legacy detail includes complete enrollment/course/trainer history, next classes, attendance/progress, family onboarding and student/parent portal access.

## Implemented and security-certified in Batch 3
- **One** original Student Directory component and **one** original StudentProfile component; legacy and tenant routes reuse both.
- **One** original StudentForm, with injected organization-scoped data operations only for tenants; original global Admin repository paths retained for legacy.
- Authenticated, subscription- and capability-verified student/guardian list/get/create/update/delete via `/api/platform/academy-students`; no caller-selected org or foreign student ID is trusted.
- Service-only `public.saas_academy_student_profile_v1` with atomic student + guardian mutation, SaaS ownership links and create/update field validation. No exposed anonymous/authenticated RPC execution rights.
- Guarded deletion checks every student FK dependency to avoid cascading academic, billing, family, notification, project or communication history.
- New owner/admin tenant profile uses the original StudentForm. Legacy profile keeps its original complete related-workflow panels.
- Tenant Student Directory looks up courses/trainers/enrollments only through existing server-authenticated tenant Academy service; never via legacy global Admin read functions.
- New SaaS owners never receive global Admin profile privileges, legacy `/admin` links or unverified parent/schedule/finance panels.

## Not yet equivalent / must not claim full parity
- Tenant course-hour progress, timetable, cohort enrichment, complete enrollment export and invoicing are **not yet certified** in this batch. Limited enrollment summaries are shown; progress metrics are deliberately labelled unavailable, and tenant workbook exports only scope-certified student records.
- Tenant detail intentionally withholds `FamilyStudentAccess`, `PortalAccessPanel`, legacy onboarding links, billing, Zoom and unverified progress/schedule controls. They remain intact for original legacy users.
- Tenant-created learner validation uses the original form; back-end enforces required identity/guardian fields and allowed statuses. Additional validation and international phone/timezone edge cases require follow-up as full schema parity work continues.
- Broader role-specific Trainer/Parent/Student Academy experiences were not redesigned.

## Required verification
- Platform and Academy source contracts, typecheck, build.
- DEV authenticated two-tenant synthetic rich student creation, read, edit, directory, foreign-ID denial, role denial, expiry denial.
- Browser original directory/form route parity and no global Admin links.
- Historical role, CRM, Tasks, Super Admin, invitation/revocation regression suite.

This batch should be reported as complete only for the student directory and student profile operations **explicitly verified**, not as full tenant migration of scheduling, finance or parent-access workstreams.

## Deploy and release constraints
All SQL migrations are DEV-only; no automatic production deployment. Read the migration and DEV migration ledger before applying to another environment. Any additional shared Academy feature is a later batch requiring its own data-access audit, acceptance tests and explicit release approval.

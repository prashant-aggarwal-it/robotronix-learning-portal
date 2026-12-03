# Option 1 / Batch 1 — Academy tenant subscription authorization

## Scope and environment
- Development branch only: `fix/platform-admin-customer-hub-audit`
- DEV Supabase project: `uzzuquxeeqonxeqcuohh`
- Production, CRM, Tasks, Super Admin, deployments and merges were not modified.
- Security migration for eventual review: `database/saas/102_option1_verified_academy_subscription_boundary.sql`
- The migration has NOT been deployed to production.

## Reproduction and root cause
An authenticated synthetic School B administrator with a DEV QA trial could:
1. Read their School B student using the Supabase PostgREST Data API while subscribed (expected).
2. Expire the QA trial using the guarded, service-role-only DEV fixture.
3. Observe HTTP Academy and service-only `saas_academy_v1` RPC deny access (expected).
4. Still read the student's row directly through authenticated Supabase PostgREST (confirmed bypass).

Initial DEV failed test: [GitHub Actions run 47125056809](https://github.com/prashant-aggarwal-it/robotronix-learning-portal/actions/runs/47125056809). Its logs include a passing active REST read, passing expired HTTP/RPC denials, and a failing expired REST denial.

The server entitlement RPC combines module enablement with `public.saas_subscription_access_v1`, but original direct RLS predicates `saas.can_administer_selected_academy` and `saas.can_access_academy_record` did not enforce that subscription status. Restrictive tenant-boundary policies could therefore still allow owner-scoped rows when the trial expired.

## Final design
The verified final solution retains the original `saas.selected_academy_organization()` (active membership, active organization and Academy entitlement). Adding subscription evaluation inside that selector was tested and **rejected**: it denied legitimate active reads.

Instead, the canonical migration:
- Adds `public.saas_subscription_access_v1(o.id)` to `saas.can_administer_selected_academy()`.
- Adds the same subscription check to `saas.can_access_academy_record()` using its selected organization ID.
- Adds it to `saas.can_access_academy_dependent()` before dependent-resource ownership checks.
- Preserves legacy `public.is_admin()` semantics, restrictive RLS policies, existing grants, membership history and selected-org behavior.
- Does not widen service-role grants or expose new RPCs.

`saas.has_organization_membership()` intentionally remains unchanged: membership history is a revocation marker that prevents fallback into legacy Admin policies.

## Verification
- Existing platform Admin regression, TypeScript and Next.js build: [Actions run 47127253630](https://github.com/prashant-aggarwal-it/robotronix-learning-portal/actions/runs/47127253630) — passed.
- Authenticated DEV two-tenant E2E and membership invitation/revocation: [Actions run 47127253565](https://github.com/prashant-aggarwal-it/robotronix-learning-portal/actions/runs/47127253565) — passed.
- Expanded E2E asserts active / expired / restored direct PostgREST reads of synthetic students, trainers and courses, plus expired-denied / restored-permitted direct student UPDATE.
- Existing E2E also verifies role boundaries, cross-tenant foreign IDs and organization switching, and exercises CRM / Tasks alongside Academy.

The policy and function structure was inspected in DEV. These successful tests are not proof that every legacy and future table has adequate isolation.

## Exploratory DEV migration history
The DEV migration ledger contains these applied, chronological test attempts:
- `option1_direct_rls_subscription_guard`: first attempt.
- `option1_direct_rls_subscription_inline_guard`: revised attempt.
- `option1_restore_legacy_tenant_helpers_dev`: restoration after legitimate reads were denied.
- `option1_admin_subscription_guard_isolated`: successful Admin predicate correction.
- `option1_resource_subscription_predicates`: successful core and dependent resource corrections.

The exploratory SQL files were removed from the canonical release migration directory; **do not apply them to production**. The canonical single file represents the verified final state. Do not edit DEV migration history manually; reconcile environments explicitly before any future release.

## Remaining risks and follow-up
- Legacy `portal_system_logs`, `portal_job_runs`, `portal_alert_dispatches`, and `student_family_receipts` have legacy Admin read policies without an equivalent restrictive `saas_tenant_boundary` predicate. The first three do not include an organization ID. Determine intended platform vs tenant visibility and test actual access before modifying policies.
- Supabase security advisors report separately pre-existing anonymous/authenticated SECURITY DEFINER execute-grant findings and Auth leaked-password-protection warning; investigate each finding independently instead of blindly revoking privileges.
- This Batch 1 run does not prove role-specific negative access for every ancillary table under every subscription state. Cover family receipt exceptions, Zoom recordings, all finance and message paths as their shared Academy features are certified.
- No data model, CRM/Tasks UI, tenant onboarding or production deployment changes were performed in this batch.

## Release rule
Treat `database/saas/102_option1_verified_academy_subscription_boundary.sql` as the reviewed migration candidate only. Reapply and rerun authenticated security tests against a production-shaped staging clone before any production approval. Do not merge or deploy automatically.

# Revised Option 1 — Phase 1 acceptance gate

Baseline 2cb3db8c8159c4148b302a76706f0c8eca0737e3: Phase 1A–1D, green platform and DEV authenticated tests. Phase 1E adds actual browser XLSX checks across both synthetic organizations and all four directory scopes plus profile export. No schema or authorization widening.

## Acceptance criteria
- Existing platform, build, typecheck, security, export and authenticated DEV E2E gates green on the final commit.
- Downloaded workbook has Students, Enrollment History and Weekly Schedules; selected IDs and related names are present, foreign IDs and names absent. Profile export contains only selected learner. Guardian contact and existing calculation fields retained.
- Existing negative route/API, membership, expiry and original-role regressions remain enabled.
- No production change, merge or deploy. CI must complete before acceptance.

## Remaining scope for Phase 2
Reuse original dashboard and core pages in dependency order: read-only dashboard data sources, student profile dependent features, trainer full lifecycle and invitation visibility, courses/curriculum, enrollment/cohort lifecycle. Keep legacy routes and shared repository calculations. Do not treat Phase 1 read certification as mutation certification. Trainer invitation status remains explicitly unavailable in read-only tenant pilot; full portal provisioning is deferred. Academic operations, finance, communications and integrations retain later phase gates. No broad rewrite.

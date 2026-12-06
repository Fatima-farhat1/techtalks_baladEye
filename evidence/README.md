# BaladEye feature evidence

Collected on 6 December 2026 from the local application and repository. Frontend work belongs to **Fatima and Hussein**; backend work belongs to **Abbas and Afif**, as provided by the project owner. These are team-level attributions, not a claim that a particular person authored each individual file or change.

## About this snapshot

The repository was on `main` at commit `9c54324`. The working tree also contained existing uncommitted changes, including sign-in, access, moderation and tests. Screenshots and the offline test run reflect the local working tree and running development server; they do not establish what is deployed or already pushed. The feature links below point to the current repository files, which may change later. No API keys, account credentials, cookies or database contents are included.

## Screenshots: frontend (Fatima and Hussein)

| Evidence | What it shows | Limit |
|---|---|---|
| [English home and Geoapify map](screenshots/01-home-english.png) | Home page, map tiles, report markers and Geoapify attribution. | This shows map rendering, not every map interaction or geocoding response. |
| [Arabic home](screenshots/02-home-arabic.png) | The interface after selecting Arabic. | Static interface text alone does not prove a live DeepL call. |
| [Explore reports](screenshots/03-explore.png) | The public report exploration interface in Arabic. | The screenshot is one local state, not an end-to-end submission. |
| [Arabic contact form validation](screenshots/04-contact-validation-arabic.png) | Feedback after attempting to submit an empty contact form. | This is the contact form, not the resident report-upload form. |
| [English contact form validation](screenshots/05-contact-validation-english.png) | Specific messages for missing name, email, topic and message. | Shows client-visible feedback; no message was sent. |
| [Sign-in page](screenshots/06-sign-in.png) | The local sign-in screen, including current development changes. | Does not prove a successful Google sign-in. |

The municipality page redirected the unauthenticated browser to sign-in. No municipality screenshot or live DeepL response was captured during this collection.

## Implementation and test evidence

These links let reviewers inspect the actual code and existing automated test cases. They demonstrate implementation and test coverage, but test files alone do not prove that a test was run successfully.

| Feature | Frontend evidence — Fatima and Hussein | Backend or integration evidence — Abbas and Afif | Test coverage |
|---|---|---|---|
| Municipality assignments | [AssignedReports](../src/components/municipality/AssignedReports.tsx), [municipality pages](../src/app/(municipality)/municipality/) | [municipality API](../src/app/api/municipality/reports/route.ts), [client](../src/lib/api/municipality.ts) | [real client](../tests/e2e/municipality-real.spec.ts), [assigned reports](../tests/e2e/tb77-municipality-reports.spec.ts) |
| Progress and repair evidence | [ProgressUpdate](../src/components/municipality/ProgressUpdate.tsx), [RepairEvidence](../src/components/municipality/RepairEvidence.tsx) | [moderation service](../src/server/services/moderation.ts), [evidence photo route](../src/app/api/reports/%5Bid%5D/evidence-photo/route.ts) | [progress](../tests/e2e/tb78-progress-api.spec.ts), [repair evidence](../tests/e2e/tb81-repair-evidence.spec.ts), [storage](../tests/e2e/tb82-after-repair-storage.spec.ts) |
| Arabic and DeepL | [Arabic dictionary](../src/lib/i18n/dictionary.ts), [assigned reports](../src/components/municipality/AssignedReports.tsx) | [DeepL service and cache](../src/server/services/translate.ts), [report translation service](../src/server/services/report-translation.ts), [batch endpoint](../src/app/api/reports/translations/route.ts) | [translation](../tests/e2e/translation.spec.ts), [municipality Arabic](../tests/e2e/municipality-arabic.spec.ts), [Arabic interface](../tests/e2e/arabic.spec.ts) |
| Geoapify maps and location | [map canvas](../src/components/maps/MapCanvas.tsx), [location picker](../src/components/maps/MapPickerSurface.tsx) | [search and reverse geocoding integration](../src/lib/api/geocoding.ts) | [live maps](../tests/e2e/maps-live.spec.ts), [location](../tests/e2e/dialogs-and-location.spec.ts) |
| Resident report validation | [report form](../src/components/reports/ReportForm.tsx) | [report API](../src/app/api/reports/route.ts), [photo route](../src/app/api/reports/%5Bid%5D/photo/route.ts) | [form feedback](../tests/e2e/form-feedback.spec.ts), [report validation](../tests/e2e/tb73-report-validation.spec.ts) |
| Notifications and ratings | [notification menu](../src/components/layout/NotificationsMenu.tsx), [rating panel](../src/components/reports/RatingPanel.tsx) | [notification service](../src/server/services/notifications.ts), [rating route](../src/app/api/reports/%5Bid%5D/rating/route.ts) | [notifications](../tests/e2e/notifications.spec.ts), [ratings](../tests/e2e/ratings-summary.spec.ts) |

## Recorded test result

[Offline checks, 6 December 2026](test-results/offline-checks-2026-12-06.txt): **367 passed, 5 failed, 372 total**. The failures concern role and access expectations in TB-65 and TB-67. The log contains the individual assertions. They need review against the current uncommitted access changes; this evidence collection did not diagnose or fix them.

The earlier integration review recorded a production build, 372 passing offline checks, Geoapify checks and a municipality flow on an earlier state. Its full browser run had one failure and the affected tests passed on a focused rerun. See [the existing integration summary](../docs/backend-summary.md). Those historical results should not be represented as a passing full suite for the current working tree.

### Follow-up: five failures investigated

The five failures used the old rule that admins could not submit reports or use My Reports. The current working-tree routes intentionally allow admins, and the existing browser tests had already been updated for that policy. The offline tests were updated to match while retaining municipality-staff denial, role-change and ownership checks; an additional test verifies admin submissions use the admin's own identity.

[Offline checks after updating expectations](test-results/offline-checks-after-update-2026-12-06.txt): **373 passed, 0 failed**. This is an offline suite result, not a full browser-suite run.

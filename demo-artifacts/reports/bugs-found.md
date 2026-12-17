# Bugs and observations

No application defect was found by the lifecycle, authorization or responsive tests. Nothing in the
application source was changed. Below, **verified** means reproduced in a test or the recording;
**observation** means a design or UX point, not a failure.

| # | Severity | Kind | Finding |
|---|---|---|---|
| 1 | n/a (design difference) | verified | The brief expects the municipality to mark a report resolved. The app does not allow it: the municipality can only set progress (`in_progress`) and submit evidence; an administrator verifies the evidence to resolve. A municipality PATCH with `status: "resolved"` returns 400. This is documented in the code and was treated as the intended workflow. |
| 2 | Low | observation | The report form has no title field. The title is derived from the description, so the demo title is the cut-off first words ("A large pothole has developed on this road, creating difficulties for"). |
| 3 | Low | observation | The live location map opens zoomed out over all of Lebanon and the pin appears only after a click or search. Reaching a street needs the search box or several zoom steps. |
| 4 | Low | observation | Signed-in screens greet the user with the username (`rana_haddad`), not their full name. |
| 5 | Info | limitation | The Playwright run uses the e2e fake Google provider, fake DeepL, and an in-memory database. Real Google sign-in and Arabic auto-translation were not exercised in this recording. |

## Reproduction of #1
1. Sign in as the assigned municipality, `PATCH /api/reports/BE-1001/status` with `{"status":"resolved"}` → 400.
2. Only `POST /api/admin/evidence/BE-1001/approve` by an administrator (not the reporter) resolves it.
Covered by `tests/e2e/authorization.spec.ts` and `tests/e2e/report-lifecycle.spec.ts`.

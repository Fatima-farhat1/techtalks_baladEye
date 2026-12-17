# Test results

Environment: isolated stack (temporary MongoDB, fake Google and DeepL), installed Chrome, Windows 11.

## New specs (this work)
| Spec | Tests | Result |
|---|---|---|
| `report-lifecycle.spec.ts` (one ordered test, 7 named steps; run with `npm run test:lifecycle`, real municipality client) | 1 | **1 passed** (also passed 4 more times during development) |
| `authorization.spec.ts` | 6 | **6 passed** |
| `responsive.spec.ts` (resident / admin / municipality at 390x844, 768x1024, 1920x1080 + keyboard-only form) | 10 | **10 passed** |

What they cover: same report id through all stages; municipality gets 404 / empty list for pending and
approved-but-unassigned reports; resident cannot approve, assign or resolve (403); municipality cannot
approve (403), cannot see another municipality's report (404), cannot set `resolved` (400); approving
twice is a 409; assigning an unapproved report is a 409; an admin cannot validate their own report
(403); unauthenticated pages redirect and APIs return 401; guessed ids return 404; empty submission
shows the validation summary; a double click on Submit files one report; no horizontal overflow, console
errors, 5xx responses, non-aborted failed requests, broken images or unnamed buttons/links on the main screens.

## Whole suite (`npm run test:e2e`, default build, 10.4 min)
**363 passed, 2 failed, 6 skipped** (371 total). Skipped tests are the opt-in ones (real municipality
build, live maps, and similar); the lifecycle spec is among them and was run separately above.

| Failed in the full run | Re-run alone |
|---|---|
| `auth.spec.ts` "a newcomer chooses a username before their account is stored" (landed on /login instead of /dashboard) | **passes** |
| `seed.spec.ts` "seeds accounts and demo data that the screens can show" | **passes** |

Both pass when run alone in this working tree (14/14) and on a clean checkout of `origin/main` at
`6724752` (14/14, webpack build because Turbopack could not build from a linked checkout). They
appear to be timing- or load-dependent in the full run; `auth.spec.ts` ran before any of the new specs, so
the new files did not cause that one. The cause of the intermittent failure was not isolated.

## Other
- `npx tsc --noEmit` clean; `eslint tests` clean.
- Console errors / failed requests / accessibility: none found on the audited screens (see responsive spec). Not a full WCAG audit; no axe library was added.
- Not tested: real Google sign-in, real DeepL, production environment (by design).

# BaladEye demo recording and lifecycle tests

Presentation video and the reusable tests behind it. Everything runs against an **isolated** stack:
a temporary in-memory MongoDB (port 27427), the app on port 3417, a fake Google sign-in and a fake
DeepL. No real database, account or credential is used, and nothing is written to production.

## What was tested: the real lifecycle
resident submits (pending) → administrator **approves** → administrator **assigns** a municipality
(in progress; only now visible to the municipality) → municipality adds a progress note and submits
repair evidence ("Waiting Confirmation") → administrator **verifies** the evidence → **resolved** →
resident sees Resolved. The municipality cannot resolve a report itself; see `reports/workflow-verification.md`.

## Commands (PowerShell: use `npm.cmd` if options get dropped)
| Goal | Command |
|---|---|
| Lifecycle test (one ordered test, real municipality client) | `npm run test:lifecycle` |
| Authorization tests | `npm run test:authorization` |
| Responsive / accessibility tests (390, 768, 1920 px) | `npm run test:responsive` |
| Whole suite | `npm run test:e2e` |
| Start the demo server (build + isolated DB, live map) | `npm run demo:server` |
| Record the five scene clips (server must be up) | `npm run demo:record` |
| Process and combine the video, verify with ffprobe | `npm run demo:build` |

Regenerate the video: terminal 1 `npm run demo:server` (wait for "Ready"), terminal 2
`npm run demo:record` then `npm run demo:build`. Re-record on a fresh database each time (the recorder
resets it and creates the three accounts). While iterating on specs you can reuse a running server with
`E2E_REUSE_SERVER=1`, and skip rebuilding with `E2E_SKIP_BUILD=1`.

## Accounts
Three fictional accounts are created by `tests/demo/helpers/sessions.ts` (data in
`tests/demo/fixtures/demo-report.ts`): `rana.haddad@demo.test` (resident), `karim.admin@demo.test`
(admin), `beirut.crew@demo.test` (municipality, `m-beirut`). Each role signs in once via the e2e fake
Google provider and its cookies are stored per role in `demo-artifacts/.auth/` (git-ignored).

## Resetting demonstration data
Nothing persists: stopping `npm run demo:server` discards the temporary database. The recorder and
specs call `resetDb()`, which refuses to run unless the target is the local `*_e2e` database.

## Layout
- `videos/` the four scene MP4s and `baladeye-full-demo.mp4` (git-ignored, regenerate with the commands above)
- `screenshots/` stills of the key moments and a contact sheet
- `reports/` `test-results.md`, `bugs-found.md`, `recording-review.md`, `workflow-verification.md`, `video-probe.json`
- `raw/` per-scene recordings and marks (`session.json`), `logs/` server and suite logs

## Dependencies
Existing: `@playwright/test`, `tsx`, `mongodb-memory-server-core`, installed Google Chrome (or `PW_CHANNEL=chromium`).
Added (dev): `ffmpeg-static`, `ffprobe-static` for post-production. The live map needs
`NEXT_PUBLIC_GEOAPIFY_KEY` in `.env.local` and internet access; without it the offline picker is used
(the recording still works but the map is a placeholder).

## Code
- `tests/e2e/helpers/lifecycle.ts` one function per stage, shared by tests and recording through an `Actor`
- `tests/e2e/report-lifecycle.spec.ts`, `authorization.spec.ts`, `responsive.spec.ts`
- `tests/demo/` cinematic cursor and pacing, recorder, ffmpeg build, demo server launcher

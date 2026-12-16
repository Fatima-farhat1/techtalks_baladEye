# BaladEye: instructions for Claude

## Rules
1. **Never change any frontend design or feature unless the backend necessitates it.** If a change is
   necessary, keep it minimal and record it with its reason in the frontend-change table of
   `docs/backend-report.md`.
2. Record every backend change in `docs/backend-report.md`.
3. Every task gets a Playwright spec in `tests/e2e/` unless a test is truly pointless (say why).
4. Read only the files a task needs. This file is the map; do not scan the whole codebase.

## What this is
Civic issue reporting for Lebanon. Next.js 16 App Router, React 19, TypeScript, Tailwind, zod 4 (`{ error }`, not `invalid_type_error`),
MongoDB (Mongoose 9, photos in GridFS), deployed on Vercel. No SQL, no Docker.

## Commands
- `npm run dev` (needs `MONGODB_URI` in `.env.local`)
- `npm run seed [-- --admin you@gmail.com]` (accounts) / `npm run seed -- --demo [--reset]` (PowerShell: `npm.cmd`, else options are dropped)
- `npm run reports:add [-- --reporter you@gmail.com]`: starter reports with photos, filed by real resident accounts
- `npm run test:e2e`, or `npx playwright test tb75`. Own temporary MongoDB, builds into `.next-e2e`,
  port 3417. `E2E_SKIP_BUILD=1` reuses the last build.
- Type errors: `node --import tsx tests/e2e/start-server.ts --build-only` (a production build that
  leaves a running dev server's `.next` alone).
- Next reads `next.config.mjs`.
- Tests never call DeepL or Google: `tests/e2e/helpers/fake-deepl.ts` (port 3418) and `fake-google.ts`
  (OpenID provider on 3419) stand in for them. Sign in with `loginAs`/`apiAs`/`googleSignIn`.
- `npm run lint` (ESLint 9, 0 errors and 0 warnings expected).

## Map
| Path | Contents |
|---|---|
| `src/server/` | Backend only. `db.ts`, `http.ts` (`route()`, `HttpError`), `models/` (ratings: one per report and account), `auth/`, `domain/`, `validation/`, `services/`, `serializers/`, `storage/`, `seed/` |
| `src/server/services/` | `reports.ts` (create, list, filter), `moderation.ts` (all admin logic), `rating.ts` (any resident or admin, editable), `users.ts`, `notifications.ts` (residents via `transition()`; admins and municipalities too), `translate.ts` (DeepL + MongoDB cache), `rate-limit.ts`, `accounts.ts` (Google linking, username + password step; one username, English or Arabic), `staff.ts`, `messages.ts`, `flags.ts` |
| `src/auth.ts` | Auth.js (Google, plus username/email + password via `server/auth/password.ts`; JWT session holding the user id); `server/auth/session.ts` reads it |
| `src/app/api/**/route.ts` | Thin HTTP adapters: auth check, zod parse, call a service |
| `src/features/admin/` | Console. `actions.ts` -> `data/admin.service.ts` -> `moderation.ts` |
| `src/features/reports/` | Public explore. `data/reports.service.ts` |
| `src/lib/api/` | Browser calls for resident screens, notifications, ratings, support; municipality uses real APIs by default, with an optional development mock |
| `src/lib/i18n/` | Arabic: `dictionary.ts` (hand-written, wins), `t()`, `<T>`, `<Trans text="... {x}">`, `<Tx>`, `<Note>`; gaps come from `/api/translate`. New text needs an entry: `npx tsx scripts/check-i18n.ts` (`--unwrapped` finds unwrapped text) |
| `scripts/` | `seed.ts` (accounts, demo data), `add-reports.ts` (starter reports; photos in `report-photos/`), `check-i18n.ts` (Arabic dictionary gaps), `run-offline-checks.mjs` |
| `tests/e2e/helpers/` | `resetDb`, `createUser`, `createReport`, `apiAs`, `loginAs`, test files |

Server components and actions call services directly (never `fetch` the app's own API).
`server/models`, `server/services` and `server/seed` must not import
`next/*` at runtime (tests and scripts load them).

## Conventions
- Public report id is `BE-1001` (`code`), used as `id` everywhere.
- Stored statuses: pending, under_review, approved, in_progress, resolved, rejected.
  `waiting_confirmation` is derived (in_progress + pending evidence). Never store it on a report.
  The one exception is the display `status` on a notification (`server/models/notification.ts`).
- Stored categories: pothole, road, streetlight, garbage, water, other. Resident screens use
  `IssueCategory` names (`server/domain/categories.ts`).
- A status change is one atomic `findOneAndUpdate` on the expected state (`transition()` in
  `moderation.ts`) that pushes history from `server/domain/history.ts`. A miss is 404 or 409.
- Check the role first in every route, server action and admin read. Server actions never redirect on
  failure; they return `{ ok: false, error }`.
- Serializers decide what leaves the server. Public output is an explicit allow-list.

## Ownership
TB-70, TB-77, TB-78 and TB-82 are integrated. Municipality screens use real data by default;
`NEXT_PUBLIC_MUNICIPALITY_MOCKS=true` selects sample data for development.

## More detail (read only when needed)
- `docs/backend-report.md`: tasks, API, setup, deployment, handoff to D, limitations. It has its own
  "Instructions for Claude" section (rule 1 above); keep the two in step.
- `docs/testing-guide.md` (manual checks for teammates), `docs/admin-api-contract.md`, `docs/explore-reports.md`

## Final-stage note
At the final stage of the project, the admin can report and have all resident functions, but is not allowed to validate his own reports.

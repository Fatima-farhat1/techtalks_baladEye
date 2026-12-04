# BaladEye backend report

Branch `Abbas-BackendSprint3`. Written 29 November 2026. Merged into `main` on 4 December 2026, together
with main's notifications, Arabic and rating-panel work (see [Merge with main](#merge-with-main-4-december-2026)).

## Instructions for Claude
**Never change any frontend design or feature unless the backend necessitates it.** Record every
necessary change in [Frontend changes](#frontend-changes-and-why) with its reason. Project context is
in `CLAUDE.md` at the repository root; read this report only for the detail you need.

## Summary

| Task | What it does now | Spec in `tests/e2e/` |
|---|---|---|
| TB-38 | Admin screens work on the database, with server-side access control | `tb38-admin-console` |
| TB-64 | Current user profile API (`GET /api/auth/me`) | `tb64-current-user` |
| TB-71 | Reports filter by category and status | `tb71-filtering` |
| TB-72 | Report locations must be in Lebanon | `tb72-coordinates` |
| TB-73 | Submissions and photos are validated on the server | `tb73-report-validation` |
| TB-74 | Pending reports review API | `tb74-pending-review` |
| TB-75 | Approve and reject reports | `tb75-approve-reject` |
| TB-76 | Assign reports to a municipality | `tb76-assignment` |
| TB-83 | Repair verification API | `tb83-repair-verification` |
| TB-84 | Approve and reject repair evidence | `tb84-evidence-decisions` |
| TB-85 | Residents rate a repair (API only) | `tb85-repair-rating` |
| TB-86 | Rating eligibility rules | `tb86-rating-eligibility` |
| Notifications | main's bell reads status updates stored in MongoDB | `notifications` |
| Translation | English -> Arabic with DeepL, cached in MongoDB | `translation` |
| Ratings panel | main's rating panel reads and writes the database | `ratings-summary` |
| Merge | main's new screens work on the backend | `merge-smoke` |

Also built because those tasks need it: database layer, real login, photo storage, seed script
(`auth`, `seed` and `smoke` specs). All 83 tests passed on 29 November 2026 against a production build
on Windows. **Not yet deployed to Vercel or tested against MongoDB Atlas.**

## Run it
```bash
npm install
cp .env.example .env.local     # set MONGODB_URI (a local MongoDB or Atlas); DEEPL_API_KEY for Arabic
npm run seed -- --demo         # accounts + demo reports (empty database; add --reset to wipe first)
npm run dev
```
On Windows PowerShell use `npm.cmd run seed -- --demo`: plain `npm` silently drops the options.

Demo accounts on a local database (password `password1`): `taken@admin.com` (admin),
`resident@baladeye.test`, `municipality@baladeye.test`. Sign in at `/login`.

## Test it
Step-by-step checks for the team: [testing-guide.md](testing-guide.md).

```bash
npm run test:e2e                 # all specs
npx playwright test tb75         # one spec
```
- The run starts its own temporary MongoDB (port 27427), builds into `.next-e2e` and serves on port
  3417. Your database and a running `npm run dev` are not touched.
- It uses the installed Google Chrome. Without it: `npx playwright install chromium`, then set
  `PW_CHANNEL=chromium`.
- It uses an installed MongoDB server on Windows if there is one (override with
  `MONGOMS_SYSTEM_BINARY`); otherwise a MongoDB download of several hundred MB happens once.
- `E2E_SKIP_BUILD=1` reuses the last build while editing specs.

## Deploy to Vercel
1. Set `MONGODB_URI` (Atlas), `SESSION_SECRET` (long random string) and `DEEPL_API_KEY` (DeepL API Free
   key, ends in `:fx`; without it the site stays in English plus the hand-written dictionary). Leave `NEXT_PUBLIC_API_URL`
   empty and keep both mock flags unset or `true`.
2. In Atlas, allow network access from Vercel, and place the Vercel function region near the cluster.
3. Create the accounts from your computer, with a strong password. In PowerShell:
   `$env:MONGODB_URI="<atlas uri>"; $env:SEED_PASSWORD="<strong password>"; npm run seed`
   Never put demo accounts with `password1` on a public database.

## How it is built
Pages and server actions -> `src/server/services` <- `/api` route handlers. The app never calls its
own API from the server.

- **Stack:** Next.js 16 and zod 4 (upgraded on main; the backend was ported in the merge).
- **Database** (Mongoose): `User`, `Report`, `Flag`, `LoginAttempt`, `Counter`, `Notification`,
  `Translation`, `TranslationQuota`. One `Report` document
  holds rejection, assignment, evidence, rating and history. Public ids look like `BE-1001`.
- **Statuses:** pending, under_review, approved, in_progress, resolved, rejected.
  "Waiting confirmation" is derived (in progress with pending evidence).
- **Status changes** are single atomic updates on the expected state; a late or double decision gets 409.
- **Photos:** GridFS, JPG/PNG, at most 4 MB, served by `/api/reports/[id]/photo` and `/evidence-photo`
  after an access check.
- **Notifications:** `transition()` in `services/moderation.ts` (every status change) creates one for
  the reporter. Best effort: a failed insert is logged and never fails the decision.
- **Translation:** `services/translate.ts` sends text missing from the cache to DeepL in one request
  and stores the result keyed by a hash of the text. Text DeepL detects as Arabic is kept as written.
- **Login:** scrypt password hashes, signed httpOnly `SameSite=Lax` cookie (30 days with "Keep me
  logged in", otherwise until the browser closes, at most 12 h), role read from the database,
  3 wrong passwords lock an email for 5 minutes.

## API
Admin endpoints: `docs/admin-api-contract.md`. Errors are `{ message, attemptsLeft? }`.

| Method and path | Who | Notes |
|---|---|---|
| `POST /api/auth/login`, `/register`, `/logout`, `/forgot-password` | anyone | Sign-up creates residents. Forgot password sends nothing yet |
| `GET /api/auth/me` | signed in | `{user: {id, fullName, email, role, district}}`, read from the database; 401 when signed out |
| `POST /api/reports` | resident | multipart `category, description, latitude, longitude, address, photo` |
| `GET /api/reports/mine?status=&category=` | resident | |
| `GET /api/reports/[id]` | reporter, admin | others get 404 |
| `GET /api/reports/[id]/photo` | public reports: anyone; else reporter, admin | |
| `GET /api/reports/[id]/evidence-photo` | reporter, admin; anyone once approved on a public report | |
| `GET /api/public/reports?status=&category=`, `/[id]` | anyone | approved, in progress, waiting confirmation, resolved |
| `GET /api/reports/[id]/rating` | the reporter | `{eligible, reason?, rating}` |
| `POST /api/reports/[id]/rating` | the reporter | `{stars 1-5, comment?}`, once |
| `PUT /api/reports/[id]/rating` | the reporter | same rules as POST, answers with the summary (main's panel) |
| `GET /api/reports/[id]/ratings` | anyone, public reports | `{average, count, mine, recent}`, never who rated |
| `GET /api/notifications` | signed in | own notifications, newest 20, and `unread` |
| `POST /api/notifications/read` | signed in | `{ids?}`; no ids marks all; others' ids are ignored |
| `POST /api/translate` | anyone | `{texts}` (1-50, each up to 300 characters) -> `{translations}`; new text limited per visitor per day (`TRANSLATE_DAILY_CHARS`, default 5000) |
| `GET /api/reports/[id]/translation` | whoever may see the report | `{title, description, translated}` in Arabic |

## Changes by step
- **Harness and build fix:** Playwright setup; the production build, which failed on `main`, now passes.
- **Data foundation and login:** `server/db.ts`, models, GridFS, seed; real accounts replace the mock
  login and the hardcoded admin credentials (`ADMIN_*` variables are gone).
- **TB-73:** description 20-500 characters, known category, address required, one non-empty JPG/PNG up
  to 4 MB checked by its first bytes, requests over 4.5 MB refused; rejected uploads store nothing.
  Resident submit, My Reports, dashboard and report pages use the database.
- **TB-72:** Lebanon bounding box (edges included). It is a rectangle, so some points just across the
  border pass. The city is derived from the coordinates (nearest listed city within 15 km, else
  "Lebanon", which then appears as a choice in the explore location filter).
- **TB-71:** comma lists or repeated parameters; unknown values are 400; public lists can never return
  private reports. Explore pages and the home map read the database; their dropdowns are unchanged.
- **TB-74:** list (newest first, with reporter, history, open flags), detail, overview counts.
- **TB-75:** only pending or under review; reason from the list; "Other" needs a message.
- **TB-76:** only approved reports; sets in progress; clears evidence left from an earlier assignment.
- **TB-83:** evidence list and detail; the pending list only holds reports still in progress.
- **TB-84:** approve resolves, reject keeps in progress. Fixes a mock bug where approving old evidence
  republished an unpublished report.
- **TB-38:** `admin.service.ts` calls the database; every admin read and action checks the admin role
  (previously nothing did); flag dismiss and unpublish APIs; mock stores deleted.
- **TB-86 / TB-85:** only the reporter, only when resolved with approved evidence, once and final.
- **TB-64:** `GET /api/auth/me` returns the signed-in user from the database (so role or name changes
  and deleted accounts take effect at once), never the password hash, `no-store`. No frontend change:
  no screen calls it yet.
- **Merge with main (4 December 2026):** see [Merge with main](#merge-with-main-4-december-2026).
- **Explore links fix:** "Back to Reports", both "View on Map" links and the "Report not found" button
  pointed at `/reports`, which is a 404. They now go to `/explore` (spec `explore-links.spec.ts`).

## Frontend changes and why
Paths are under `src/`. None of these changes the design.

| File | Change | Reason |
|---|---|---|
| `app/(public)/{about,contact,faq,guidelines,how-it-works,privacy,report-misuse}/page.tsx` | Removed the unused `children` prop | `next build` failed |
| `features/admin/components/EvidencePill.tsx`, both evidence pages | Pill moved out of a page file | `next build` failed |
| `lib/api/auth.ts` | Calls the API, sends `remember` | Real login |
| `lib/api/client.ts` | Default API URL `/api`; a 401 outside `/auth/*` logs the browser out | Same-origin API, real sessions expire |
| `lib/session.ts` | `clearSession()` also calls logout | Only the server can delete the cookie |
| `lib/api/reports.ts` | Calls the API; sample `store` kept for municipality screens | Database wiring |
| `lib/api/municipality.ts` | Own switch `NEXT_PUBLIC_MUNICIPALITY_MOCKS`; `getAssignedReport` | Stays on sample data |
| `app/(municipality)/municipality/reports/[id]/page.tsx` | Uses `getAssignedReport` | Sample ids are not in the database |
| `lib/constants.ts`, `components/info/FaqList.tsx`, `app/design-system/page.tsx` | Photo limit 10 MB -> **4 MB** | Vercel refuses requests over 4.5 MB |
| `features/reports/data/reports.service.ts` | Reads the database | Database wiring |
| `features/reports/components/ReportImage.tsx` | `unoptimized` for `/api/` photos | The optimizer sends no cookie and would cache private photos |
| Both explore `page.tsx`, `app/admin/(console)/layout.tsx` | `dynamic = "force-dynamic"` | No stale or build-time data |
| `features/admin/types.ts`, `app/admin/(console)/evidence/[id]/page.tsx` | Distance optional; hidden when unknown | Real uploads have no distance |
| `features/admin/data/admin.service.ts`, `auth.ts`, `auth-actions.ts`, `actions.ts` (comment) | Database and real sessions, same signatures | TB-38 |
| Deleted `features/reports/data/{store,mock-reports}.ts`, `features/admin/data/mock-admin.ts` | Demo data moved to `server/seed/` | Replaced by the database |
| `app/(public)/explore/[id]/page.tsx`, `explore/[id]/not-found.tsx`, `explore/(list)/page.tsx` (comment) | Links `/reports` -> `/explore` | Bug fix requested by the owner of this branch (not required by the backend) |

| `app/page.tsx`, `app/(municipality)/municipality/map/page.tsx`, `app/admin/(console)/map/page.tsx` (main's) | `dynamic = "force-dynamic"` | They read the database; the build tried to prerender them and failed |
| `components/layout/NotificationsMenu.tsx` (main's) | Items and read state from `GET /api/notifications` instead of `getMyReports()` + localStorage; markup unchanged | Notifications stored in the database |
| `lib/api/notifications.ts` (new) | API calls for the bell | Same |
| `lib/i18n/LanguageProvider.tsx` (main's) | `t()` asks `/api/translate` for strings missing from the dictionary and caches the answers in localStorage; the dictionary still wins | Auto-translation |
| `lib/i18n/T.tsx`, `components/reports/TranslatedText.tsx` (new) | `<T>` = `t()` for server components; `<TranslatedText>` shows a report's title or description in Arabic | Same |
| `app/(public)/explore/[id]/page.tsx`, `components/reports/ReportDetails.tsx` | Title and description wrapped in `<TranslatedText>`; the public page's labels in `<T>` | Same |
| `lib/api/ratings.ts` (main's) | Calls the API whatever `NEXT_PUBLIC_USE_MOCKS` says; mock store removed | The flag stays `true` for the contact forms |

Config: `next.config.mjs` and the new `tsconfig.e2e.json` give tests a separate build folder.

## Merge with main (4 December 2026)
`origin/main` had gained notifications, Arabic (dictionary + `t()` + right-to-left), a rating panel,
a back button, a municipality shell, map pages, and **Next.js 16 + zod 4**. Merged into this branch,
then `main` was moved to the result.
- Conflicts: `next.config.mjs` (kept main's `/reports` redirects and the test build switch),
  `package.json` (main's versions plus the backend's packages), the public report page (main's
  version plus `force-dynamic`), the lockfile (regenerated).
- zod 4: the server schemas use `{ error }` instead of `invalid_type_error`/`required_error`/`errorMap`;
  `signupSchema.innerType()` became `signupSchema.shape` (a refined object keeps its type in zod 4).
- Specs changed for main's screens: `explore-links` (back button instead of "Back to Reports"),
  `tb71-filtering` (the home page now loads reports on the server).
- Ratings: main's panel expected a public summary and editable ratings. The backend serves the summary
  but keeps TB-85: only the reporter rates, once, final ("Update rating" then answers 409).

## Handoff to teammate D
Share these commits before starting, to avoid conflicts in `server/models/report.ts`, `lib/api/*` and
`package.json`.

| Task | Where to plug in |
|---|---|
| TB-70 status history | History is embedded in the report and created only by `server/domain/history.ts` |
| TB-77 municipality reports | `assignment.municipalityId` (indexed), `user.municipalityId`, extend `domain/access.ts` |
| TB-78 progress updates | Event `progress`; `PATCH /api/reports/[id]/status`. **Decide first:** assigning already sets in progress, so "Mark as In Progress" never appears for real reports |
| TB-82 evidence upload | `POST /api/reports/[id]/repair-evidence`; reuse `storage/upload.ts` and `savePhoto`; require status in progress, the assigned municipality and no pending evidence; never store `waiting_confirmation` |

Use the folder name `[id]` for new report routes. Set `NEXT_PUBLIC_MUNICIPALITY_MOCKS=false` only when
list, detail, progress and evidence all exist.

## Limitations
- Until TB-82, real municipalities cannot upload evidence, so outside demo data nothing can be resolved
  or rated. Municipality screens do not show real reports.
- Only the reporter can rate, so a summary has at most one rating. Residents cannot create flags.
- Auto-translation covers text wrapped in `t()`/`<T>` and the title and description on the two report
  detail pages; report lists, cards and notifications show what residents wrote. Most screens still
  have unwrapped English text. Machine translations of interface text are unreviewed; add a
  dictionary entry to override one.
- Notifications go to the reporter only; admins and municipalities get none. Contact and misuse forms are still mock.
- No password reset email, no rate limit on sign-up or report submission, no pagination.
- Someone who knows an email can lock it for 5 minutes with wrong passwords.
- Photos are not resized (thumbnails load the full file) and keep their EXIF data, which may include
  GPS position.
- A free Atlas cluster (512 MB) holds roughly 120 photos of the maximum size.
- A public photo may stay in a browser cache for up to 60 seconds after unpublishing.

## Test results after the merge (4 December 2026)
- 110 of 110 Playwright tests pass against a production build (Next.js 16) on Windows; the type check
  passes. DeepL is replaced by a fake server in tests, so real DeepL output is untested.

## Test and audit results (29 November 2026)
- 83 of 83 Playwright tests pass; the type check passes.
- A link scan of the running app found no broken links after the explore fix; all public photos loaded.
- `npm audit` reports 3 findings, all in versions already on `main`:
  - `zod` 3.25.76 (high: memory use with oversized constrained collections). The code defines no
    array, set or map schemas, so it appears not to apply. Fix is Zod 4, a breaking change.
  - `postcss` 8.4.31 bundled in `next` (high; flags `next` too). Used on our own CSS at build time. The
    offered fix is Next.js 16, a breaking change.
  - Do not run `npm audit fix --force`; plan these upgrades separately.
  - Update 4 December 2026: main upgraded to zod 4 and Next.js 16, so both findings are resolved.
- Not covered by tests: Vercel, Atlas, browsers other than desktop Chrome, mobile layouts, Google
  Maps, login lock expiry, cookie lifetimes, performance under load.

## Existing problems left alone (frontend, not required by the backend)
- `app/(public)/Layout.tsx` has a capital L, so Next.js likely ignores it.
- Explore search says it matches report IDs but does not.
- `/admin/login` alone returns to `/login`, because the console frame also reads the browser session.
- Rejecting evidence says the municipality "will be asked to resubmit"; no such notice exists.
- ESLint is not installed.

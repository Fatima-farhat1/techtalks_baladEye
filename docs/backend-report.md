# BaladEye backend report

Branch `Abbas-BackendSprint3`. Written 29 November 2026. Merged into `main` on 4 December 2026, together
with main's notifications, Arabic and rating-panel work (see [Merge with main](#merge-with-main-4-december-2026)).

The sections below include historical implementation notes. For current setup and integration status, use [backend-summary.md](backend-summary.md) and [testing-guide.md](testing-guide.md).

## Instructions for Claude
**Never change any frontend design or feature unless the backend necessitates it.** Record every
necessary change in [Frontend changes](#frontend-changes-and-why) with its reason. Project context is
in `CLAUDE.md` at the repository root; read this report only for the detail you need.

## Summary

Integration update: Geoapify maps use `NEXT_PUBLIC_GEOAPIFY_KEY`. Municipality reports, progress and repair evidence use the real APIs by default; set `NEXT_PUBLIC_MUNICIPALITY_MOCKS=true` only for sample data. Flag unpublishing uses MongoDB transactions and therefore requires a replica set (including local development). Report, authentication, contact, misuse and evidence forms use the Zod 4 compatible form resolver. Report submission focuses a summary containing specific validation errors and surfaces server errors; invalid replacement photos are cleared.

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
cp .env.example .env.local     # MONGODB_URI, GOOGLE_CLIENT_ID/SECRET, AUTH_SECRET; DEEPL_API_KEY for Arabic
npm run seed -- --demo --admin you@gmail.com   # demo data + make your Google account an admin
npm run reports:add                            # starter reports with photos, filed by your resident accounts
npm run dev
```
On Windows PowerShell use `npm.cmd run seed -- --demo`: plain `npm` silently drops the options.

Sign-in is **Google only** (Auth.js). Sign in at `/login` (or `/admin/login`) with "Continue with
Google"; the first time, choose a username. `--admin you@gmail.com` makes that Google account an admin;
add more staff on the admin **Staff** page. The demo accounts (`admin@baladeye.test`,
`resident@baladeye.test`, `municipality@baladeye.test`) only own the demo data: `.test` addresses
can't be Google accounts, so nobody can sign in as them.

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
1. Set `MONGODB_URI` (Atlas), `AUTH_SECRET` (long random string; `SESSION_SECRET` also works),
   `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `DEEPL_API_KEY` (DeepL API Free
   key, ends in `:fx`; without it the site stays in English plus the hand-written dictionary). Leave `NEXT_PUBLIC_API_URL`
   empty and keep both mock flags unset or `true`.
2. In Atlas, allow network access from Vercel, and place the Vercel function region near the cluster.
3. In the Google OAuth client, add `https://<your site>` to the authorized JavaScript origins and
   `https://<your site>/api/auth/callback/google` to the authorized redirect URIs.
4. Make yourself the first admin, from your computer. In PowerShell:
   `$env:MONGODB_URI="<atlas uri>"; npm.cmd run seed -- --admin you@gmail.com`
   This also deletes password hashes left from before Google sign-in. Add other staff on the Staff page.

## How it is built
Pages and server actions -> `src/server/services` <- `/api` route handlers. The app never calls its
own API from the server.

- **Stack:** Next.js 16 and zod 4 (upgraded on main; the backend was ported in the merge).
- **Database** (Mongoose): `User`, `Report`, `Flag`, `Counter`, `Notification`, `Message`, `RateLimit`,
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
- **Sign-in:** Google only, through Auth.js (`src/auth.ts`). The session is an encrypted JWT in an
  httpOnly `SameSite=Lax` cookie (30 days) holding only the user id (or, before the username step,
  the verified Google identity). Role and profile are read from MongoDB on every request
  (`server/auth/session.ts`), so removing a staff role or deleting an account takes effect at once.
  No passwords are stored.

## API
Admin endpoints: `docs/admin-api-contract.md`. Errors are `{ message, attemptsLeft? }`.

| Method and path | Who | Notes |
|---|---|---|
| `/api/auth/signin/google`, `/api/auth/callback/google`, `/api/auth/csrf`, `/api/auth/session`, `/api/auth/signout` | anyone | Auth.js (Google). Sign-in needs Auth.js's CSRF token; only Google-verified emails are accepted |
| `POST /api/auth/logout` | anyone | Ends the session (clears the cookie) |
| Server action `signInWithPassword` (`/login`, `/admin/login`); Auth.js provider `password` (`/api/auth/callback/password`) | anyone | `{identifier: username or email, password}`; 10 tries per account and 50 per network per 15 minutes; one message for any wrong combination |
| Server action `changeMyPassword` (`/account/password`) | signed in | `{password, confirmPassword}` |
| `GET /api/auth/me` | signed in | `{user: {id, fullName, username, email, role, district}}`, read from the database; 401 when signed out or before the username step |
| Server action `saveWelcome` (`/welcome`) | signed in with Google | `{username (English), usernameAr (Arabic): at least one, password, confirmPassword, district?, terms}`; stores a newcomer's resident account, or completes an older account or staff invite |
| Server actions `addStaffAction`, `removeStaffAction` (`/admin/staff`) | admin | `{email, role: admin or municipality, municipalityId?}`; removal takes effect at once; not yourself, not the last admin |
| Server action `changeStaffRoleAction` (`/admin/staff`) | admin | `(id, {role, municipalityId?})`; admin <-> municipality staff or another municipality, at once; not yourself, not the last admin, 409 if unchanged |
| `DELETE /api/admin/reports/[id]`, server action `deleteReportAction` | admin | Deletes the report in any status, with its flags, notifications and GridFS photos; 404 when already gone |
| `POST /api/reports` | resident | multipart `category, description, latitude, longitude, address, photo`; 10 a day per resident |
| `POST /api/reports/[id]/flags` | signed in | `{reason, details?}` on a public report, once per user; 10 a day |
| `POST /api/reports/translations` | anyone | `{ids}` (1-50) -> `{[id]: {title, description, address, location, rejection, translated}}` in Arabic, only reports the caller may see |
| `POST /api/contact`, `POST /api/misuse-reports` | anyone | stored for the admin Messages page; 5 an hour per network; a misuse report naming a public report also flags it |
| `GET /api/admin/messages?status=`, `POST /api/admin/messages/[id]/handle` | admin | |
| `GET /api/reports/mine?status=&category=` | resident | |
| `GET /api/reports/[id]` | reporter, admin | others get 404 |
| `GET /api/reports/[id]/photo` | public reports: anyone; else reporter, admin | |
| `GET /api/reports/[id]/evidence-photo` | reporter, admin; anyone once approved on a public report | |
| `GET /api/public/reports?status=&category=`, `/[id]` | anyone | approved, in progress, waiting confirmation, resolved |
| `GET /api/reports/[id]/rating` | the reporter | `{eligible, reason?, rating}` |
| `POST /api/reports/[id]/rating` | the reporter | `{stars 1-5, comment?}`, once |
| `PUT /api/reports/[id]/rating` | the reporter | same rules as POST, answers with the summary (main's panel) |
| `GET /api/reports/[id]/ratings` | anyone, public reports | `{average, count, mine, recent}`, never who rated |
| `GET /api/notifications` | signed in | own notifications, newest 20, and `unread`; each has `type`, `link` and either `status` (residents) or `text` (staff) |
| `POST /api/notifications/read` | signed in | `{ids?}`; no ids marks all; others' ids are ignored |
| `POST /api/translate` | anyone | `{texts}` (1-50, each up to 300 characters) -> `{translations}`; new text limited per visitor per day (`TRANSLATE_DAILY_CHARS`, default 5000) |
| `GET /api/reports/[id]/translation` | whoever may see the report | `{title, description, address, location, rejection, translated}` in Arabic (`location`: address without the city; `rejection`: the moderator's message) |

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
- **TB-86 / TB-85:** only when resolved with approved evidence; since 13 December 2026 every resident and
  admin, one rating each, which they can change (see [Report limitations fixed](#report-limitations-fixed-13-december-2026)).
- **TB-64:** `GET /api/auth/me` returns the signed-in user from the database (so role or name changes
  and deleted accounts take effect at once), never the password hash, `no-store`. No frontend change:
  no screen calls it yet.
- **Merge with main (4 December 2026):** see [Merge with main](#merge-with-main-4-december-2026).
- **Explore links fix:** "Back to Reports", both "View on Map" links and the "Report not found" button
  pointed at `/reports`, which is a 404. They now go to `/explore` (spec `explore-links.spec.ts`).
- **Fixes after the merge (5 December 2026):** see [Fixes after the merge](#fixes-after-the-merge-5-december-2026).
- **Google sign-in (6 December 2026):** see [Google sign-in](#google-sign-in-6-december-2026).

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
| `lib/api/municipality.ts` | Own switch `NEXT_PUBLIC_MUNICIPALITY_MOCKS`; `getAssignedReport` | Real APIs by default; sample data when explicitly enabled |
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
| `components/ui/Modal.tsx` | `onClose` read through a ref; the focus effect depends on `open` only | Bug fix requested by the owner (frontend audit, 4 Dec): typing in a dialog kept only the first key, because every render moved focus out of the field. `tests/e2e/dialogs-and-location.spec.ts` |
| `components/reports/LocationPicker.tsx` | Checks `navigator.geolocation` before calling it | Bug fix requested by the owner (same audit): `getCurrentPosition()` returns `undefined`, so "Your browser doesn't support location." showed every time. Same spec |
| `app/(municipality)/layout.tsx`, `app/(resident)/layout.tsx`, new `server/auth/page-guard.ts` | Both layouts call `requirePageRole()` on the server; the unneeded `@ts-ignore` is gone | Requested by the owner (same audit): municipality pages were checked only in the browser. `page-access.spec.ts` |
| New `proxy.ts`, `lib/navigation.ts` (`loginPath`, `safeNextPath`), `components/auth/LoginForm.tsx`, `components/layout/RoleLayout.tsx` | Signed-out visitors go to `/login?next=<page>` and return there after logging in; `next` is followed only for a path on this site | Requested by the owner (same audit): "Report an Issue" led to the dashboard after login. The proxy only adds an `x-requested-path` header (a layout can't read the URL). `login-return.spec.ts` |
| `features/reports/site-links.ts`, `components/layout/SiteChrome.tsx` | Footer "Report misuse" links to `/report-misuse` (was `/contact`) | Requested by the owner (same audit). `site-pages.spec.ts` |
| `app/(resident)/dashboard/page.tsx` | The summary's optional parts are joined with "and" and always end with a period | Requested by the owner (same audit): with two parts the period was missing. `login-return.spec.ts` |
| `lib/session.ts` (`fetchCurrentUser`), `components/layout/{RoleLayout,PublicLayout,SiteChrome}.tsx`, `features/admin/components/AdminShell.tsx` | Confirm the user with `GET /api/auth/me`; a stale or forged browser copy is removed | Page access checked by the server (fixes after the merge) |
| `components/reports/RatingPanel.tsx`, `lib/api/ratings.ts` | The form shows only when the server says this user may rate; afterwards read-only | The panel offered "Update rating", which the server refuses |
| `components/auth/LoginForm.tsx`, `features/admin/auth-actions.ts` | A 429 shows the server's wait time | Login lock per email and network |
| New `app/(auth)/reset-password/page.tsx`, `components/auth/ResetPasswordForm.tsx`; `lib/api/auth.ts`, `lib/validation/auth.ts` | Reset page built from the existing auth parts | Password reset by email |
| `lib/api/support.ts`, `lib/validation/support.ts`, `components/info/{ContactForm,MisuseForm}.tsx` | Forms call the API; the topic lists moved to `lib/validation/support.ts` (shared with the server) | Contact and misuse forms stored |
| New `components/reports/FlagReportButton.tsx` on `app/(public)/explore/[id]/page.tsx` | "Report this" button and dialog (existing `Modal`, `Select`, `Textarea`) | Flags from the report page |
| New admin **Messages** page, `MessageActions.tsx`; `AdminShell.tsx` nav item and bell | Same layout as the Flagged page | Messages and staff notifications |
| `components/layout/NotificationsMenu.tsx`, `lib/api/notifications.ts` | Works for every role, uses each item's `link` and `text`, refreshes every 30 s | Staff notifications |
| About 70 screens and components in public, auth, resident and admin (not municipality) | Visible text wrapped in `t()`/`<T>`/`<Trans>`; a few server components became client components so they can translate; no markup or style change | Arabic everywhere (owner's choice) |
| `lib/i18n/{dictionary.ts,T.tsx,LanguageProvider.tsx}` | About 700 hand-written entries; `Trans`, `Tx`, `Note`; `t()` leaves Arabic text alone; the auto-translation queue drains in a loop | Same |
| `components/reports/TranslatedText.tsx` | Requests batched, one per list | Same |
| `lib/i18n/T.tsx` `LocalDate`; every date in public, resident and admin screens; `components/info/InfoPage.tsx` takes an ISO `updated` date | Dates follow the chosen language (Lebanese Arabic month names, Western digits); `lib/format.ts` stays for municipality screens | Owner: dates stayed English |
| Addresses and rejection messages in report lists, report pages and the admin console; `ErrorMessage` and `RejectionNote` accept a node as `message` | Shown through `TranslatedText` (`address`, `location`, `rejection` fields) | Owner: report pages stayed partly English |
| `src/app/(public)/Layout.tsx` (deleted), CSS-import `@ts-ignore` comments | Removed | Dead code; the type check passes without them |
| Municipality dashboard, shell, report details, progress and evidence; `components/reports/TranslatedText.tsx`, `components/ui/Feedback.tsx`, `lib/i18n/{dictionary,LanguageProvider}.tsx` | Arabic switch covers the municipality UI and sample report text; stable UI copy uses the dictionary, sample text uses the cached translation API in small batches, and dates use `LocalDate` | Sample report ids are absent from the database-backed report translation endpoint; the Arabic view previously left assigned reports untranslated |

| `app/(auth)/login/page.tsx`, `app/admin/login/page.tsx`; new `components/auth/GoogleSignInButton.tsx`, `SignInErrors.ts` | The email and password form is replaced by one "Continue with Google" button (same page layout); sign-in errors shown with the existing `ErrorMessage` | Google-only sign-in (owner's decision) |
| New `app/(auth)/welcome/page.tsx`, `components/auth/WelcomeForm.tsx` | "Choose your username" step (username, district, terms for residents) built from the existing `Input`, `Select`, `Checkbox`, `Button` | Newcomers pick a username before their account is stored |
| New `app/continue/page.tsx`; `app/(auth)/signup/page.tsx` redirects to `/login` | Where Google returns; sends people to `/welcome`, the page they asked for, or their home | Same |
| Deleted `app/(auth)/{forgot-password,reset-password}`, `components/auth/{LoginForm,SignupForm,ForgotPasswordForm,ResetPasswordForm,PasswordStrength}.tsx`, `app/admin/login/LoginForm.tsx`, `lib/api/auth.ts` | Removed | No passwords any more |
| New admin **Staff** page `app/admin/(console)/staff/page.tsx`, `features/admin/components/StaffControls.tsx`; `AdminShell.tsx` nav item | Same layout as the Messages page | Staff are added by Google email (owner's decision) |
| `components/auth/WelcomeForm.tsx`; `RoleLayout.tsx`, `PublicLayout.tsx`, `AdminShell.tsx`, `(resident)/dashboard/page.tsx`, admin Staff page | A "Username in Arabic" field; the header, menu, greeting and sidebar show the username in the chosen language instead of the Google name | Usernames in Arabic (owner's request) |
| `lib/session.ts`, `types/index.ts`, `features/admin/auth.ts`, `features/admin/auth-actions.ts` | `saveSession` and the password login action removed; `User` has `username` | Same |
| `components/reports/RatingPanel.tsx`, `lib/i18n/dictionary.ts` | Any resident or admin sees the form (prefilled, "Update rating" once rated); admins no longer stay on "Loading…"; the "only the reporter" message is gone | Ratings for everyone (13 December 2026) |
| `features/reports/lib/filters.ts` | Search also matches IDs as `#BE-1001`, `BE1001`, `be 1001`, `1001` and Arabic digits | The search box promised report IDs |
| `components/{info/ContactForm,info/MisuseForm,municipality/RepairEvidence,reports/ReportForm}.tsx`, `ui/Modal.tsx`, `layout/{Navbar,PublicLayout,SiteChrome}.tsx`, `maps/ReportsMap.tsx`, `reports/ReportDetails.tsx`, `lib/{api/client,hooks/useAsync,i18n/LanguageProvider}`, `features/admin/components/ui.tsx` | `useWatch` instead of `watch`, state adjusted during render, unused imports removed, a few justified `eslint-disable` lines; no visible change | Zero ESLint warnings (13 December 2026) |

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

## Fixes after the merge (5 December 2026)
Each item has a spec in `tests/e2e/`.
- **Page access** (`page-access.spec.ts`): resident pages are refused on the server before any HTML is
  sent; the shells confirm the user with `GET /api/auth/me` and drop a stale or forged browser copy.
- **Rating panel** (`ratings-summary.spec.ts`): asks `GET /reports/[id]/rating` first; only the
  reporter sees the form, once; afterwards the rating is read-only.
- **Abuse limits and photos** (`abuse-and-photos.spec.ts`): shared rate limits in MongoDB
  (`services/rate-limit.ts`, also used by the translation allowance). Login: 3 wrong passwords lock
  that network out of that email for 5 minutes; 20 from any networks in an hour lock the email for 15
  minutes, so a stranger can no longer lock someone out. Every photo is turned upright, fitted inside
  1600 px, saved as JPEG and stripped of all metadata, GPS included (`sharp`, `storage/photos.ts`).
- **Email, password reset, messages, flags** (`support-and-reset.spec.ts`): Gmail through nodemailer
  (`services/email.ts`); without settings it logs and sends nothing. Reset links are stored as a hash,
  last one hour and work once; a reset ends every older session (`iat` in the cookie vs the user's
  `passwordChangedAt`). Contact and misuse forms are stored and handled on the new admin **Messages**
  page. "Report this" on a public report page flags it.
- **Notifications for staff** (`staff-notifications.spec.ts`): admins hear about new reports, flags,
  messages and repair evidence; municipality accounts about reports assigned to them and rejected
  evidence. The bell is in the admin console too and refreshes every 30 s while the tab is visible.
- **Arabic** (`arabic.spec.ts`): the public, sign-in, resident and admin screens are wrapped in
  `t()`/`<T>`/`<Trans>` and have hand-written dictionary entries, as do status, category, city and
  municipality names and the form and server messages. `npx tsx scripts/check-i18n.ts` lists strings
  without an entry (`--unwrapped`: visible text not wrapped); the spec runs both. Report lists translate
  their reports' text with one request (`POST /api/reports/translations`). Municipality screens are D's
  and were not touched.
- **Arabic, follow-up:** addresses and moderators' rejection messages are machine translated like
  titles and descriptions (`services/report-translation.ts`, shared by both translation routes), and
  dates use `<LocalDate>`. A report whose translation failed (DeepL off or down) is asked again on the
  next page instead of staying English for the whole visit.
- **Code:** ESLint 9 with `eslint-config-next` (`npm run lint`, 0 errors; stylistic React rules are
  warnings). The unused `app/(public)/Layout.tsx` and the `@ts-ignore` above CSS imports were removed.

## Google sign-in (6 December 2026)
Email and password sign-in is gone; everyone signs in with Google through **Auth.js** (`next-auth`
5, `src/auth.ts`, route `app/api/auth/[...nextauth]`). Spec: `auth.spec.ts`.

- **Newcomers:** after Google, `/welcome` asks for a unique username in English (3-20 letters a-z,
  digits or _, stored lowercase) and one in Arabic (`usernameAr`, 3-20 Arabic letters, digits or _;
  no diacritics or tatweel, presentation forms and Arabic digits normalized, so `سمير_٢٠` is stored as
  `سمير_20`); names like `admin`/`مشرف` or containing `baladeye` are refused. The header, account
  menu, dashboard greeting, admin sidebar and Staff page show the username in the chosen language
  (`displayName`/`<UserName>` in `lib/i18n/T.tsx`; an account without an Arabic one shows the English
  one). Also an optional district
  and the guidelines/privacy checkbox. The account is stored in MongoDB only then
  (`services/accounts.ts` `completeWelcome`). Until then the session holds the verified Google
  identity and every page sends them back to `/welcome`; APIs answer 401.
- **Existing accounts and staff** are linked on their first Google sign-in by **verified** email
  (`linkGoogleAccount`): the Google account id is stored in `googleId`, and the account keeps its id,
  reports and role. Accounts without a username go through `/welcome` once. An email already linked
  to a different Google account is refused (`/login?error=AccountConflict`); so is an unverified one.
- **Staff:** an admin adds a Google email with a role on the new **Staff** page
  (`services/staff.ts`); that Google account gets the role when it signs in. Removing takes effect at
  once (roles are read from the database on every request): someone who never signed in is deleted,
  anyone else becomes a resident. An admin can't remove themselves or the last admin. The first admin
  comes from `npm run seed -- --admin you@gmail.com`.
- **Making an admin** (`addStaff`, `staff-admin-role.spec.ts`): the role is written to the `users`
  collection for a resident or for **municipality staff** (who before got "already staff"); the
  `municipalityId` is removed. The update only applies to the role just read and is checked, so the
  page never says "Made an admin." when MongoDB was not changed. An existing session gets the role at
  once.
- **Session:** Auth.js JWT strategy, encrypted httpOnly `SameSite=Lax` cookie, 30 days, holding only
  the user id. No Auth.js database adapter: our `users` collection stays the only user table.
- **Removed:** password hashes, login lock, sign-up limit, password reset and its emails
  (`nodemailer`, Gmail settings), `/api/auth/{login,register,forgot-password,reset-password}`, the
  `LoginAttempt` and `PasswordReset` models. `npm run seed` deletes stored password hashes and those
  collections. The old demo admin `taken@admin.com` (a real domain) is deleted; demo accounts now use
  `.test` addresses that can't be Google accounts.
- **Security notes:** sign-in uses Auth.js's CSRF token, PKCE and state checks; only Google-verified
  emails are accepted; the cookie holds no name or email; `next` return paths are limited to this
  site and never back into the sign-in steps. `AUTH_SECRET` (or `SESSION_SECRET`) is required in
  production. Auth.js 5 is published as a beta; the version is pinned (`5.0.0-beta.32`).
- **Tests:** `tests/e2e/helpers/fake-google.ts` (port 3419) is a small OpenID provider; the app's
  Google provider points to it through `GOOGLE_ISSUER` (tests only) and verifies its signed ID tokens
  as it would Google's. `loginAs`/`apiAs` sign in through it. The offline checks stand in for the
  Auth.js session (`tests/offline/helpers/session-stub.mjs`).
- **Env:** `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET`. Google OAuth client: authorized
  JavaScript origins `http://localhost:3000` and `https://<site>`; redirect URIs
  `http://localhost:3000/api/auth/callback/google` and `https://<site>/api/auth/callback/google`.

## Municipality integration handoff

TB-70, TB-77, TB-78 and TB-82 are integrated. Assigned reports, progress and repair evidence use the real backend by default. The municipality account must be linked to the municipality assigned to the report. Set `NEXT_PUBLIC_MUNICIPALITY_MOCKS=true` only when intentionally testing sample data.

Municipality report text uses the cached translation service when Arabic is selected. Keep handwritten interface translations and the language switch, and run the i18n checks when adding visible text. Photos are resized and stripped of metadata on upload.

## Limitations
- Municipality accounts must be linked to a municipality to access their assigned reports.
- Municipality screens and sample report text switch to Arabic. Report titles, descriptions, addresses,
  evidence comments and rejection messages use cached machine translation when needed; names remain as written.
  Translation needs `DEEPL_API_KEY` where the app runs (on Vercel too, not only in `.env.local`).
- Sign-in needs a Google account. Someone whose Google account is deleted and recreated with the same
  email gets a new Google id and is refused (AccountConflict); an admin must clear `googleId` by hand.
- Usernames can't be changed yet (no settings page).
- Rate limits use the first `x-forwarded-for` address, which Vercel sets; signed-out visitors behind one
  network share the contact and misuse limit (signed-in accounts each have their own). No pagination.
- Photos stored before 5 December 2026 keep their original size and metadata.
- A free Atlas cluster (512 MB) holds roughly 120 photos of the maximum size.
- A public photo may stay in a browser cache for up to 60 seconds after unpublishing.

## Starter reports with photos (16 December 2026)
Branch `report-photos`. Backend only; no frontend change.
- **Why:** the old reports shared three photos (pothole, streetlight, garbage), and the road, water and
  "other" reports had none. The team deleted them and wanted real reports, not demo data.
- **New command:** `npm run reports:add` (`server/seed/add-reports.ts`, `scripts/add-reports.ts`) adds the
  45 starter reports in `server/seed/reports-data.ts` to the database in `MONGODB_URI`. They are filed in
  turn by the resident accounts already in the database (never the `@baladeye.test` demo accounts), or by the
  accounts named with `--reporter you@gmail.com` (repeatable). Each reporter gets the usual notifications. No
  demo accounts or flags are created. A report whose title already exists is skipped, so it is safe to run again.
- **Photos:** every report, and each of the 6 pieces of repair evidence, has its own freely licensed
  Wikimedia Commons photo matching its category; evidence shows the repaired state. List with authors and
  licenses: `server/seed/report-photos.ts`; credits: `scripts/report-photos/CREDITS.md`. The first run
  downloads them (1280 px) into `scripts/report-photos/<key>.jpg`; commit that folder and later runs work
  offline. With no copy and no connection (or `SEED_OFFLINE=1`) the old generic photos stand in.
- **Two new reports:** `r-1009` open manhole (Hamra) and `r-1106` knocked-over speed sign (Hazmieh).
- **Demo seed:** `npm run seed -- --demo` builds its reports with the same code and photos.
- **Tests:** `report-photos.spec.ts` (in `playwright.logic.config.ts`, passed): every report and evidence has
  a photo and none is used twice. `add-reports.spec.ts`: real reporters only, every category, nothing added on
  a second run, unknown `--reporter` refused. `add-reports` and `seed` specs were not run here: the sandbox
  cannot download MongoDB.

## Report limitations fixed (13 December 2026)
Branch `fix/report-limitations`.
- **Ratings** (`ratings-everyone.spec.ts`, `tb85`, `tb86`, `ratings-summary`): their own `ratings` collection
  (`models/rating.ts`), one per report and account, editable (POST 201 first, 200 after). Residents and
  admins only; municipality staff did the repair. Average, count and the 5 latest comments, never who wrote
  them. Deleting a report deletes its ratings. An old rating stored on `report.rating` is moved across the
  first time that report's ratings are read, so nothing needs running after deploy (`npm run seed` moves them
  all at once). Assigning a report again deletes the earlier repair's ratings; saving an unchanged rating does
  nothing; the unique index is created before the first write. These follow-ups were merged without tests.
- **Contact and misuse limits** (`support-limits.spec.ts`): 5 an hour per account when signed in, per network
  otherwise; the two forms share it. All signed-in senders on one network are also capped at 30 an hour.
- **Explore search** (`explore-search.spec.ts`): matches report IDs in the forms people copy them.
- **Lint** (`lint-clean.spec.ts`): `npm run lint` reports 0 errors and 0 warnings. `components/explore/ExploreView.tsx`
  is unused code.
- **Offline checks:** 20 of 141 fail, the same ones as on `main` before this work (their `sharp` and
  `photoWidth` stubs are out of date).

## Test results after Google sign-in (6 December 2026)
- 293 of 298 Playwright tests pass against a production build on Windows (5 skipped, as before); the
  type check passes; `npm run lint` reports 0 errors (18 warnings); `check-i18n` finds no missing
  Arabic; the offline checks pass 372 of 372. Google is replaced by a fake OpenID provider in tests,
  so a real Google sign-in has to be checked by hand once the OAuth client is set up.

## Test results after the fixes (5 December 2026)
- 184 of 184 Playwright tests pass against a production build on Windows; the type check passes;
  `npm run lint` reports 0 errors (18 warnings); `check-i18n` finds no missing Arabic. Gmail and
  DeepL are replaced by fake servers in tests.
- Fixed during the run: `clientIp()` treated Next's `headers()` object as a request, which broke
  the admin sign-in page. `page-access.spec.ts` "cookie is gone" was flaky (the dashboard's own
  redirect cancelled the next navigation); the test now leaves the dashboard before clearing the cookie.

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
- `/admin/login` alone returns to `/login`, because the console frame also reads the browser session.

## Admins use resident functions (final stage)
- `POST /api/reports`, `GET /api/reports/mine` and the rating routes accept `resident` and `admin`; `(resident)/layout.tsx` lets admins in (`requirePageRole("resident", "admin")`).
- `moderation.ts` `assertNotOwnReport`: approving or rejecting a report, and approving or rejecting its evidence, returns 403 when `reporter.id` is the acting admin. Other admins may still decide.
- Frontend changes (needed by the above): admin nav lists the resident pages, the console sidebar links to them, and the review/evidence buttons are replaced by a note on an admin's own reports.


## Delete reports, change staff roles, municipality bell (7 December 2026, branch `testing`)
- `moderation.ts` `deleteReport`: removes the report (any status), its flags and notifications, and its report and evidence photos (photo deletion is best effort). Support messages that name the report are kept. `DELETE /api/admin/reports/[id]` and `deleteReportAction` call it.
- `staff.ts` `changeStaffRole` (validation `staffRoleChange`): changes a staff member's role or municipality in place, guarded on the role just read; refuses your own role, the last admin and an unchanged role. `listStaff` now returns `municipalityId`.
- Municipality notifications were already stored (`notifyStaff`), but the municipality frame had no bell, so nothing appeared.
- Frontend changes (needed by the above): a "Delete report" card and confirm dialog on `/admin/reviews/[id]` (`DeleteReportButton` in `ActionButtons.tsx`); a "Change role" button and dialog on each Staff row (`ChangeRoleButton` in `StaffControls.tsx`); `MunicipalityShell.tsx` shows the existing `NotificationsMenu` next to the language switch. New Arabic dictionary entries for the new text.
- Test: `tests/e2e/admin-delete-role-bell.spec.ts` (3 tests). Full suite: 298 passed, 5 skipped.

## Username + password sign-in (7 December 2026, branch `sign-in-testing`)
Owner's choices: older accounts keep (or change) their username; every role sets a password; a
forgotten password is replaced after signing in with Google (no reset emails); sign in with username
or email; passwords of 8+ characters with a letter and a number.
- **Sign-in:** `/login` and `/admin/login` show a username-or-email + password form above "Continue
  with Google", and a note that newcomers sign up with Google and then choose a username and
  password. An Auth.js Credentials provider with id `password` (`src/auth.ts`) checks
  `services/accounts.ts` `authorizePassword`: username (lowercase) or email, scrypt comparison in
  constant time (a dummy hash is checked when there is no such user), and only for accounts that
  are fully set up. Too many tries (10 per account, 50 per network, per 15 minutes, in the existing
  MongoDB rate-limit store) give "Too many sign-in attempts". The session is the same JWT cookie.
- **Storage:** `users.passwordHash` (`scrypt$N$r$p$salt$hash`, `server/auth/password.ts`, Node's
  scrypt, no new dependency) and `passwordSetAt`. The hash has `select: false`: only the session
  lookup and the password check read it, and it never leaves the server.
- **Sign-up and older accounts:** `/welcome` now also asks for a password and its confirmation.
  `needsWelcome` is true until an account has a username AND a scrypt hash, so every account made
  before this (residents and staff) is sent there once on its next Google sign-in, with its
  English and Arabic usernames filled in (it may keep or change them). Until then pages send it to
  `/welcome`, APIs answer 401 and the password form refuses it.
- **Change password:** `/account/password` (any signed-in role), linked from the account menu, the
  mobile menu, and the admin and municipality sidebars. Someone who forgot it signs in with Google
  and sets a new one there.
- **Seed:** `npm run seed` still removes hashes from the old (pre-Google) password system, but keeps
  current `scrypt$` ones. Seeded demo accounts have no password, so they set one on first sign-in.
- **Fix:** a refused password was detected by `error.name === "CredentialsSignin"`, which the
  production build minifies; it is now checked by the error's `type`.
- Frontend changes (needed by the above): new `PasswordSignInForm.tsx` and `ChangePasswordForm.tsx`
  (existing `Input`, `Button`, `ErrorMessage`); login and admin login pages gain the form, an "or"
  divider and the sign-up note; `WelcomeForm.tsx` gains the password fields, a new heading and a
  note for older accounts; "Change password" links in `AccountMenu.tsx`, `Navbar.tsx` (mobile),
  `AdminShell.tsx` and `MunicipalityShell.tsx`. New Arabic dictionary entries.
- Tests: new `password-sign-in.spec.ts` (6 tests). Test accounts from `createUser` get the password
  `Password123` (`password: null` for an account from before passwords); the welcome steps in
  `auth.spec.ts` and `seed.spec.ts` now fill in a password; `password-sign-in.spec.ts` checks the
  providers are exactly `google` and `password`. Full suite: 304 passed, 5 skipped. Offline checks: 276 passed,
  4 failed, the same 4 as on main (a mongoose `Schema` mock problem in those files).

## One username, English or Arabic (7 December 2026, branch `sign-in-testing`)
- `/welcome` has a single Username field (owner's request: no longer both). It takes 3-20 English
  letters, digits or _ OR 3-20 Arabic letters, digits or _ (not mixed; no diacritics or tatweel).
  `normalizeUsername` (`lib/validation/auth.ts`) stores it lowercase with presentation forms and
  Arabic digits normalized (`ليلى_٧` is stored as `ليلى_7`); the sign-in form normalizes what is
  typed the same way.
- **Unique across both scripts:** `completeWelcome` refuses a username that is any account's
  `username` or older `usernameAr`. Sign-in by username matches either field.
- **Older accounts** keep `usernameAr` (shown in Arabic) if they keep their username; a changed
  username removes it, so both languages show the new one. New accounts have no `usernameAr`; an
  Arabic username is shown in both languages.
- Frontend change (needed by the above): `WelcomeForm.tsx` drops the "Username in Arabic" field;
  the Username hint now says English or Arabic.
- Tests: `auth.spec.ts` (one username, English or Arabic, unique across both),
  `password-sign-in.spec.ts` (Arabic username sign-up and sign-in; older Arabic username signs in);
  welcome steps in `auth`, `password-sign-in` and `seed` specs no longer fill an Arabic field.
  Run: `auth`, `password-sign-in`, `seed`, `arabic` specs, 31 passed.

## Demo sign-in removed (7 December 2026, branch `sign-in-testing`)
- The development-only demo username/password sign-in (`DEMO_LOGIN=1`) is gone (owner's request):
  `server/auth/demo-login.ts`, `components/auth/DemoSignInForm.tsx`, the `signInDemo` action, the
  demo Credentials provider in `src/auth.ts`, the `DemoLogin` error message, its Arabic entries,
  `DEMO_LOGIN` in `.env.example` and `demo-login-off.spec.ts`. Real username/password sign-in
  replaces it. Demo accounts created by it (`<name>@demo.baladeye.test`) are not deleted.
- Frontend change (needed by the above): `/login` no longer renders the demo form.

## One Login / Sign Up button (7 December 2026, branch `sign-in-testing`)
- Frontend change (owner's request; sign-in and sign-up are the same page): the public headers
  (`Navbar.tsx`, `SiteChrome.tsx`) and the mobile menu show one "Login / Sign Up" button to `/login`
  instead of separate Login and Sign Up links. `/signup` still redirects to `/login`.
- Test: `password-sign-in.spec.ts` (one button, opens the sign-in page).

## English and/or Arabic username (7 December 2026, branch `sign-in-testing`)
Replaces "One username, English or Arabic" above (owner's request: let users also choose an Arabic
name, with only one language mandatory).
- `/welcome` has an "English username" and an "Arabic username" field. Either may be left empty,
  not both ("Choose a username in English, Arabic or both"). Each takes only its own script (rules
  and normalization as before: `normalizeUsername`, `usernameEnField`, `usernameArField`).
- **Stored:** `username` = the English one, or the Arabic one when it is the only one;
  `usernameAr` = the Arabic one when both are chosen (shown when the site is in Arabic). Older
  accounts get both fields filled in on the setup step; whatever they submit replaces them.
- **Unique:** each chosen name is checked against every other account's `username` and
  `usernameAr`; a taken Arabic one is marked on the Arabic field. Sign-in by username accepts
  either.
- Frontend change (needed by the above): `WelcomeForm.tsx` shows the two fields and a note that one
  is enough.
- Tests: `auth.spec.ts` (English, Arabic or both; at least one; each unique across both),
  `password-sign-in.spec.ts` (Arabic-only sign-up; older account's both usernames prefilled).
  Run: `auth`, `password-sign-in`, `seed`, `arabic` specs, 32 passed.

## TB-119 to TB-122 (fixes)
- TB-120 (backend): new notification type `repair_confirmed`. `notifyStaff` sends it to the assigned municipality when admin approval pushes the `resolved` history event ("Repair confirmed and marked as repaired", link to the municipality report).
- TB-119 (frontend change, needed so the resident can see the evidence the backend already serves): `ReportDetails` gets a `showRepairComparison` prop; the resident report page shows BEFORE (report photo) and AFTER (evidence photo) when evidence is pending or approved.
- TB-121: no change. Delete is already admin-only (`adminChange` role check, 403 otherwise), covered by `tb119-122-fixes.spec.ts`.
- TB-122 (frontend, requested): stat card numbers on the resident dashboard, admin home and municipality assigned reports are centred, `nowrap`, `tabular-nums`.

## Performance pass
- Photo routes accept `?w=160|480|960` and return a resized JPEG (`server/storage/respond.ts`, `PHOTO_WIDTHS`); the same access check applies, other values return the full photo. Lists, cards, thumbnails and the before/after panel use `lib/photo.ts` `sized()`; thumbnails are lazy.
- Explore and home read reports without `history`, `evidence`, `assignment` (`listPublicReportsLean`).
- Frontend change (needed by the above): image `src` values only; no layout or design change.

## TB-119 follow-up
- Frontend change (needed so a resident can judge the fix before rating): the rating panel (`RatingPanel`) now shows `BeforeAfter` (report photo and the municipality's after-repair photo, from the existing photo routes; a photo the viewer may not see is simply left out). The after photo is uploaded by the fixers in the existing municipality "After-repair evidence" form. No backend change.
- Performance (frontend, no design change): `LanguageProvider` loads the Arabic dictionary only when Arabic is chosen (English pages no longer ship and parse it); strings are not sent for machine translation until it has loaded.

## Public page caching and route speed
- Backend: `getPublicReports` / `getPublicReportById` (home, Explore, report page) are cached for `PUBLIC_CACHE_SECONDS` (default 30, `0` = off; e2e sets 0) with `unstable_cache`, so the database is read once per window for all visitors. Admin and municipality maps use `getPublicReportsFresh`. A report unpublished or deleted can stay visible on the public pages for up to 30 s.
- Frontend (needed by the cache): `FreshnessNote` on Home and Explore tells visitors updates can take up to 30 seconds (Arabic entry added).
- Frontend (speed, no design change): `loading.tsx` skeletons for the public, resident and municipality route groups, so a click answers at once; `fetchCurrentUser` shares one request per page (signed-in answers reused 5 s); report cards use `content-visibility: auto` to make scrolling cheaper.
- Footer routes (About, Contact, Privacy Policy, FAQ, Community guidelines, Report misuse) checked: all open with content; spec `public-pages-footer-cache.spec.ts`.
- TB-122 follow-up (frontend, requested design fix): in every stat-card row (resident dashboard, admin home, municipality assigned reports) the label has a two-line minimum height and the number is pinned to the bottom of the card, so numbers align even when a label such as "Waiting Confirmation" wraps. The dark "My Reports" card got a matching border so its content lines up with the others.

## Mobile layout fix (17 December 2026)
- Frontend change (bug fix requested by the owner: "the responsive isn't working"): grids that only set columns from a breakpoint up (`grid lg:grid-cols-[…]`, `sm:grid-cols-2`, …) now also have `grid-cols-1`. Without it the single mobile column grew to the widest content, so Explore was ~372 px wide and scrolled sideways on 320–360 px phones. Same one class in every grid of that kind (explore, report details and form, dashboard, admin, auth, info pages, footers, loading skeletons); no design change on wider screens.
- Frontend change (same request): on the home map, "Open full map" sits top-right below 640 px so it no longer covers the status legend.
- No backend change. Spec: `tests/e2e/mobile-layout.spec.ts`.

## Mobile layout fix, signed-in pages (17 December 2026)
- Frontend change (bug fix requested by the owner, from a phone video): on My Reports and the Dashboard the search box and the "Newest first" sort could not shrink, so the page was 413 px wide on every phone. The row now takes the full width on phones and the search box shrinks (`MyReportsPanel.tsx`). Report numbers no longer break mid-word.
- Frontend change (same request): the admin console's server pages imported the `btn` button classes from a `"use client"` file, which a server component receives as `undefined`, so "Open Review Queue" and other links rendered unstyled. The classes moved to `features/admin/components/buttons.ts` (re-exported from `ActionButtons.tsx`).
- Frontend change (same request): the admin and municipality headers truncate a long title instead of pushing the bell off a 320 px screen; the admin login form column shrinks to the screen; Dashboard, report details and the report form use `minmax(0,1fr)` so their main column can't push the 340 px sidebar off screen at 1024-1280 px; the navbar account button shows only the initials below 1280 px (name in its `aria-label`), so the admin's six links fit at 1024 px.
- Checked every public, resident, admin and municipality page at 320-1440 px, in English and Arabic, with an empty and a full report list. No backend change. Spec: `tests/e2e/mobile-layout.spec.ts`.

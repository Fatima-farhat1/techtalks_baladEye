# BaladEye backend report

Branch: `Abbas-BackendSprint3`. Scope: TB-38, TB-71 to TB-76, TB-83 to TB-86.

## Instructions for Claude
**Never change any frontend design or feature unless the backend necessitates it.** Every necessary
change is listed in the table below with its reason. Project context is in `CLAUDE.md`.

## Changes by step

### Step 0: test harness and build fix
- Added Playwright (`playwright.config.ts`, `tests/e2e/`). `start-server.ts` starts an in-memory
  MongoDB, builds, and serves the app, so tests never use a real database.
- Added packages: `mongoose`; dev: `@playwright/test`, `mongodb-memory-server-core`, `tsx`.
- Fixed the production build, which already failed on `main` (see the table below).
- Tests build into `.next-e2e` on ports 3417 / 27427, using the installed Google Chrome and, if present,
  the installed MongoDB server binary (a separate temporary instance; your own database is untouched).
- Spec: `smoke.spec.ts`.

### Step 1: data foundation
- `server/db.ts`: one cached Mongoose connection (`MONGODB_URI`).
- Models: `User`, `Report` (one document with rejection, assignment, evidence, rating, history), `Flag`, `Counter`.
- `domain/`: category mapping, municipality list, history events, `BE-1001` codes.
- `storage/photos.ts`: GridFS. `seed/` and `scripts/seed.ts`: staff accounts and demo data.

### Step 2: real login
- Routes `POST /api/auth/{login,register,logout,forgot-password}` (forgot-password sends nothing yet).
- scrypt password hashes; HMAC-signed httpOnly cookie `be_session` (30 days with "Keep me logged in",
  otherwise ends with the browser, at most 12 h). The role is always read from the database.
- 3 wrong passwords lock the email for 5 minutes. Sign-up always creates a resident.
- New env: `SESSION_SECRET` (required in production). `ADMIN_*` variables are no longer used by login.
- Spec: `auth.spec.ts`.

### TB-73: validate report submissions and uploaded files
- `POST /api/reports` (resident only, multipart), `GET /api/reports/mine`, `GET /api/reports/[id]` and
  `/photo` (reporter or admin; photos of public reports are open to everyone; otherwise 404).
- Text rules (`server/validation/report.ts`): known category; description 20 to 500 characters; address
  required, at most 200; numeric coordinates.
- File rules (`server/storage/upload.ts`): exactly one non-empty JPG or PNG up to 4 MB, checked by its
  first bytes; requests over 4.5 MB are refused before parsing. Rejected uploads store nothing.
- Resident "submit", "My Reports", dashboard and report pages now use the database.
- Spec: `tb73-report-validation.spec.ts`.

### TB-72: location validation
- A new report must fall inside the Lebanon bounding box (`LEBANON_BOUNDS`, edges included), else 400
  "Choose a location inside Lebanon.". Being a rectangle, it also accepts some points across the border.
- `city` is derived from the coordinates (nearest listed city within 15 km, else "Lebanon").
- Spec: `tb72-coordinates.spec.ts`. No frontend change.

### TB-71: filtering by category and status
- `?status=` and `?category=` (comma lists or repeated) on `GET /api/public/reports` and
  `GET /api/reports/mine`. Both category spellings work. Unknown values are a 400.
- Public lists accept only approved, in_progress, waiting_confirmation, resolved, and can never return
  private reports. `GET /api/public/reports/[id]` is 404 for private ones.
- `/explore`, `/explore/[id]` and the home page map now read the database. The existing explore
  dropdowns are unchanged.
- Spec: `tb71-filtering.spec.ts`.

### TB-74: pending reports review API
- `GET /api/admin/reports?status=pending,under_review&category=` (newest first, with reporter, history
  and open flag count), `GET /api/admin/reports/[id]`, `GET /api/admin/overview`. Admins only.
- `server/services/moderation.ts` holds the admin logic; `serializers/admin.ts` the admin shape.
- Spec: `tb74-pending-review.spec.ts`.

### TB-75: approve and reject
- `POST /api/admin/reports/[id]/approve` and `/reject` (`{reason, message}`). Only pending or under
  review reports; a second decision gets 409. Reason must be from the list; "Other" needs a message.
- Each change is one atomic update, so simultaneous decisions can't both apply.
- Spec: `tb75-approve-reject.spec.ts`.

### TB-76: assignment to a municipality
- `GET /api/admin/municipalities`, `POST /api/admin/reports/[id]/assign` (`{municipalityId}`).
- Only approved reports; it moves them to in_progress (as the console always did) and clears evidence
  left over from an earlier assignment.
- Spec: `tb76-assignment.spec.ts`.

### TB-83: repair verification API
- `GET /api/admin/evidence?status=pending|approved|rejected`, `GET /api/admin/evidence/[id]` (admins).
- `GET /api/reports/[id]/evidence-photo`: admin or reporter; everyone once approved on a public report.
- The pending list only shows reports that are still in progress.
- Spec: `tb83-repair-verification.spec.ts` (evidence is inserted by the test; uploading is TB-82).

### TB-84: approve or reject repair evidence
- `POST /api/admin/evidence/[id]/approve` (report becomes resolved) and `/reject` (`{reason, message}`,
  report stays in progress).
- Only while evidence is pending and the report in progress. This fixes a bug in the mock where
  approving old evidence republished an unpublished report.
- Spec: `tb84-evidence-decisions.spec.ts`.

### TB-38: admin console on the real backend
- `admin.service.ts` now calls `server/services/moderation.ts`; signatures unchanged, UI unchanged.
- Server-side access control on every admin read and action (before, none existed). Arguments of server
  actions are validated.
- Flag APIs: `GET /api/admin/flags`, `POST .../[id]/dismiss`, `.../unpublish` (public reports only; the
  flag stays open if nothing was unpublished).
- `/admin/login` uses the same users, session and attempt limit. Hardcoded admin credentials removed.
- Mock stores deleted; demo data moved to `server/seed/`.
- Spec: `tb38-admin-console.spec.ts` (drives the real admin screens).

### TB-86: rating eligibility
- `GET /api/reports/[id]/rating` -> `{eligible, reason?, rating}`. Resident who filed the report only
  (others 403). Eligible when resolved, evidence approved and not yet rated
  (`server/domain/rating-eligibility.ts`).
- Spec: `tb86-rating-eligibility.spec.ts`.

### TB-85: resident repair rating
- `POST /api/reports/[id]/rating` (`{stars: 1-5, comment? (max 500)}`), once and final, atomic. 409
  when not eligible. Private: not part of public data. API only, no rating screen yet.
- Spec: `tb85-repair-rating.spec.ts` (includes the full submit -> approve -> assign -> verify -> rate path).

## Frontend changes and why
| File | Change | Reason |
|---|---|---|
| `(public)/{about,contact,faq,guidelines,how-it-works,privacy,report-misuse}/page.tsx` | Removed the unused `children` prop; the empty `<main>` stays | `next build` failed. No visual change |
| `features/admin/components/EvidencePill.tsx` and both evidence pages | Moved the pill out of a page file | `next build` failed. No visual change |
| `lib/api/auth.ts` | Mock login removed; calls the API and sends `remember` | Real login |
| `lib/api/client.ts` | Default API URL `/api`; a 401 outside `/auth/*` logs the browser out | Same-origin API, real sessions expire |
| `lib/session.ts` | `clearSession()` also calls the logout API | Only the server can delete the httpOnly cookie |
| `lib/api/reports.ts` | Resident functions call the API; sample `store` kept for municipality screens | Database wiring |
| `lib/api/municipality.ts` | Own switch `NEXT_PUBLIC_MUNICIPALITY_MOCKS`; new `getAssignedReport` | These screens must stay on sample data |
| `(municipality)/municipality/reports/[id]/page.tsx` | Calls `getAssignedReport` | Sample report ids are not in the database |
| `lib/constants.ts`, `FaqList.tsx`, `design-system/page.tsx` | Photo limit 10 MB -> 4 MB | Vercel refuses requests over 4.5 MB |
| `lib/api/reports.ts` (public calls), `features/reports/data/reports.service.ts` | Read the database | Database wiring |
| `features/reports/components/ReportImage.tsx` | `unoptimized` for `/api/` photos | The image optimizer sends no cookie and would cache private photos |
| Both explore `page.tsx` files | `dynamic = "force-dynamic"` | No stale or build-time data |
| `features/admin/types.ts`, `admin/(console)/evidence/[id]/page.tsx` | `distanceFromPinM` optional; its check and caption hide when absent | Real evidence uploads have no distance |
| `features/admin/data/admin.service.ts`, `auth.ts`, `auth-actions.ts`, `actions.ts` (comment) | Database and real sessions, same signatures | TB-38 |
| `admin/(console)/layout.tsx` | `dynamic = "force-dynamic"` | Admin data must never be prerendered |
| Deleted `features/reports/data/{store,mock-reports}.ts`, `features/admin/data/mock-admin.ts` | Replaced by the database and seed data | TB-38 |

# BaladEye backend report

Branch: `Abbas-BackendSprint3`. Scope: TB-38, TB-71 to TB-76, TB-83 to TB-86.

## Instructions for Claude
**Never change any frontend design or feature unless the backend necessitates it.** Every necessary
change is listed in the table below with its reason. Project context is in `CLAUDE.md`.

## Changes by step

### Step 0: test harness and build fix
- Added Playwright (`playwright.config.ts`, `tests/e2e/`). `start-server.ts` starts an in-memory
  MongoDB, builds, and serves on port 3100, so tests never use a real database.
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

## Frontend changes and why
| File | Change | Reason |
|---|---|---|
| `(public)/{about,contact,faq,guidelines,how-it-works,privacy,report-misuse}/page.tsx` | Removed the unused `children` prop; the empty `<main>` stays | `next build` failed. No visual change |
| `features/admin/components/EvidencePill.tsx` and both evidence pages | Moved the pill out of a page file | `next build` failed. No visual change |
| `lib/api/auth.ts` | Mock login removed; calls the API and sends `remember` | Real login |
| `lib/api/client.ts` | Default API URL `/api`; a 401 outside `/auth/*` logs the browser out | Same-origin API, real sessions expire |
| `lib/session.ts` | `clearSession()` also calls the logout API | Only the server can delete the httpOnly cookie |

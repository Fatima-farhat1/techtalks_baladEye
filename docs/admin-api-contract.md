# Admin API contract (TB-38)

The admin UI never calls the backend directly. It calls Server Actions
(`src/features/admin/actions.ts`), which call the functions in
`src/features/admin/data/admin.service.ts`. **Today those functions use an
in-memory mock.** To connect the real backend, replace only the body of each
service function with a `fetch()` to the endpoint below. Keep the signatures
and the `ActionResult` return shape, and no UI file has to change.

`ActionResult = { ok: true, message: string } | { ok: false, error: string }`

All requests must carry the admin's auth token. Mutations must return **409**
when the report/evidence is no longer in the expected status (someone else
acted first). The service maps that to `{ ok: false, error: "...already reviewed..." }`.

| Service function | Endpoint | Body | Notes |
|---|---|---|---|
| `listAdminReports(statuses?)` | `GET /admin/reports?status=pending,under_review` | - | Includes private reporter name, history, rejection, assignment, evidence |
| `getAdminReport(id)` | `GET /admin/reports/:id` | - | 404 -> `null` |
| `getAdminOverview()` | `GET /admin/overview` | - | Counts per status, open flags, pending evidence |
| `approveReport(id)` | `POST /admin/reports/:id/approve` | - | `pending`/`under_review` -> `approved` |
| `rejectReport(id, {reason, message})` | `POST /admin/reports/:id/reject` | `{ reason, message }` | `reason` required. -> `rejected`, store reason + message |
| `listMunicipalities()` | `GET /admin/municipalities` | - | `{ id, name, cities[] }` |
| `assignMunicipality(id, municipalityId)` | `POST /admin/reports/:id/assign` | `{ municipalityId }` | Only `approved`. -> `in_progress` (**confirm this transition with the backend team**) |
| `listEvidenceRequests(status?)` | `GET /admin/evidence?status=pending` | - | Evidence is submitted by the municipality (not by this UI) |
| `approveEvidence(id)` | `POST /admin/evidence/:reportId/approve` | - | evidence `approved`, report -> `resolved` |
| `rejectEvidence(id, {reason, message})` | `POST /admin/evidence/:reportId/reject` | `{ reason, message }` | `reason` required. Report stays `in_progress` |
| `listFlags(status?)` | `GET /admin/flags?status=open` | - | `{ id, reportId, reason, details, count, flaggedAt, status }` |
| `dismissFlag(flagId, note)` | `POST /admin/flags/:id/dismiss` | `{ note }` | Report stays public |
| `unpublishFlaggedReport(flagId, note)` | `POST /admin/flags/:id/unpublish` | `{ note }` | Report -> `under_review` (hidden from public map) |

## Questions for the backend team
1. Does assigning a municipality change the status to `in_progress`, or is there a separate "assigned" state?
2. Who uploads the after-repair photo and comment (municipality portal / API)? The admin UI only reads them.
3. Auth: replace the temporary cookie login in `src/features/admin/auth.ts` with the real login API.
4. Image hosting: add the photo domain to `images.remotePatterns` in `next.config.ts`.

## Temporary admin login
`taken@admin.com` / `password1`, checked on the server in `src/features/admin/auth.ts`.
Override with `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET` in `.env.local`
(see `.env.example`). **Change the defaults before any deployment.**

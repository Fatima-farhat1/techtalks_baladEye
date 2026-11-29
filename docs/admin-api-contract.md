# Admin API contract (TB-38)

The admin UI calls Server Actions (`src/features/admin/actions.ts`), which call
`src/features/admin/data/admin.service.ts`. The service calls
`src/server/services/moderation.ts` **directly** (same app, same server), so the console does not
`fetch()` its own API. The `/api/admin/*` routes below use the same service, for other clients and tests.

`ActionResult = { ok: true, message: string } | { ok: false, error: string }`

**Access:** admins only, checked on the server. Pages redirect everyone else to `/login`; actions
return `{ ok: false }`; API routes answer 401 (signed out) or 403 (wrong role).

**Errors:** `{ message }` with 400 (invalid input), 404 (gone) or **409** (the report or flag is no
longer in the expected state, e.g. another admin acted first).

| Service function | Endpoint | Body | Rules |
|---|---|---|---|
| `listAdminReports(statuses?)` | `GET /api/admin/reports?status=pending,under_review&category=` | - | Newest first; includes reporter, history, rejection, assignment, evidence, `openFlags` |
| `getAdminReport(id)` | `GET /api/admin/reports/:id` | - | 404 -> `null` |
| `getAdminOverview()` | `GET /api/admin/overview` | - | Counts per status, `awaitingReview`, `openFlags`, `pendingEvidence` |
| `approveReport(id)` | `POST /api/admin/reports/:id/approve` | - | `pending`/`under_review` -> `approved` |
| `rejectReport(id, {reason, message})` | `POST /api/admin/reports/:id/reject` | `{ reason, message }` | Reason from the list; message required for "Other" (max 500) -> `rejected` |
| `listMunicipalities()` | `GET /api/admin/municipalities` | - | `{ id, name, cities[] }` |
| `assignMunicipality(id, municipalityId)` | `POST /api/admin/reports/:id/assign` | `{ municipalityId }` | Only `approved` -> `in_progress`; clears older evidence |
| `listEvidenceRequests(status?)` | `GET /api/admin/evidence?status=pending` | - | Pending = only reports still `in_progress` |
| (detail page uses `getAdminReport`) | `GET /api/admin/evidence/:id` | - | 404 without evidence |
| `approveEvidence(id)` | `POST /api/admin/evidence/:id/approve` | - | Evidence pending and report `in_progress` -> `resolved` |
| `rejectEvidence(id, {reason, message})` | `POST /api/admin/evidence/:id/reject` | `{ reason, message }` | Same condition; report stays `in_progress` |
| `listFlags(status?)` | `GET /api/admin/flags?status=open` | - | `{ id, reportId, reason, details, count, flaggedAt, status, resolution? }` |
| `dismissFlag(flagId, note)` | `POST /api/admin/flags/:id/dismiss` | `{ note }` | Open flags only; report stays public |
| `unpublishFlaggedReport(flagId, note)` | `POST /api/admin/flags/:id/unpublish` | `{ note }` | Public reports only -> `under_review` |

## Signing in
Admins are users with role `admin` (`npm run seed` creates one). `/login` and `/admin/login` both
create the same session cookie. The console frame still reads the browser session that `/login` saves,
so use `/login`; `/admin/login` alone sends you back there.

## Open items
- After-repair uploads come from the municipality (TB-82). Until then evidence exists only in demo data.
- Residents cannot create flags yet; flags exist only in demo data.

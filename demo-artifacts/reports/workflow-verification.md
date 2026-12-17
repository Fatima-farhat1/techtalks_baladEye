# Workflow verification

Demonstration report: **BE-1001** (one report, one identifier, used in all stages).
Recorded against the isolated demo server (temporary MongoDB, `npm run demo:server`). All times are
UTC, read from the report's own history in the database after the recording; video times are
seconds into `videos/baladeye-full-demo.mp4`.

## The lifecycle that BaladEye actually implements

```
Resident submits ─▶ pending ─▶ Administrator APPROVES ─▶ approved (public)
  ─▶ Administrator ASSIGNS a municipality ─▶ in_progress   (only now can the municipality see it)
  ─▶ Municipality adds a progress note + submits repair evidence (photo + comment)  ["Waiting Confirmation"]
  ─▶ Administrator VERIFIES the evidence ─▶ resolved ─▶ Resident sees "Resolved"
```

**Deviation from the brief:** the brief has the municipality "mark the report as resolved". The
application does not allow that. The municipality can only record progress and submit evidence; the
status schema accepts only `in_progress` from it (`src/server/validation/progress.ts`: "Final resolution
belongs to the administrator's evidence-review action"), and only an administrator can move the report to
`resolved`. This is intentional design, not a defect, so the recording shows it faithfully: the municipality
submits the completion evidence, then the administrator confirms it (short extra "Administrator — Confirming
the repair" segment inside chapter 3). The functional test asserts the municipality cannot resolve on its own.

## Timeline from the database

| Stage | Event (history) | Status after | Actor | Time (UTC) |
|---|---|---|---|---|
| 1 Resident submission | `submitted` | `pending` | resident | 21:11:45.951 |
| 2 Administrator approval | `approved` | `approved` | admin | 21:12:01.537 |
| 2b Municipality routing | `assigned` (Beirut Municipality) | `in_progress` | admin | 21:12:10.164 |
| 3 Municipality work | `progress` | `in_progress` | municipality | 21:12:23.131 |
| 3 Municipality evidence | `evidence_submitted` | `in_progress` ("Waiting Confirmation") | municipality | 21:12:33.000 |
| 3b Administrator verification | `resolved` | `resolved` | admin | 21:12:45.551 |
| 4 Resident follow-up | resident opens BE-1001: Resolved | `resolved` | resident | (read only) |

Approval (21:12:01) precedes the municipality's first action (21:12:23): the municipality could not even
see the report before the assignment at 21:12:10.

## Where each mandatory action is in the final video

| Mandatory action | Video time |
|---|---|
| Resident completes the form and presses **Submit** | 28.0 s |
| "Report submitted" confirmation, status **Pending** | 29.5 s |
| My Reports lists BE-1001 as **Pending** | 33.4 s |
| Administrator reviews the pending report | 41.3 s |
| Administrator clicks **Approve**, confirmation dialog "Approve this report?" | 44.6 s |
| Toast "Report approved and published on the public map." | 46.1 s |
| Administrator assigns it to Beirut Municipality (In Progress) | 54.7 s |
| Municipality opens the assigned BE-1001 | 62.2 s |
| Municipality progress update recorded | 68.3 s |
| Municipality submits repair evidence ("Waiting for admin confirmation") | 78.0 s |
| Administrator reviews the before/after evidence | 85.5 s |
| Administrator approves evidence: "The report is now Resolved." | 90.5 s |
| Resident sees BE-1001 **Resolved** in My Reports | 97.6 s |
| Resident report detail shows Resolved with the full history | 101.9 s |

## Execution gates

| Gate | Result | Evidence |
|---|---|---|
| 1 Resident submission: persisted, id captured, pending verified | **PASS** | Submitted through the real form; id `BE-1001` read from the success page URL; `GET /api/reports/BE-1001` = `pending`; listed in My Reports, survives a reload; municipality gets 404 for it and an empty list (`report-lifecycle.spec.ts` step 2). |
| 2 Administrator approval: exact report, explicit click, persisted | **PASS** | Admin opened `/admin/reviews/BE-1001`, clicked **Approve**, confirmed the dialog; toast shown; after reload "already approved"; API status `approved`; history `approved` by role admin. A resident calling the approve endpoint gets 403. |
| 3 Municipality: same report, authorised, via the interface | **PASS** | Municipality list was empty until the admin assigned it; then the API lists exactly `[BE-1001]` as `in_progress`; municipality progress note and evidence submitted via the UI; municipality cannot set `resolved` (400). |
| 4 Resident verification: resolved state persisted, same id | **PASS** | After admin verification the API returns `resolved`; the resident opened `/report/BE-1001`, saw Resolved, reloaded, state persisted. |

Order verified: submission < approval < assignment < municipality action < resolution < resident view.
No stage was bypassed: no database writes, API shortcuts, seeded approved reports or mocked responses were
used inside the lifecycle (the only direct database writes are the three demo accounts before recording).

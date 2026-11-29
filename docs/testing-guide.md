# Testing the backend changes

How to run and check the work on branch `Abbas-BackendSprint3`: TB-38, TB-71 to TB-76 and TB-83 to
TB-86. Background and API details are in [backend-report.md](backend-report.md).

There are two ways to test: the [automated tests](#1-automated-tests) and the
[manual checklist](#3-manual-checklist).

## 0. Setup

You need Node.js (24.11.1 per `.nvmrc`; 22.14 also works), Google Chrome, and MongoDB (installed on
your computer, or your own Atlas database).

```powershell
git fetch
git checkout Abbas-BackendSprint3
npm install
Copy-Item .env.example .env.local      # macOS/Linux: cp .env.example .env.local
```

If you already have a `.env.local` from before, compare it with `.env.example`: the variables changed.
In `.env.local`, set `MONGODB_URI` (the default points to a local MongoDB). `SESSION_SECRET` can stay
empty for `npm run dev`.

## 1. Automated tests

```powershell
npm run test:e2e                  # everything: 83 tests, a few minutes
npx playwright test tb75          # one task
```

Expected result: all tests pass. The tests use their own temporary database and build, so your data and
a running `npm run dev` are not affected.

| Command filter | What it covers |
|---|---|
| `auth` | Login, sign-up, logout, attempt limit |
| `tb38` | Admin screens, access control, flags |
| `tb71` `tb72` `tb73` | Filters, locations, report and photo validation |
| `tb74` `tb75` `tb76` | Review queue, approve/reject, assignment |
| `tb83` `tb84` | Repair verification and decisions |
| `tb85` `tb86` | Repair rating and eligibility |
| `seed` `smoke` | Demo data script, basic page loads |
| `explore-links` | Links on the public report pages |

If it fails to start:
- **No Chrome:** run `npx playwright install chromium`, then `$env:PW_CHANNEL="chromium"`.
- **MongoDB:** on Windows an installed server is used automatically. Otherwise the first run downloads
  one (several hundred MB), or set `MONGOMS_SYSTEM_BINARY` to the path of `mongod`.
- **Port busy:** free ports 3417 and 27427.

## 2. Start the app with demo data

Use a database that is only yours. `--reset` **deletes everything** in the database in `MONGODB_URI`.

```powershell
npm.cmd run seed -- --demo              # empty database
npm.cmd run seed -- --demo --reset      # start over
npm run dev                             # http://localhost:3000
```

On Windows PowerShell use `npm.cmd` for these: plain `npm` silently drops `--demo` and `--reset`.
On macOS, Linux or Git Bash, use `npm`.

For a database that is not on your computer, first set `$env:SEED_PASSWORD` (8+ characters); it
becomes the password of the accounts below.

| Role | Email | Password (local database) |
|---|---|---|
| Admin | `taken@admin.com` | `password1` |
| Resident | `resident@baladeye.test` | `password1` |
| Municipality | `municipality@baladeye.test` | `password1` |

Log in at `/login`. A browser holds **one session at a time**: keep the admin in a normal window and the
resident in a private window.

## 3. Manual checklist

Start from fresh demo data. Report ids (`BE-....`) depend on the data, so reports are named by title.

### Login
- [ ] Each account lands on its own pages: `/admin`, `/dashboard`, `/municipality`.
- [ ] Sign up at `/signup` with a new email: you become a resident.
- [ ] Using a made-up email, enter a wrong password 3 times: "attempts left" counts down. The 4th try
      says **Too many attempts** (locked for 5 minutes).

### TB-73: submit a report (resident)
- [ ] `/report/new`: choose a category and a JPG or PNG, write at least 20 characters, click
      **Select Location**, click the map, **Confirm Location**, **Submit Report**. You see
      "Report submitted, thank you" with an id.
- [ ] The report is in **My Reports** as Pending, with its photo, and is **not** on `/explore`.
- [ ] A photo over 4 MB: "Photo is larger than 4 MB."
- [ ] Rename a text file to `fake.jpg`, upload it and submit (the preview looks broken): the server
      answers "Use a JPG or PNG photo."

### TB-72: location
- [ ] In Chrome DevTools open **More tools > Sensors** and set the location to a city outside Lebanon.
      On `/report/new`, choose **Use My Location**, confirm and submit: "Choose a location inside
      Lebanon."
- [ ] Set the sensor back (or click the map instead): the report submits.

### TB-71: filters
- [ ] On `/explore`, change Category, Status and Location. The list matches each choice.
- [ ] Open `/api/public/reports?category=pothole&status=resolved`: only resolved potholes.
- [ ] Open `/api/public/reports?status=pending`: an "Unknown status" error, and no reports.
- [ ] Open a report from `/explore` (**View Details**). **Back to Reports** and both **View on Map**
      links open the explore page, not a "404" page.

### TB-74 and TB-75: review (admin)
- [ ] **Review Queue** shows the report you submitted, with its photo and your name.
- [ ] **Approve** > **Approve report**: a success message; the report now appears on `/explore`.
- [ ] **Reject** another report with reason **Other** and no message: it asks you to explain. Add a
      message and **Confirm rejection**.
- [ ] Reject one of the resident's own pending reports: the resident sees "This report was rejected"
      with your reason.
- [ ] Open one pending report in two tabs. Approve in the first, then in the second: "This report was
      already reviewed by someone else."

### TB-76: assignment (admin)
- [ ] **Assignments**: pick a municipality for an approved report and click **Assign**. It moves to the
      **Assigned** tab and becomes In Progress, also for its reporter.

### TB-83 and TB-84: repair verification (admin)
Demo "after" photos are ordinary report photos, so do not judge the picture itself.

- [ ] **Completion Requests** lists pending evidence. Open "Streetlight out on Bliss Street": before and
      after photos and the municipality comment are shown.
- [ ] **Approve Evidence** and confirm: the report becomes Resolved.
- [ ] Open "Broken lamp posts in Hazmieh", **Reject Evidence**, choose a reason, **Confirm rejection**:
      the report stays In Progress.

### TB-38: flags and access (admin)
- [ ] **Flagged Reports**: **Dismiss flag** on "Garbage piling up on the Vendome stairs". It stays on
      `/explore`.
- [ ] **Unpublish report** on "Water running down Rashid Karami Street". It leaves `/explore`, returns
      to the Review Queue, and disappears from the pending Completion Requests.
- [ ] Reload after any change: it is still there.
- [ ] Logged out, open `/admin`: you are sent to `/login`. Same when logged in as the resident.
- [ ] Logged out, open `/api/admin/reports`: "Please log in to continue."
- [ ] As admin, open a pending report. In DevTools **Application > Cookies**, delete `be_session`, then
      approve: "Your session has expired." Log in again and check it is still pending.

### TB-85 and TB-86: repair rating (no screen yet)
Log in as the demo resident, open DevTools **Console** on `localhost:3000` (Chrome may ask you to type
`allow pasting` first). Take the id of "Dark stretch on Gouraud Street" from **My Reports** and run:

```js
const id = "BE-0000"; // replace with the real id
const url = `/api/reports/${id}/rating`;
const rate = (body) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(async (r) => [r.status, await r.json()]);

await fetch(url).then((r) => r.json());          // 1. can I rate?
await rate({ stars: 6 });                        // 2. invalid
await rate({ stars: 5, comment: "Great work" }); // 3. rate
await rate({ stars: 1 });                        // 4. rate again
```

- [ ] 1: `eligible: true`, `rating: null`.
- [ ] 2: status 400, "Choose a rating from 1 to 5 stars."
- [ ] 3: status 201 with your rating.
- [ ] 4: status 409, "You already rated this repair."
- [ ] With the id of one of your **pending** reports, step 1 says you can rate once it is resolved.
- [ ] Logged in as admin, step 1 answers "You don't have access to this."

## Expected behaviour (not bugs)
- Municipality screens show sample data, not your reports (waiting for TB-77, TB-78, TB-82).
- Municipalities cannot really upload repair evidence yet (TB-82); only demo data has it.
- There is no rating screen, flag button, password reset email, or working contact form backend.
- Without a Google Maps key, `/explore` shows a map placeholder and the list still works.
- The report form's map is a placeholder limited to Beirut.
- Known old frontend problems are listed at the end of [backend-report.md](backend-report.md).

## Reporting a problem
Send: the task number, the account used, the steps, what you expected, what happened, a screenshot, and
any error from the `npm run dev` terminal or the browser console. Never paste `.env.local` or a database
connection string.

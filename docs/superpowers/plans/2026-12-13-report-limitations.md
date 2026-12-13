# Report limitations fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix four limitations listed in `docs/backend-report.md`. Every resident and admin can rate a resolved repair. Contact-form limits apply per account. Explore search finds reports by ID. ESLint reports no warnings.

**Architecture:** Ratings move from the single `report.rating` field into their own `ratings` collection, with one editable document per (report, user). A migration copies existing ratings across. The support rate-limit key becomes the account id when the sender is signed in, and stays the network for signed-out visitors. Explore search normalizes the query before matching IDs. Each lint warning is fixed at its source.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Mongoose 9, zod 4, Playwright (`tests/e2e`, its own MongoDB, port 3417).

**Spec:** the user's request of 2026-12-13 (in this conversation), plus the owner's answers:
- Residents and admins can rate. Municipality staff can't, because they did the repair.
- Each account has one rating per report and can change it.
- Contact and misuse limits are per account when signed in, otherwise per network.
- The "Limitations" and "Existing problems left alone" sections of `docs/backend-report.md`.

## Global Constraints

- Work on a new branch `fix/report-limitations` created from `origin/main`. At the end, merge it into `main` and push `main` (Task 6).
- Follow `CLAUDE.md`: record every backend change in `docs/backend-report.md`, and add each necessary frontend change to its frontend-change table with the reason. Keep the design unchanged.
- Every task has a Playwright spec in `tests/e2e/`.
- `server/models` and `server/services` must not import `next/*`.
- New visible text needs an Arabic entry in `src/lib/i18n/dictionary.ts`. `npx tsx scripts/check-i18n.ts` and `--unwrapped` must both report nothing.
- PowerShell: use `npm.cmd`/`npx.cmd`. Port 3000 belongs to another project; tests use 3417. Never write to `.next`.
- Downloads are slow: do not install packages or Playwright browsers.
- Commit after each task and end each message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Use whatever attribution the harness gives at execution time.

## Review Focus

1. **The same user rates twice at the same moment** (double click, two tabs). Expect one stored rating holding the last value, not two documents and not a 500. Test: Task 1, "simultaneous ratings by one user leave one rating".
2. **A report is deleted after people rated it.** Its ratings must go too. Otherwise they come back if a code is reused, and they sit as orphans. Test: Task 1, "deleting a report deletes its ratings".
3. **A database that already holds old-style ratings.** Production reports carry `report.rating`. After the migration, those ratings appear in the summary, and running the migration twice changes nothing. Test: Task 1, "legacy ratings are migrated once".
4. **An admin opens the rating panel.** Today the panel never asks for an admin's eligibility, so an admin sees "Loading…" forever. Expect the form. Test: Task 2, "an admin rates from the report page".
5. **A signed-in sender on a network that is already over its limit.** They must still be able to send, because their limit is their own. Test: Task 3, "an account is not blocked by its network's anonymous limit".

---

### Task 0: Branch

- [ ] **Step 1:** `git fetch origin; git switch -c fix/report-limitations origin/main` (local `main` is 2 commits behind `origin/main`).
- [ ] **Step 2:** `npx.cmd eslint . ` should print `0 errors, 20 warnings`. Record the number: the docs say 18, but there are now 20.

---

### Task 1: Ratings from every resident and admin (backend)

**Files:**
- Create: `src/server/models/rating.ts`
- Modify: `src/server/services/rating.ts` (whole file)
- Modify: `src/server/domain/rating-eligibility.ts`
- Modify: `src/server/models/report.ts`: remove `ReportRating`, `rating?` and the `rating` schema field once the migration reads the raw collection
- Modify: `src/server/services/moderation.ts` `deleteReport`: add `RatingModel.deleteMany({ reportCode: code })` to its `Promise.all`
- Modify: the seed module that defines `removeLegacyPasswords()` (`scripts/seed.ts` or `src/server/seed/`), so that `seedDatabase` also calls `migrateLegacyRatings()`
- Modify: `src/app/api/reports/[id]/rating/route.ts` (comments and POST status only; roles stay `"resident", "admin"`)
- Test: rewrite `tests/e2e/tb85-repair-rating.spec.ts` and `tests/e2e/tb86-rating-eligibility.spec.ts` to the new rules; create `tests/e2e/ratings-everyone.spec.ts`

**Interfaces:**
- Produces:
  - `RatingDoc { _id; reportCode: string; userId: string; stars: number; comment?: string; createdAt: Date; updatedAt: Date }` and `RatingModel` (model name `"Rating"`, `timestamps: true`). Indexes: unique `{ reportCode: 1, userId: 1 }`, and `{ reportCode: 1, updatedAt: -1 }`. Follow the export pattern in `models/flag.ts`.
  - `checkRatingEligibility(report: Pick<ReportDoc, "status" | "evidence">): Eligibility`. The `rating` check and the "You already rated this repair." reason are removed.
  - `getRatingStatus(code: string, userId: string): Promise<{ eligible: boolean; reason?: string; rating: { stars: number; comment?: string; ratedAt: string } | null }>`. Answers 404 for a missing or non-public report (use `isPublicReport`), never 403. `rating` is the caller's own rating.
  - `rateRepair(code: string, userId: string, input: RatingInput): Promise<{ rating: {...same...}; created: boolean }>`. 404 if the report is missing or not public. 409 with the eligibility reason if it is not resolved with approved evidence. Otherwise one `RatingModel.findOneAndUpdate({ reportCode, userId }, …, { upsert: true, returnDocument: "after", includeResultMetadata: true })`, where `created` comes from `lastErrorObject.upserted`. A missing comment is `$unset`, so editing can clear it. On a duplicate-key error (11000) from a racing upsert, retry once.
  - `getRatingSummary(code: string, viewer: SessionUser | null): Promise<RatingSummary>`, same shape as now: `{ average, count, mine, recent }`. `average` is the mean of `stars` rounded to 1 decimal (0 when none). `count` is the number of ratings. `mine` is the viewer's rating `{ stars, comment, at }` or null. `recent` holds up to 5 most recently updated ratings that have a comment, `{ stars, comment, at }`, and never says who wrote them.
  - `migrateLegacyRatings(): Promise<number>`. For each raw report document with a `rating` (read through `ReportModel.collection`), upsert `{ reportCode: code, userId: rating.by }` with `$setOnInsert` of stars, comment and timestamps from `rating.at`, then `$unset: { rating: "" }`. Returns the number moved.
- Route: POST answers 201 when `created`, 200 when updated. PUT keeps answering the summary.

- [ ] **Step 1: Write the failing tests** in `tests/e2e/ratings-everyone.spec.ts`. Use `createUser`, `createReport({ status: "resolved", evidence: "approved", reporter })`, `apiAs`, `resetDb`, as in `ratings-summary.spec.ts`. Tests:
  - "every resident and an admin can rate": the reporter PUTs 5, another resident 3, an admin 4. The summary is `{ average: 4, count: 3 }`. Each account's `mine` is its own stars.
  - "a rating can be changed and still counts once": the same user PUTs 2, then 5 with no comment. `count` is 1, `average` 5, `mine.comment` undefined. POST first answers 201, a second POST 200.
  - "municipality staff cannot rate": `createUser({ role: "municipality", … })`; PUT is 403.
  - "unfinished or private reports are refused": `in_progress` gives 409; a `pending` report gives 404 on GET `/rating` and on PUT.
  - "simultaneous ratings by one user leave one rating": `Promise.all` of 5 PUTs with stars 1-5 all answer 200. `RatingModel.countDocuments({ reportCode })` is 1.
  - "deleting a report deletes its ratings": rate, then the admin DELETEs `/api/admin/reports/${code}`. `RatingModel.countDocuments({ reportCode: code })` is 0.
  - "legacy ratings are migrated once": `ReportModel.collection.updateOne({ code }, { $set: { rating: { stars: 4, comment: "Old", by: me.id, at: new Date("2026-12-01") } } })`. `migrateLegacyRatings()` returns 1, and the summary is `{ count: 1, average: 4, recent: [{ comment: "Old" }] }`. A second call returns 0 and the count stays 1.
  - "the summary never names who rated": the JSON contains no user ids, names or emails.
- [ ] **Step 2:** `npx.cmd playwright test ratings-everyone` should FAIL (403 for non-reporters, missing module).
- [ ] **Step 3:** Implement the interfaces above. Update the doc comments in `services/rating.ts`, the rating route and `lib/api/ratings.ts` to say "any resident or admin, one editable rating each".
- [ ] **Step 4:** Rewrite the old specs to the new rules. Keep their other checks: validation 400, ineligible 409, guests 401.
  - `tb85`: "a rating is final" becomes "a rating can be updated". "simultaneous ratings: exactly one is saved" becomes "one user's simultaneous ratings: one document". "nobody else may rate" becomes "other residents may rate; municipality and guests may not".
  - `tb86`: "an existing rating is returned and cannot be repeated" becomes "an existing rating is returned and the report stays eligible". "only the reporter may ask" becomes "any resident may ask; municipality gets 403".
  - `ratings-summary.spec.ts` API tests: the "PUT keeps the TB-85/86 rules" test now expects `other` → 200 and a second PUT by the owner → 200 with the new stars.
- [ ] **Step 5:** `npx.cmd playwright test ratings tb85 tb86` should PASS. The UI tests in `ratings-summary` may still fail until Task 2.
- [ ] **Step 6:** Commit `"Ratings: every resident and admin rates, one editable rating each"`.

---

### Task 2: Rating panel (necessary frontend change)

**Files:**
- Modify: `src/components/reports/RatingPanel.tsx`
- Modify: `src/lib/i18n/dictionary.ts` (add `"Update rating": "تحديث التقييم"` and any other new string)
- Test: `tests/e2e/ratings-summary.spec.ts` (UI tests), and new UI tests in `tests/e2e/ratings-everyone.spec.ts`

**Interfaces:**
- Consumes: Task 1's GET `/rating` (`{ eligible, reason?, rating }`, 403 for municipality) and PUT `/rating` (returns the summary).

Changes, keeping the markup and classes:
- Fetch eligibility when `isResident(u?.role)` (today it is `u?.role === "resident"`, which leaves admins on "Loading…").
- An eligible resident or admin always sees the form. It is prefilled from `summary.mine`, and the button reads "Update rating" when `summary.mine` exists, otherwise "Submit rating". After saving: the notice "Thanks, your rating was saved.", the summary refreshed, and the form stays.
- Remove the "Only the resident who reported this can rate the repair." branch. A 403 (`eligibility === null`) shows "Only residents can rate a repair.".
- `recent` list key: `${r.at}-${i}` (several ratings can share a timestamp).

- [ ] **Step 1: Write the failing UI tests.**
  - `ratings-summary.spec.ts`: rename "another resident is told only the reporter can rate…" to "another resident rates too". The other resident sees the "5 stars" radio and submits. "4.0 · 1 rating" becomes "… · 2 ratings" when the reporter rated first. In "the reporter rates from the report page…", after the reload expect the "Update rating" button, choose 2 stars, save, and expect "2.0 · 1 rating".
  - `ratings-everyone.spec.ts`: "an admin rates from the report page". `loginAs(page, adminEmail, "admin")`, open `/explore/${code}`, see the radio "4 stars", submit, see "Thanks, your rating was saved.". Also "municipality staff see that only residents can rate": the text "Only residents can rate a repair." and no radios.
- [ ] **Step 2:** `npx.cmd playwright test ratings` should FAIL.
- [ ] **Step 3:** Implement the panel changes above.
- [ ] **Step 4:** `npx.cmd playwright test ratings tb85 tb86 arabic` should PASS, and `npx.cmd tsx scripts/check-i18n.ts` plus `--unwrapped` should report nothing.
- [ ] **Step 5:** Commit `"Rating panel: any resident or admin rates and can update"`.

---

### Task 3: Contact and misuse limits per account

**Files:**
- Modify: `src/server/services/rate-limit.ts`: add `supportLimitKey`
- Modify: `src/app/api/contact/route.ts`, `src/app/api/misuse-reports/route.ts`
- Test: create `tests/e2e/support-limits.spec.ts`

**Interfaces:**
- Produces: `supportLimitKey(userId: string | undefined, ip: string): string`, which returns `support:user:${userId}` when `userId` is set, otherwise `support:ip:${ip}`.
- Both routes read `const user = await getSessionUser()` once, call `enforceLimit(supportLimitKey(user?.id, clientIp(request)), 5, HOUR, <unchanged message>)`, and pass `user?.id` on to the save call. Contact and misuse keep sharing one allowance.

- [ ] **Step 1: Write the failing tests** in `support-limits.spec.ts`. Every request sends `headers: { "x-forwarded-for": "10.9.9.9" }`. Use a valid contact body copied from `support.spec.ts` and two residents via `apiAs`.
  - "two accounts on one network each have their own limit": A sends 5 (all 201) and the 6th is 429. B, on the same IP, then sends 5, all 201.
  - "an account is not blocked by its network's anonymous limit": an anonymous `request` sends 5, and the 6th is 429. Resident A on the same IP still gets 201.
  - "contact and misuse share one allowance per account": 3 contact + 2 misuse from A answer 201, and the next contact is 429.
  - "signed-out visitors are still limited per network": 5 anonymous requests, then 429. A different IP gets 201.
- [ ] **Step 2:** `npx.cmd playwright test support-limits` should FAIL (account B gets 429).
- [ ] **Step 3:** Implement as above.
- [ ] **Step 4:** `npx.cmd playwright test support-limits support staff-notifications` should PASS.
- [ ] **Step 5:** Commit `"Contact and misuse limits per account when signed in"`.

---

### Task 4: Explore search finds report IDs

The filter (`src/features/reports/lib/filters.ts` `filterReports`) already includes `r.id`. The cards show the ID as `#BE-1001`, though, so a pasted `#BE-1001`, `BE1001` or `be 1001` finds nothing. Step 2 confirms which forms fail before you change anything.

**Files:**
- Modify: `src/features/reports/lib/filters.ts`
- Test: create `tests/e2e/explore-search.spec.ts`

**Interfaces:**
- Produces: `matchesQuery(report: PublicReport, query: string): boolean`, exported and used by `filterReports`. Normalize the query: trim, lowercase, change Arabic-Indic digits `٠-٩` to `0-9`, and drop a leading `#`. A report matches if the existing text haystack contains the normalized query, or if the compacted query (letters and digits only) is non-empty and contained in the compacted ID (`BE-1001` → `be1001`).

- [ ] **Step 1: Write the failing test.** `resetDb`, then two `createReport({ status: "approved", title: "Search target" })` and `createReport({ status: "approved", title: "Other report" })`. Then `page.goto("/explore")`. For each query in `[code, code.toLowerCase(), "#" + code, code.replace("-", ""), code.replace("-", " "), code.split("-")[1]]`: fill `page.getByRole("searchbox", { name: "Search reports" })`. Expect the text `#${code}` visible and "Other report" to have count 0. Also check a street search still works by filling part of the first report's address.
- [ ] **Step 2:** `npx.cmd playwright test explore-search` should FAIL on at least `#BE-…` and `BE1001`. If it passes completely, stop and report: the limitation would then be out of date.
- [ ] **Step 3:** Implement `matchesQuery`.
- [ ] **Step 4:** `npx.cmd playwright test explore-search explore tb71` should PASS.
- [ ] **Step 5:** Commit `"Explore search matches report IDs as shown (#BE-1001, BE1001, 1001)"`.

---

### Task 5: Zero ESLint warnings

The 20 warnings, by fix. None may change what a user sees. Where a real fix would change behaviour, use `// eslint-disable-next-line <rule> -- <reason>` and list it in the report.

| File:line | Rule | Fix |
|---|---|---|
| `postcss.config.mjs:1` | import/no-anonymous-default-export | `const config = {…}; export default config;` |
| `src/check-project.mjs:3`, `tests/offline/tb65-report-submission.test.mjs:21`, `tests/offline/tb79-admin-statistics.test.mjs:16`, `src/features/admin/components/ui.tsx:3` | no-unused-vars | Delete the unused import or variable |
| `src/components/info/ContactForm.tsx:20`, `MisuseForm.tsx:20`, `src/components/municipality/RepairEvidence.tsx:20`, `src/components/reports/ReportForm.tsx:54` | react-hooks/incompatible-library | Replace react-hook-form `watch(...)` with `useWatch({ control, name })` |
| `src/components/ui/Modal.tsx:33` | set-state-in-effect | `mounted` from `useSyncExternalStore(() => () => {}, () => true, () => false)` |
| `src/components/layout/{Navbar:31,PublicLayout:22,SiteChrome:26}`, `src/components/maps/ReportsMap.tsx:67,73`, `src/lib/hooks/useAsync.ts:13`, `src/lib/i18n/LanguageProvider.tsx:33` | set-state-in-effect | Read each one first. Use `useSyncExternalStore` for browser-only values (localStorage, mounted). Derive values during render where the state only mirrors props. Set state in the promise callback instead of synchronously (`useAsync`: reset loading in the event that changes the deps, or key the state by deps). Otherwise use a justified disable. |
| `src/components/reports/ReportDetails.tsx:80,86` | @next/next/no-img-element | Justified disable: these `/api/` photos must skip the image optimizer, which sends no cookie and would cache private photos (same reason as `ReportImage.tsx`) |
| `src/lib/api/client.ts:34` | no-location-assign-relative-destination | Justified disable: a full reload after a 401 is intended, so that it clears client state outside React |

**Files:** the ones in the table. Test: `tests/e2e/lint-clean.spec.ts`.

- [ ] **Step 1: Write the failing test** `lint-clean.spec.ts`: "ESLint reports no errors or warnings". Run `execFileSync(process.execPath, ["node_modules/eslint/bin/eslint.js", ".", "--max-warnings", "0"])` inside `test.setTimeout(300_000)` and expect it not to throw.
- [ ] **Step 2:** `npx.cmd playwright test lint-clean` should FAIL (20 warnings).
- [ ] **Step 3:** Apply the table one file at a time.
- [ ] **Step 4:** `npx.cmd eslint . --max-warnings 0` should exit 0. `npx.cmd playwright test lint-clean dialogs-and-location arabic site-pages form-feedback support maps` should PASS: those specs cover the touched components.
- [ ] **Step 5:** Commit `"ESLint: no warnings"`.

---

### Task 6: Docs, full verification, merge to main

**Files:** `docs/backend-report.md`, `CLAUDE.md` (map: add `models/rating.ts`; `rating.ts` description).

- [ ] **Step 1:** Update `docs/backend-report.md`:
  - A new section "Report limitations fixed (13 December 2026, branch `fix/report-limitations`)" covering each task and its spec.
  - Frontend-change table rows: `RatingPanel.tsx`, the four forms (`useWatch`), the lint-only edits, with reasons.
  - Remove from "Limitations": "Only the reporter can rate…". Change the rate-limit line to "…signed-out visitors on one network share the contact limits".
  - Remove from "Existing problems left alone": the Explore search line and the ESLint line. Fix TB-85/86 wording ("once and final", "only the reporter") where it describes current behaviour.
  - Test results with the numbers from Step 3.
  - Note that `npm run seed` (or the deploy) must run once on production to migrate existing ratings.
- [ ] **Step 2:** `git fetch origin; git merge origin/main` (resolve conflicts keeping teammates' frontend).
- [ ] **Step 3:** Run all checks:
  - `node --import tsx tests/e2e/start-server.ts --build-only` (type check and build)
  - `npx.cmd eslint . --max-warnings 0`
  - `npx.cmd tsx scripts/check-i18n.ts` and `--unwrapped`
  - `node scripts/run-offline-checks.mjs`
  - `npx.cmd playwright test` (full suite, fresh build, no `E2E_SKIP_BUILD`). It should end with 0 failed. Investigate any failure with superpowers:systematic-debugging before going further.
- [ ] **Step 4:** Commit the docs. Then `git push -u origin fix/report-limitations`, `git switch main`, `git merge --ff-only origin/main`, `git merge --no-ff fix/report-limitations`, `git push origin main`.
- [ ] **Step 5:** Report to the user: the test counts, the justified lint disables, and the production migration note.

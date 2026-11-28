# Explore Reports (public map): developer guide

Route: **`/reports`** (public, no login). Details page: **`/reports/[id]`**.
Deep link to a marker: `/reports?report=<id>`.

## 1. Google Maps API key

1. Go to https://console.cloud.google.com and create/select a project (e.g. `baladeye`).
2. **Billing**: link a billing account. Google Maps requires it, even to use the free allowance.
3. **APIs & Services → Library → "Maps JavaScript API" → Enable.**
   That is the only API this feature needs. (Not needed: Places, Geocoding, Static Maps.)
4. **APIs & Services → Credentials → Create credentials → API key.**
5. Click the key → **Restrict it**:
   - *Application restrictions → Websites (HTTP referrers)*. Add:
     `http://localhost:3000/*` and your production domain, e.g. `https://baladeye.example/*`.
   - *API restrictions → Restrict key → Maps JavaScript API only.*
   The key is public (it ships to the browser), so these restrictions are what protect it.
6. Create `.env.local` in the project root (it is git-ignored):

   ```
   NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=AIza...your_real_key
   ```

   Restart `npm run dev` after changing env vars. Never commit `.env.local`.

### Monitoring usage and cost
- **Cloud console → Google Maps Platform → Metrics**: requests per API/key, errors.
- **Google Maps Platform → Quotas**: set a *daily* cap on Map loads so a bug or bot can't run up a bill.
- **Billing → Budgets & alerts**: create a monthly budget with alerts at 50 / 90 / 100 %.
- Pricing (check https://developers.google.com/maps/billing-and-pricing/pricing, it changes):
  Dynamic Maps is billed per map load, with a free monthly cap (10,000 loads at the time of writing).

### Map colours
The map is styled in code to match the template (cream land, teal sea, sage blocks,
green parks, tan main roads, light + dark). Edit `src/features/reports/lib/map-style.ts`
to change it. No Map ID or Cloud styling is needed.

## 2. How it works

| Piece | File |
|---|---|
| Page (server) | `src/app/reports/(explore)/page.tsx` |
| Orchestrator (filters + selection state) | `src/features/reports/components/ExploreReports.tsx` |
| Google Map, markers, preview popup, camera | `.../components/ReportsMap.tsx` |
| List ↔ map sync | `ExploreReports.tsx` (state) + `ReportList.tsx` |
| Marker pin per category (SVG) | `.../lib/pin.ts`, colours in `constants.ts`, icons in `lib/icons.ts` |
| Map colours (template palette) | `.../lib/map-style.ts` |
| Report card (template `.card`) | `.../components/ReportCard.tsx` |
| Header / footer / mobile tab bar (temporary) | `.../components/TemporaryShell.tsx` |
| Placeholder links (`/report`, `/login`, `/signup`) | `.../site-links.ts` |
| Data + privacy filter | `src/features/reports/data/reports.service.ts` |
| Mock data (delete later) | `src/features/reports/data/mock-reports.ts` |

- Markers are classic `google.maps.Marker`s, one per report (no clustering). Custom map colours only work
  on maps without a Map ID, and `AdvancedMarker` needs a Map ID. Google has deprecated `google.maps.Marker`
  (2024) but says it is not scheduled for removal and that it will give 12 months' notice. If that changes,
  only `ReportMarkers` in `ReportsMap.tsx` and `lib/pin.ts` need to be migrated.
- Clicking a marker opens the preview (InfoWindow) and scrolls the matching list row into view.
- Clicking a report card pans/zooms to the marker and opens the preview.
- Changing filters updates both markers and list, and re-fits the map to the visible reports
  (Clear Filters returns to the whole of Lebanon).
- **Privacy:** `getPublicReports()` keeps only `approved`, `in_progress`, `resolved` and copies an explicit
  allow-list of fields. Reporter data never reaches the browser. Non-public ids return 404.

## 3. Connecting the real backend

Edit only `loadReportRecords()` in `reports.service.ts` (e.g. a Mongoose query filtered by
`status: { $in: PUBLIC_REPORT_STATUSES }`) and return records shaped like `ReportRecord` (`types.ts`).
If photos are hosted on another domain, add it to `images.remotePatterns` in `next.config.ts`.

## 4. Testing locally

```bash
npm install
cp .env.example .env.local     # then paste your key
npm run dev                    # http://localhost:3000/reports
npm run lint && npx tsc --noEmit
```

Checklist:
- [ ] Whole of Lebanon visible on load; zoom/pan work; 33 markers.
- [ ] Marker click → preview with photo, description, location, status, date, **View Details**.
- [ ] View Details opens `/reports/<id>`.
- [ ] Report card click → map flies to the marker; marker click → card scrolls into view.
- [ ] Category chip / Status / Location / search update markers **and** list; Clear filters resets.
- [ ] Count reads "Showing X of 33 reports" when filtered.
- [ ] `/reports/r-9001` (pending) and `/reports/nope` show "Report not found" (404).
- [ ] Remove the key → map panel shows the fallback and the list still works (rows link to details).
- [ ] Resize to phone width: map on top, legend strip under it, cards below, bottom tab bar visible.
- [ ] Map colours match the template (cream land, teal sea, green parks, tan main roads).
- [ ] `Report an Issue`, `Log in`, `Sign up` links 404 for now (placeholders, see `site-links.ts`).

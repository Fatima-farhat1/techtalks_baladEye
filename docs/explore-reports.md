# Explore Reports (public map): developer guide

Route: **`/explore`** (public, no login). Details page: **`/explore/[id]`**.
Deep link to a marker: `/explore?report=<id>`.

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
| Page (server) | `src/app/(public)/explore/(list)/page.tsx` |
| Orchestrator (filters + selection state) | `src/features/reports/components/ExploreReports.tsx` |
| Google Map, markers, preview popup, camera | `.../components/ReportsMap.tsx` |
| List ↔ map sync | `ExploreReports.tsx` (state) + `ReportList.tsx` |
| Marker pin per category (SVG) | `.../lib/pin.ts`, colours in `constants.ts`, icons in `lib/icons.ts` |
| Map colours (template palette) | `.../lib/map-style.ts` |
| Report card (template `.card`) | `.../components/ReportCard.tsx` |
| Header / footer / mobile tab bar (temporary) | `.../components/TemporaryShell.tsx` |
| Placeholder links (`/report`, `/login`, `/signup`) | `.../site-links.ts` |
| Data + privacy filter | `src/features/reports/data/reports.service.ts` |
| Demo data (seed only) | `src/server/seed/reports-data.ts` |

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

## 3. Data

`reports.service.ts` reads MongoDB through `src/server/services/reports.ts`. Uploaded photos are served
by `/api/reports/<id>/photo`. See `docs/backend-report.md`.

## 4. Testing

```bash
npm run test:e2e                      # includes the explore filters and privacy checks
npm run seed -- --demo && npm run dev # manual check at http://localhost:3000/explore
```

Manual map checks (need an API key):
- [ ] Whole of Lebanon visible on load; zoom and pan work.
- [ ] Marker click opens the preview; **View Details** opens the report.
- [ ] Report card click flies to the marker; marker click scrolls the card into view.
- [ ] Category, status, location and search update markers and list; Clear filters resets.
- [ ] Without a key the map panel shows the fallback and the list still works.
- [ ] Phone width: map on top, legend under it, cards below, bottom tab bar visible.
- [ ] Map colours match the template.

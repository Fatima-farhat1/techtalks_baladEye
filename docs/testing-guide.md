# Testing BaladEye

These instructions apply to `main`. The current integration and known verification limits are described in [backend-summary.md](backend-summary.md).

## Setup

Install the Node version in `.nvmrc`, dependencies and a browser. Copy `.env.example` to `.env.local` and configure `MONGODB_URI` and `NEXT_PUBLIC_GEOAPIFY_KEY`. Use a MongoDB replica set for transaction-backed operations such as unpublishing a flagged report. Keep `NEXT_PUBLIC_MUNICIPALITY_MOCKS=false` to use real municipality data. Sign-in is Google only: set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `AUTH_SECRET` (the Google OAuth client needs the redirect URI `http://localhost:3000/api/auth/callback/google`). Optional `DEEPL_API_KEY` enables Arabic translation. Restart the app after changing settings. Never share or commit secrets.

```powershell
npm install
Copy-Item .env.example .env.local
npm.cmd run seed -- --demo --admin you@gmail.com
npm run dev
```

Only seed a database intended for testing. Adding `--reset` deletes its existing data. Demo accounts own the demo data but nobody can sign in as them. `--admin` makes your Google account an admin; add other staff (moderators, municipality crews) on the admin Staff page, then sign in with those Google accounts. The first Google sign-in asks for a username.

## Automated checks

```powershell
npm run lint
node scripts/run-offline-checks.mjs
npx tsx scripts/check-i18n.ts
npx tsx scripts/check-i18n.ts --unwrapped
npm run test:e2e
```

The browser suite builds the app and uses an isolated temporary MongoDB replica set. It uses fake DeepL and mail services. Some optional tests are skipped unless enabled. Do not assume a skipped test passed. The first run may need a MongoDB binary; install Chromium with `npx playwright install chromium` and set `$env:PW_CHANNEL="chromium"` if Chrome is unavailable. Ports used by the test services must be free.

For the optional real municipality client and live Geoapify checks, run separately with the required environment and a configured key:

```powershell
$env:E2E_MUNICIPALITY_REAL="1"
npx playwright test municipality-real
Remove-Item Env:E2E_MUNICIPALITY_REAL
$env:E2E_MAPS_LIVE="1"
npx playwright test maps-live
Remove-Item Env:E2E_MAPS_LIVE
```

Live Geoapify requests use the configured account and may consume its allowance. Avoid `E2E_SKIP_BUILD` when verifying configuration changes, since public variables are embedded at build time.

## Manual checks

- As a resident, submit an empty report and check that the summary identifies missing fields. Try invalid and oversized images, then correct the fields and submit a valid report. Confirm server errors are visible.
- Search for an address, select and drag the pin, use current location if permission is granted, and confirm the location before submission. Check the public map and filters.
- As an admin, review, approve and assign a report. As the assigned municipality, open it, update progress and submit repair evidence. Check that an account assigned elsewhere cannot access it. As an admin, review the evidence and confirm the resident sees the result.
- Switch municipality pages to Arabic and verify report content and interface text. Switch back to English and check the original content. Translation needs the DeepL key and should reuse cached results.
- Check the Google sign-in and username step, contact, misuse and evidence forms with missing or invalid inputs. Check notifications and the resident rating flow after a repair is approved.

When reporting a failure, include the account role, steps, expected and actual result, and relevant browser or server error. Do not include keys or database credentials.

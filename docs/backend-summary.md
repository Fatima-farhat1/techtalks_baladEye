# BaladEye integration summary

BaladEye lets residents report local infrastructure problems, administrators review and assign them, and municipalities track work and submit repair evidence. The application uses Next.js, MongoDB and role-based server checks.

## What was completed

The backend work was integrated into `main`, including municipality assignments, report details, progress updates, repair evidence, notifications and the existing moderation and rating flows. Municipality screens use real data by default; a municipality account must be linked to the relevant municipality. The former `afif/backend-work` branch was merged and removed. `main` remains the shared branch.

Maps and location search use Geoapify and Leaflet. Configure `NEXT_PUBLIC_GEOAPIFY_KEY` in each environment and rebuild or restart after changing it. Residents can select or drag the location pin. Uploaded photos are resized and stripped of metadata.

The Arabic interface uses handwritten translations where available. Assigned report content can use the cached DeepL translation service when Arabic is selected; already Arabic text is left alone and cached translations are reused to limit free-plan usage. Configure `DEEPL_API_KEY` to enable the service.

Sign-in is Google only (Auth.js). On the first sign-in a person chooses a unique username (residents also accept the guidelines and may pick a district) and only then is the account stored in MongoDB. Older accounts are linked by verified email and passwords were removed. Admins add staff by Google email on the Staff page; the first admin comes from `npm run seed -- --admin you@gmail.com`.

Report submission now identifies missing or invalid fields in a focused error summary and displays server errors. Invalid replacement photos are cleared. Form validation was also updated for the current Zod resolver across report, account, contact, misuse and evidence forms.

## Verification and remaining setup

The integration review included a production build, lint and translation checks, 372 offline checks, live Geoapify checks and a real municipality flow. The location pin was also checked manually. A full browser run reported 294 passed, five skipped and one focus-related failure; after a fresh build the affected form tests passed, as did 13 final review tests. This is not a clean full-suite pass, so rerun the full suite before treating it as one. See [testing-guide.md](testing-guide.md) for commands and manual checks.

Use a MongoDB replica set for transaction-backed operations, including flag unpublishing. Configure the public Geoapify key in the hosting environment and rebuild. Google sign-in needs `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `AUTH_SECRET`, with the redirect URI `https://<site>/api/auth/callback/google` in the Google OAuth client. DeepL credentials are optional for translation. Deployment and live hosting should be verified separately. Never commit `.env.local` or credentials.

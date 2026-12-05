# BaladEye

Next.js (App Router) · React · TypeScript · Tailwind CSS · React Hook Form · Zod

## Run
```bash
npm install
cp .env.example .env.local   # configure MongoDB and Geoapify; never commit this file
npm run seed -- --demo       # accounts and demo reports
npm run dev
```
Use a MongoDB replica set for transaction-backed operations, including flag unpublishing. Set `NEXT_PUBLIC_GEOAPIFY_KEY` for maps and address search, and keep `NEXT_PUBLIC_MUNICIPALITY_MOCKS=false` for real municipality data. `DEEPL_API_KEY` enables cached Arabic translation; Gmail credentials enable password-reset email. Restart the server after changing environment settings.

Open http://localhost:3000 and http://localhost:3000/design-system to preview all shared components.
Demo accounts on a local database (password `password1`): `taken@admin.com`,
`resident@baladeye.test`, `municipality@baladeye.test`.

Tests: `npm run test:e2e`. How to check the features: [docs/testing-guide.md](docs/testing-guide.md).
Backend details and deployment: [docs/backend-report.md](docs/backend-report.md).
On Windows PowerShell, run the seed as `npm.cmd run seed -- --demo` (plain `npm` drops `--demo`).

## Structure
- `src/app` routes (App Router)
- `src/components/ui` Button, Input, Card, Modal, StatusBadge, CategoryIcon, Loading/Empty/Error states
- `src/components/layout` Logo, Navbar (responsive + mobile menu), Footer, SiteShell
- `src/lib` utils, constants (statuses, categories), navigation per role
- `src/types` shared TypeScript types

## Notes
- Design tokens live in `tailwind.config.ts` (ink, cone, paper, line, muted, link, status colours, type scale).
- Role navigation is UI only. Authorization is enforced by the server code in `src/server`.
- Counts shown in designs are placeholders; always derive numbers from data.

## Routes
- Resident: `/dashboard`, `/my-reports`, `/report/new`, `/report/[id]`, `/report/[id]/submitted`
- Municipality: `/municipality`, `/municipality/reports/[id]`
- Admin: `/admin` and its subpages. Public: `/explore`, `/explore/[id]`
- Access to data is enforced on the server; role redirects in the UI are only routing.

## Map integration
Set `NEXT_PUBLIC_GEOAPIFY_KEY` in `.env.local` and restart the dev server. Maps use Geoapify tiles with Leaflet; report location search and reverse geocoding use Geoapify. Set the same public variable in Vercel before building. Use `NEXT_PUBLIC_MUNICIPALITY_MOCKS=false` for real municipality reports.

## API
The API lives in `src/app/api`. See the tables in `docs/backend-report.md` and
`docs/admin-api-contract.md`.

Project handoff and integration summary: [docs/backend-summary.md](docs/backend-summary.md).

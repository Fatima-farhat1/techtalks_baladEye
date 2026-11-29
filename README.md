# BaladEye

Next.js (App Router) · React · TypeScript · Tailwind CSS · React Hook Form · Zod

## Run
```bash
npm install
cp .env.example .env.local   # never commit .env.local; set MONGODB_URI
npm run seed -- --demo       # accounts and demo reports
npm run dev
```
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
- Municipality (sample data for now): `/municipality`, `/municipality/reports/[id]`
- Admin: `/admin` and its subpages. Public: `/explore`, `/explore/[id]`
- Access to data is enforced on the server; role redirects in the UI are only routing.

## Map integration
`src/components/maps/MapPickerSurface.tsx` is a placeholder. Swap its body for Developer 2's Google Maps component and keep the props (`value`, `onChange({lat, lng, address})`).

## API
The API lives in `src/app/api`. See the tables in `docs/backend-report.md` and
`docs/admin-api-contract.md`.

# BaladEye Frontend

Next.js (App Router) · React · TypeScript · Tailwind CSS · React Hook Form · Zod

## Run
```bash
npm install
cp .env.example .env.local   # never commit .env.local
npm run dev
```
Open http://localhost:3000 and http://localhost:3000/design-system to preview all shared components.

## Structure
- `src/app` routes (App Router)
- `src/components/ui` Button, Input, Card, Modal, StatusBadge, CategoryIcon, Loading/Empty/Error states
- `src/components/layout` Logo, Navbar (responsive + mobile menu), Footer, SiteShell
- `src/lib` utils, constants (statuses, categories), navigation per role
- `src/types` shared TypeScript types

## Notes
- Design tokens live in `tailwind.config.ts` (ink, cone, paper, line, muted, link, status colours, type scale).
- Role navigation is UI only. Authorization is enforced by the backend.
- Counts shown in designs are placeholders; always derive numbers from data.

## Auth (mock mode)
Mock mode is on unless `NEXT_PUBLIC_USE_MOCKS=false`.
- Login: any valid email + password `password1`. Wrong password shows the attempts-left banner; 3 failures trigger the lock message.
- Emails containing `admin` or `municipality` get that mock role. `taken@example.com` is already registered (sign-up error).
- Real endpoints and expected request/response shapes are documented at the top of `src/lib/api/auth.ts`.

## Routes (mock mode)
- Resident (log in with any email + `password1`): `/dashboard`, `/my-reports`, `/report/new`, `/report/[id]`, `/report/[id]/submitted`
- Municipality (email containing `municipality`): `/municipality`, `/municipality/reports/[id]`
- Admin (email containing `admin`): `/admin` placeholder
- Role layouts redirect by the mock session. This is UI routing only, not authorization.

## Map integration
`src/components/maps/MapPickerSurface.tsx` is a placeholder. Swap its body for Developer 2's Google Maps component and keep the props (`value`, `onChange({lat, lng, address})`).

## API contracts to confirm with backend
See the header comments in `src/lib/api/auth.ts` and `src/lib/api/reports.ts`.

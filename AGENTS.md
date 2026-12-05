<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project guidance

BaladEye is a Next.js App Router and MongoDB application for reporting local issues. Read `CLAUDE.md` and the relevant files in `docs/` for the existing architecture and handoff before making changes. Keep existing design and role-based server checks intact unless the task calls for a change. Update the relevant documentation when behavior or setup changes.

Work on `main` unless the task specifies otherwise. Never commit environment files or API keys. Use `docs/testing-guide.md` to choose checks appropriate to the change, and report any checks that could not be run. Municipality APIs use real data by default; Geoapify uses `NEXT_PUBLIC_GEOAPIFY_KEY`.

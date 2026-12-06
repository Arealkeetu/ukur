<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project context

- **Before building or changing any page, read `DESIGN.md`** (the look, phone
  rules, words) and match it.

- The app: **Ukur**, a phone-first boutique manager for one real tailor — FADS
  Studio, which sews baju kurung moden and kurung Pahang. Built for ILMUcode:
  Jom Bina (1–8 Dec 2026).
- Measurements are **inches** (quarters allowed, e.g. 36.75), and her 23 field
  names live in `src/lib/measurements.ts` — use those exact keys.
- One folder per feature under `src/app/` (today, customers, orders, invoices,
  calendar) so teammates don't edit the same files.
- Every table has `owner_id` and row-level security. Never bypass it, and never
  put a secret key in browser code (only publishable keys are safe client-side).
- Never commit or print `.env.local`. No real customer data anywhere.
- Mobile first: must work on a phone.
- Don't commit or push unless asked.
- Run `npm run build` and `npm test` before saying a task is done.

## Vault logging rule (user requirement)

Whenever anything major or new is added to this repo (new feature, new page, new schema/table, deployment, architectural decision), log it in the UkurVault:

- Update `02-projects/ukur-boutique/overview.md` (status / done list / data model) via the ukur-vault MCP tools.
- Optionally create a dedicated note under `02-projects/ukur-boutique/` for bigger items, with [[wikilinks]] back to the overview.
- Never put real customer data in the vault — made-up examples only.

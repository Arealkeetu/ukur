# Ukur — phone-first boutique manager for FADS Studio

One app for a real tailor: Zapan's mum, who runs FADS Studio and sews baju kurung
moden and kurung Pahang. Today she does everything on a paper order form, WhatsApp
and memory. Ukur is her boutique manager: customers, her 23 measurements, orders,
fittings and payments in one place on her phone.

Built for ILMUcode: Jom Bina (YTL AI Labs, 1–8 Dec 2026), for one of our mums.

**Live:** https://ukur-eight.vercel.app (tap "Try the demo"; see the demo note below)

## Status (updated 7 Dec, night)

**All five features are in `main` and live, including the per-customer marking sheet (8 Dec).** Only invoice polish is cut.

**7 Dec night, Mum's feedback round (PRs #19–#25, built in ILMUcode):**
- **Home** dashboard (the Today tab): *Focus now* (late → rush → due ≤ 2 days → fitting today → ready to collect), tappable tiles, quick actions, next 7 days.
- **Every order opens** `/orders/<id>`: see and edit everything (garment, lining, rush, dates, stage, price, notes), payments, delete (asks first). **‹ Back / Next ›** stage stepper, and **Undo** for 6 s after Next on the lists.
- **Editable total**: starts at the usual price, Mum can type her own; "Use usual price" resets it.
- **Days left** on every order ("2 days late", "Due today", "3 days left"); **dates d/m/y** everywhere (`src/lib/dates.ts`).
- **Collected** orders leave the board, kept under "Show collected (N)".
- **Calendar** like Google's month view: name chips per day coloured by phase (Fitting, Due, Ready, Late, Rush edge) with a legend in words; tap a day for its details.
- **Customers**: edit details, list of their orders, **in / cm** switch (always saved in inches).
- **Navigation**: icons on the tabs, back links on sub-pages, Invoices one tap from Home, everything links to where you can edit it.
- **Login fix**: after Sign in it now goes to Home (it used to stay on /login).
- Checked at 360 and 375 px against `DESIGN.md` (tap targets, no sideways scroll, input sizes): clean; 47 tests pass.

### Done ✅

| Area | What's in | Where |
|---|---|---|
| Project setup | Next.js 16 (App Router, TS, Tailwind) + team repo on GitHub | whole repo |
| Login & security | Email/password login with a "Try the demo" button, session refresh, signed-out users redirected to `/login`, sign-out in the header. Row-level security on every table (each user sees only their own rows) | `src/proxy.ts`, `src/app/login`, `src/lib/supabase/` |
| Database | All 5 tables via `supabase/schema.sql` (customers, measurement_sets, orders, invoices, payments) with owner_id + RLS, per-user invoice numbers, grants to authenticated only, nothing at all for signed-out visitors (anon) | `supabase/` |
| Team Supabase | Live in Airil's Supabase org (project **Boutique**): schema run, demo account `demo@ukur.app` created, demo data from `seed.sql` loaded (6 made-up customers, 8 orders, 6 invoices, 5 deposits). "Try the demo" tested 5 Dec | Supabase dashboard |
| Look | **Atelier** (6 Dec): plum, tape-measure yellow, linen ground, Plus Jakarta Sans, on every page; always light. Rules in `DESIGN.md` | `src/app/globals.css`, `src/app/layout.tsx` |
| ★ Customers | List + add customers, WhatsApp "Chat" button, customer page with the 23 measurements in inches (quarters allowed), past measurement sets, "Re-measure?" after 2 months | `src/app/customers` |
| ★ Orders + Today | New-order form with garment, lining, rush and add-ons, live price; Today tab: rush first, then overdue, then due today, one-tap "→ Next" through stages; board of all orders by stage | `src/app/today`, `src/app/orders`, `src/lib/pricing.ts` |
| ★ Payments + invoice | Invoice with auto number (INV-2026-0001), price from the order, 50% deposit suggested, payments (QR/transfer/cash), balance on collection, "Share on WhatsApp" with a ready-made simple-Malay message | `src/app/invoices`, `src/lib/invoice.ts` |
| ★ Calendar | Month view of fittings and due dates; a day with an order due is marked full (she sews max 1 piece a day); "This month" list with readable dates (Airil, PR #15; fixes PR #17) | `src/app/calendar` |
| ★ Cutting plan: fabric needed | Garment, fabric width (45" / 60" / other) and motif → metres to bring, from Mum's rule, with where the number came from (PR #16) | `src/app/cutting`, `src/lib/fabric.ts` |
| ★ Cutting plan: marking sheet | Pick a customer (or tap "Cutting sheet ›" on her page or an order): her newest measurements become chalk marks for every piece (baju front/back, sleeve ×2, kain front/back; moden or Pahang), ↓ down and → across with Mum's allowances added and the sum written out, a scaled drawing of each half piece, "Check" on starting values (ease, neck, flare, sleeve cap), and a warning if a piece won't fit the folded fabric (PRs #27–28) | `src/app/cutting`, `src/lib/marking.ts` |
| Bottom nav | Today · Customers · Orders · Calendar · Cutting (fits a 360 px phone) | `src/app/AppShell.tsx` |
| Pricing + fabric maths | Unit-tested: moden RM80, Pahang RM70, lining ×2, rush +RM50, add-ons, 50% deposit; fabric rule 45" 4 m, 60" 3.5 m, motif +1 m; dates, stages, units and marking sheet (`npm test`, 69 tests) | `src/lib/*.test.ts` |

### Left before submission 🔜 (code freeze: **Mon 7 Dec 11:59 pm**)

| Task | Who |
|---|---|
| **"Try the demo" on the live site** (not working yet: the live build has no demo login). Add `NEXT_PUBLIC_DEMO_EMAIL` and `NEXT_PUBLIC_DEMO_PASSWORD` in Vercel (values from Zapan), then **Redeploy** (`NEXT_PUBLIC_` values are baked in at build time). An env change isn't a commit, so this can still happen on 8 Dec morning | Airil (Vercel owner) |
| Mum's own account, Mum uses it on real orders, real-user proof (blurred photos + her quote; she has agreed) | Zapan |
| **2-min demo video** (demo account only) | Zapan |
| **Phone check** of every page on an iPhone (Mum covers Android) | open |
| Submit on the Hackathon Site (live link, video, repo, one line + proof) by **Tue 8 Dec 11:59 am** | Alya |

**Cut (not enough time to do well):** invoice polish. The marking sheet's starting values (marked "Check") still need Mum to compare one sheet with her own paper pattern.

## Features (for 8 Dec)

| Feature | What it does |
|---|---|
| Customers | Her 23 measurements in inches (the paper form's list), saved per customer; "Re-measure?" prompt when the newest set is older than 2 months |
| Orders + Today | What's due first, and why: rush first, then overdue, then due today, with one-tap stage advance |
| Calendar | Fittings and due dates by month; a day with an order due is marked full (she sews max 1 piece a day) |
| Payments + invoice | Moden RM80, Pahang RM70, lining ×2, rush +RM50, add-ons; 50% deposit, balance on collection; invoice shared on WhatsApp |
| Cutting plan | How much fabric to bring, from her rule, and the marks for each piece from the customer's measurements |

## Design rules

`DESIGN.md` has the look (classes to copy), phone rules and wording. ILMUcode reads
it through `AGENTS.md`; check your page against it before you push.

## Design doc

The team's vision, screen mockups, tasks and timeline live in the Google Doc
**"Ukur: design doc"** (link pinned in the TeamLeng WhatsApp group).
**Read it before starting a task.**

## Stack

- **ILMUcode** — we build with it (hackathon rule)
- **Next.js 16** (frontend and backend, App Router, TypeScript, Tailwind)
- **Supabase** — login, row-level security, a demo account for judges, the
  owner's real account separate
- **Vercel** — hosting, every push to `main` redeploys

No separate Express server.

## Team

- **Airil** — lead
- **Alya** — submission + Discord
- **Izzah**
- **Zapan** — foundation, cutting plan, merges, real-user proof, demo video

What's left is in **Left before submission** above.

## How we work

- Build in ILMUcode. Be specific: name the files and the goal.
- GLM 5.3 Flash for small edits, GLM 5.3 for big ones; a fresh session per task.
- One branch per task (e.g. `calendar`), never `main`. Pull before you start.
- Small commits.
- When it works, push your branch and post in the group; **Zapan reviews and
  merges it into `main`** (main deploys to Vercel by itself).
- Push by **Mon 7 Dec 10 am**; features merged by 12 pm; last commit by **Mon 7 Dec 11:59 pm**.

## Rules

- No real customer data in the code, the demo or the video — made-up customers only.
- Never commit `.env.local`.
- Must work on a phone screen. Keep text short and simple, in English or Malay.

## Getting started

```bash
git clone https://github.com/Arealkeetu/ukur   # this is the team repo
cd ukur
npm install
```

Get the `.env.local` values from Zapan or Airil privately, never in the group
(see `.env.example` for the four variable names). They point at the team
Supabase project, **Boutique** in Airil's org; ask Airil to invite you if you
need the dashboard. Then:

```bash
npm run dev
# open http://localhost:3000
```

Already done for the team project, so only for a brand-new Supabase project:
run `supabase/schema.sql` in the SQL Editor, create the demo user in
Authentication → Users (same email and password as `.env.local`, "Auto Confirm"
ticked), paste its UID at the top of `supabase/seed.sql`, then run it.
Don't commit the UID.

## Data model

| Table | Key fields |
|---|---|
| customers | id, owner_id, name, phone (WhatsApp), notes, created_at |
| measurement_sets | id, owner_id, customer_id, values (jsonb, 23 fields in inches), taken_at |
| orders | id, owner_id, customer_id, order_no, garment_type (moden/Pahang/other), status, due_date, fitting_date, rush, lining, add_ons (jsonb), price, notes, measurement_set_id |
| invoices | id, owner_id, order_id, number (INV-2026-0001), issued_at, total, deposit_due |
| payments | id, owner_id, invoice_id, kind (deposit/balance), amount, method (qr/transfer/cash), paid_at |

One order = one garment; a family set is several orders. Order flow:
**consult → measured → invoiced → deposit_paid → cutting → sewing → fitting →
ready → collected**. Every table has `owner_id` + row-level security: each
signed-in user only sees their own rows.

## Pages

| Route | What |
|---|---|
| `/login` | email + password sign-in, "Try the demo" button |
| `/today` | **Home**: Focus now, tiles, quick actions, next 7 days |
| `/orders/[id]` | one order: see + edit everything, Back/Next stage, payments, delete |
| `/customers` | customer list, add form, WhatsApp chat |
| `/customers/[id]` | her details, 23-measurement form (inches), past sets, re-measure prompt |
| `/orders` | stage board, new order with garment/lining/rush/add-ons and live price |
| `/invoices` | create invoice (price from order, 50% deposit), record payments, WhatsApp message |
| `/calendar` | month view of fittings and due dates, full days marked, "This month" list |
| `/cutting` | fabric needed + marking sheet: customer, garment, width, motif → metres to bring and the marks per piece |

## Judging (so we build the right things)

- Works and does what it says — 40%
- A real person (Mum) used it — 30%
- Creative problem + solution — 20%
- 2-min demo video — 10%

Working + Mum really using it = 70%. Don't build extras.

## Submission (by 8 Dec 11:59 am MYT)

- Live link (keep it working until 14 Dec)
- 2-minute demo video
- This repo with its history
- Proof the owner used it

## Credits

Built in **ILMUcode**. Planning docs, specs, ILMUcode prompts and code reviews were
done with Claude Code (Anthropic). An early cutting-engine prototype (in the old
`Boutique` repo, not this one) was written with Claude Code.

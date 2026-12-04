# Ukur — Boutique App

One app for a real tailor: Zapan's mum, who runs FADS Studio and sews baju kurung
moden and kurung Pahang. Today she does everything on a paper order form, WhatsApp
and memory. This app is her boutique manager: customers, measurements, orders,
fittings and payments in one place on her phone.

Built for ILMUcode: Jom Bina (YTL AI Labs, 1–8 Dec 2026).

## Status (updated 4 Dec evening)

### Done ✅

| Area | What's in | Where |
|---|---|---|
| Project setup | Next.js (App Router, TS, Tailwind) + git repo on GitHub | whole repo |
| Supabase | Project created; all 6 tables via `supabase/schema.sql` (customers, measurement_sets, orders, order_items, invoices, payments) with statuses, invoice-number generator, RLS + grants (`supabase/grants.sql`) | `supabase/` |
| ★ Customers | List + add customers, WhatsApp "Chat" button per customer. Mobile-first. | `src/app/customers` |
| ★ Orders + Today | Today tab: rush first, then overdue, then due today, with one-tap "→ Next" through the order stages. Board tab: all orders grouped by stage. Add-order form. | `src/app/orders`, `src/lib/orders.ts` |
| ★ Payments + invoice | Create invoice with auto number (INV-2026-0001 style), record deposit/balance (cash/transfer/DuitNow), running balance, "Share on WhatsApp" with a ready-made payment message. Order auto-moves to invoiced / deposit_paid. | `src/app/invoices`, `src/lib/invoice.ts` |

Commits so far are all dated 4 Dec — inside the 1–7 Dec window.

### Next up 🔜 (in this order, per the orientation)

1. **Measurements on the customer page** — her 23 measurements in inches (same list
   as the paper form), saved per customer in `measurement_sets`, with a
   "re-measure?" prompt after 2 months. *This is the biggest gap in the ★ core.*
2. **Pricing rules in invoices** — kurung moden RM80, kurung Pahang RM70, lining ×2,
   rush +RM50, add-ons; 50% deposit auto-calculated, balance at collection.
3. **Calendar** (issue #2 remainder) — month/week view of fittings, collections and
   due dates; marks days already full (she sews max 1 piece a day; fitting is 2–3
   days before due date).
4. **Cutting plan** (`/cutting`, issue #4) — kurung moden + Pahang marks per piece
   (labuh, waist, bust, hip, sleeves) with her allowances (¾" seams, 1" hem), plus
   fabric needed: 45" → 4 m, 60" → 3.5 m, +1 m for a motif, more for bigger sizes.
5. **Deploy to Vercel** + made-up demo data (Sun 6: Mum tries a real order).
6. **2-min demo video** + photos of Mum using it (Mon 7).

### Known gaps vs the orientation PDF

- Repo question: the orientation names the team repo
  `myinspiration1067-crypto/Boutique` — confirm with the team whether work moves
  there. Nothing here is wasted; it all transfers.
- No real customer data anywhere, per the rules — demo customers are made-up.

## Stack

- **Next.js** (frontend and backend, in this repo) — App Router, TypeScript, Tailwind
- **Supabase** (Postgres database)
- **Vercel** (hosting, every push to `main` redeploys)

No separate Express server.

## Getting started

```bash
npm install
npm run dev
# open http://localhost:3000
```

Put the Supabase keys in `.env.local` (never commit it):

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

Then run `supabase/schema.sql` and `supabase/grants.sql` in the Supabase SQL Editor.

## Data model

| Table | Key fields |
|---|---|
| customers | id, name, phone (WhatsApp), notes, created_at |
| measurement_sets | id, customer_id, garment_type, values (jsonb {key: number}), unit, taken_at |
| orders | id, customer_id, status, due_date, fitting_date, rush, notes, created_at |
| order_items | id, order_id, garment_type, design_notes, fabric_source (customer/shop), measurement_set_id, price |
| invoices | id, order_id, number (INV-2026-0001), issued_at, total, deposit_due |
| payments | id, invoice_id, kind (deposit/balance), amount, method (cash/transfer/DuitNow), paid_at |

Order flow: **consult → measured → invoiced → deposit_paid → cutting → sewing →
fitting → ready → collected**. She sews max 1 piece a day; fitting is 2–3 days
before the due date.

## Pages

| Route | What |
|---|---|
| `/customers` | customer list, add form, WhatsApp chat |
| `/orders` | Today priority list + stage board, add order, advance stage |
| `/invoices` | create invoice, record payments, share on WhatsApp |
| `/cutting` | *(coming)* cutting marks + fabric needed |

## Judging (so we build the right things)

- Works and does what it says — 40%
- A real person (Mum) used it — 30%
- Creative problem + solution — 20%
- 2-min demo video — 10%

Working + Mum really using it = 70%. Don't build extras.

## Rules

- No real customer data in the repo, the demo or the video. Use made-up customers.
- Must work on a phone screen. Keep text short and simple, in English or Malay.
- Pull before you push. Small commits. Commits must be dated 1–7 Dec.
- Touching someone else's file? Say so in the group first.

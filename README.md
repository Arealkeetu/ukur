# Ukur

A tailor's assistant for a real boutique that sews baju kurung. Built for ILMUcode: Jom Bina (YTL AI Labs, 1–8 Dec 2026).

## What it is

One place for a boutique owner to keep customers, their measurements, orders, invoices and the cutting plan. Her real flow, which the order status follows:

**consult → measured → invoiced → deposit_paid → cutting → sewing → fitting → ready → collected**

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

Ask whoever sets up Supabase for the keys and put them in `.env.local` (never commit it):

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

## Data model

| Table | Key fields |
|---|---|
| customers | id, name, phone (WhatsApp), notes, created_at |
| measurement_sets | id, customer_id, garment_type, values (jsonb {key: number}), unit, taken_at |
| orders | id, customer_id, status, due_date, fitting_date, rush, notes, created_at |
| order_items | id, order_id, garment_type, design_notes, fabric_source (customer/shop), measurement_set_id, price |
| invoices | id, order_id, number (INV-2026-0001), issued_at, total, deposit_due |
| payments | id, invoice_id, kind (deposit/balance), amount, method (cash/transfer/DuitNow), paid_at |

## Rules

- No real customer data in the repo, the demo or the video. Use made-up customers.
- Must work on a phone screen. Keep text short and simple, in English or Malay.
- Pull before you push. Small commits.

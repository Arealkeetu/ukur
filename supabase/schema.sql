-- Ukur schema. Run this once in the Supabase SQL Editor (Dashboard → SQL Editor → New query).

create extension if not exists "pgcrypto";

-- customers: the boutique's regulars. phone is a WhatsApp number.
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);

-- measurement_sets: one set of measurements for one garment, in cm or inches.
create table if not exists public.measurement_sets (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  garment_type text not null,          -- e.g. 'baju_kurung', 'kain'
  values jsonb not null default '{}',  -- {key: number}, e.g. {"dada": 92, "panjang": 100}
  unit text not null default 'cm' check (unit in ('cm', 'in')),
  taken_at timestamptz not null default now()
);

-- orders: one job through the boutique's stages.
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  status text not null default 'consult'
    check (status in ('consult','measured','invoiced','deposit_paid','cutting','sewing','fitting','ready','collected')),
  due_date date,
  fitting_date date,
  rush boolean not null default false,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_due_date_idx on public.orders(due_date);

-- order_items: garments within an order.
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  garment_type text not null,
  design_notes text,
  fabric_source text not null default 'shop' check (fabric_source in ('customer', 'shop')),
  measurement_set_id uuid references public.measurement_sets(id) on delete set null,
  price numeric(10,2) not null default 0
);

-- invoices: one per order. number format INV-2026-0001.
create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  number text not null unique,
  issued_at timestamptz not null default now(),
  total numeric(10,2) not null default 0,
  deposit_due numeric(10,2) not null default 0
);

-- payments: deposit then balance.
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'balance')),
  amount numeric(10,2) not null,
  method text not null check (method in ('cash', 'transfer', 'DuitNow')),
  paid_at timestamptz not null default now()
);

create index if not exists payments_invoice_idx on public.payments(invoice_id);

-- Invoice number generator: INV-2026-0001, per year.
create or replace function public.next_invoice_number()
returns text language plpgsql as $$
declare
  yr int := date_part('year', now());
  n int;
begin
  select coalesce(max(substring(number from '\d+$')::int), 0) + 1
    into n
  from public.invoices
  where number like 'INV-' || yr || '-%';
  return 'INV-' || yr || '-' || lpad(n::text, 4, '0');
end;
$$;

-- Row Level Security: single-user boutique app; anon key acts as the boutique owner.
-- (If the team later adds auth, tighten these policies to authenticated users.)
alter table public.customers enable row level security;
alter table public.measurement_sets enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;

create policy "anon full access customers" on public.customers for all to anon using (true) with check (true);
create policy "anon full access measurement_sets" on public.measurement_sets for all to anon using (true) with check (true);
create policy "anon full access orders" on public.orders for all to anon using (true) with check (true);
create policy "anon full access order_items" on public.order_items for all to anon using (true) with check (true);
create policy "anon full access invoices" on public.invoices for all to anon using (true) with check (true);
create policy "anon full access payments" on public.payments for all to anon using (true) with check (true);

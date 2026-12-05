-- Ukur schema. Runs cleanly on an empty database.
-- Run this ONCE in the Supabase SQL Editor (Dashboard → SQL Editor → New query),
-- then supabase/seed.sql for demo data.
--
-- Every table has owner_id (default auth.uid()) and row-level security:
-- each signed-in user only sees their own rows. Nothing is exposed to anon.

create extension if not exists "pgcrypto";

-- customers: the boutique's regulars. phone is a WhatsApp number.
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  phone text,
  notes text,
  created_at timestamptz not null default now()
);

-- measurement_sets: her 23 measurements in inches (quarters allowed).
-- values: {key: number} keyed by the field names in src/lib/measurements.ts.
create table public.measurement_sets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  values jsonb not null default '{}',
  taken_at date not null default current_date,
  created_at timestamptz not null default now()
);

-- orders: one job through the boutique's stages. One order = one garment;
-- a family set is several orders.
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  order_no text,
  garment_type text not null default 'kurung_moden'
    check (garment_type in ('kurung_moden','kurung_pahang','other')),
  status text not null default 'consult'
    check (status in ('consult','measured','invoiced','deposit_paid','cutting','sewing','fitting','ready','collected')),
  due_date date,
  fitting_date date,
  rush boolean not null default false,
  lining boolean not null default false,
  add_ons jsonb not null default '[]',  -- [{kind, details, price}]
  price numeric(10,2),
  notes text,
  measurement_set_id uuid references public.measurement_sets(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists orders_owner_idx on public.orders(owner_id);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists orders_due_date_idx on public.orders(due_date);

-- invoices: one per order. number format INV-2026-0001, unique per user
-- (numbers count per owner, so two users can both start at INV-2026-0001).
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  order_id uuid not null unique references public.orders(id) on delete cascade,
  number text not null,
  issued_at timestamptz not null default now(),
  total numeric(10,2) not null default 0,
  deposit_due numeric(10,2) not null default 0,
  created_at timestamptz not null default now(),
  unique (owner_id, number)
);

-- payments: deposit (50%) then balance on collection.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  kind text not null check (kind in ('deposit', 'balance')),
  amount numeric(10,2) not null,
  method text not null check (method in ('qr', 'transfer', 'cash')),
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists payments_invoice_idx on public.payments(invoice_id);

-- Invoice number generator: INV-2026-0001, per year, counting only the
-- current user's invoices.
create or replace function public.next_invoice_number()
returns text language plpgsql stable security definer set search_path = public as $$
declare
  yr int := date_part('year', now());
  n int;
begin
  select coalesce(max(substring(number from '\d+$')::int), 0) + 1
    into n
  from public.invoices
  where owner_id = auth.uid()
    and number like 'INV-' || yr || '-%';
  return 'INV-' || yr || '-' || lpad(n::text, 4, '0');
end;
$$;

-- Row Level Security: only authenticated users, and only their own rows.
alter table public.customers enable row level security;
alter table public.measurement_sets enable row level security;
alter table public.orders enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;

create policy "own rows customers" on public.customers
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own rows measurement_sets" on public.measurement_sets
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own rows orders" on public.orders
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own rows invoices" on public.invoices
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "own rows payments" on public.payments
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Grants: authenticated only. Nothing to anon.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.customers, public.measurement_sets, public.orders, public.invoices, public.payments to authenticated;
grant execute on function public.next_invoice_number() to authenticated;

revoke execute on function public.next_invoice_number() from public, anon;

-- Supabase auto-grants new tables to anon; RLS blocks rows but TRUNCATE
-- bypasses RLS, so strip every privilege from anon.
revoke all on public.customers, public.measurement_sets, public.orders, public.invoices, public.payments from anon;

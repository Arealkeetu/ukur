-- Ukur demo data. Made-up people only — no real customers.
-- Run ONCE in the Supabase SQL Editor, AFTER supabase/schema.sql.
--
-- The demo user's UUID: paste it below (Dashboard → Authentication → Users →
-- click the demo user → copy its UID). Without it, nothing is seeded.

do $$
declare
  -- >>> PASTE THE DEMO USER'S UUID HERE (see comment above) <<<
  demo_user uuid := '00000000-0000-0000-0000-000000000000';
begin
  if demo_user = '00000000-0000-0000-0000-000000000000' then
    raise notice 'Demo user UUID not set — nothing seeded.';
    return;
  end if;

  -- 6 made-up customers, Malay names, fake 01x numbers.
  create temp table c6 (name text, phone text, notes text);
  insert into c6 values
    ('Aishah Rahman',      '0123456701', 'Prefers WhatsApp after 8pm'),
    ('Nurul Huda Ismail',  '0123456702', null),
    ('Siti Zahra Abdullah','0123456703', 'Sensitive to tight cuffs'),
    ('Faridah Kamal',      '0123456704', 'Repeat customer'),
    ('Zainab Mohd Yusof',  '0123456705', null),
    ('Khatijah Ali',       '0123456706', 'Sister of Faridah; family set every Raya');

  -- One measurement set per customer, all 23 fields, plausible inches.
  -- taken 20–95 days ago (a few past the 2-month re-measure prompt).
  create temp table m6 (name text, age_days int, vals jsonb);
  insert into m6 values
    ('Aishah Rahman',       90, '{"leher":13.5,"bahu":14.5,"lb_tgn":12,"per_tgn":10,"lengan":22.5,"siku":13.5,"dada":36,"bukaan_depan":26,"bukaan_blkg":24,"pinggang":30,"ping_kain":28,"punggung":40,"bp_dpn":16,"bp_blkg":16,"pi_pu":13,"bahu_mercu":12,"m_m":14,"lb_baju":38,"lb_kain":42,"cawat":13,"peha":24,"kaki":15.5,"perut":31}'),
    ('Nurul Huda Ismail',   40, '{"leher":13,"bahu":14,"lb_tgn":11.5,"per_tgn":9.5,"lengan":22,"siku":13,"dada":34,"bukaan_depan":25,"bukaan_blkg":23,"pinggang":28,"ping_kain":26,"punggung":38,"bp_dpn":15,"bp_blkg":15,"pi_pu":12,"bahu_mercu":11.5,"m_m":13.5,"lb_baju":37,"lb_kain":41,"cawat":12.5,"peha":23,"kaki":15,"perut":29}'),
    ('Siti Zahra Abdullah', 75, '{"leher":14,"bahu":15,"lb_tgn":12.5,"per_tgn":10.5,"lengan":23,"siku":14,"dada":38,"bukaan_depan":27,"bukaan_blkg":25,"pinggang":32,"ping_kain":30,"punggung":42,"bp_dpn":17,"bp_blkg":17,"pi_pu":13.5,"bahu_mercu":12.5,"m_m":15,"lb_baju":39,"lb_kain":43,"cawat":13.5,"peha":25,"kaki":16,"perut":33}'),
    ('Faridah Kamal',       20, '{"leher":13.25,"bahu":14.25,"lb_tgn":12,"per_tgn":10,"lengan":22.25,"siku":13.25,"dada":35,"bukaan_depan":25.5,"bukaan_blkg":23.5,"pinggang":29,"ping_kain":27,"punggung":39,"bp_dpn":15.5,"bp_blkg":15.5,"pi_pu":12.5,"bahu_mercu":11.75,"m_m":14,"lb_baju":38,"lb_kain":42,"cawat":12.75,"peha":23.5,"kaki":15.25,"perut":30}'),
    ('Zainab Mohd Yusof',   95, '{"leher":13.75,"bahu":14.75,"lb_tgn":12.25,"per_tgn":10.25,"lengan":22.75,"siku":13.75,"dada":37,"bukaan_depan":26.5,"bukaan_blkg":24.5,"pinggang":31,"ping_kain":29,"punggung":41,"bp_dpn":16.5,"bp_blkg":16.5,"pi_pu":13.25,"bahu_mercu":12.25,"m_m":14.5,"lb_baju":39.5,"lb_kain":43.5,"cawat":13.25,"peha":24.5,"kaki":15.75,"perut":32}'),
    ('Khatijah Ali',        10, '{"leher":13.5,"bahu":14.5,"lb_tgn":12,"per_tgn":10,"lengan":22.5,"siku":13.5,"dada":36,"bukaan_depan":26,"bukaan_blkg":24,"pinggang":30,"ping_kain":28,"punggung":40,"bp_dpn":16,"bp_blkg":16,"pi_pu":13,"bahu_mercu":12,"m_m":14,"lb_baju":38,"lb_kain":42,"cawat":13,"peha":24,"kaki":15.5,"perut":31}');

  insert into public.customers (owner_id, name, phone, notes)
  select demo_user, name, phone, notes from c6;

  insert into public.measurement_sets (owner_id, customer_id, values, taken_at)
  select demo_user, cust.id, m.vals, current_date - m.age_days
  from m6 m
  join public.customers cust on cust.name = m.name
  where cust.owner_id = demo_user;

  -- 8 orders over the next 14 days, mixed statuses and garments, one rush.
  -- Fitting 2–3 days before due (same day for the rush).
  create temp table o8 (
    cust text, order_no text, garment text, status text,
    due_in int, fitting_in int, rush bool, lining bool,
    add_ons jsonb, price numeric
  );
  insert into o8 values
    ('Aishah Rahman',       'U-1001', 'kurung_moden',  'sewing',       4, 2,    true,  false, '[]', 130.00),
    ('Nurul Huda Ismail',   'U-1002', 'kurung_pahang', 'cutting',      5, 3,    false, false, '[]', 70.00),
    ('Siti Zahra Abdullah', 'U-1003', 'kurung_moden',  'invoiced',     7, 5,    false, true,  '[{"kind":"beadings","details":"Manik labuh lengan","price":30}]', 190.00),
    ('Faridah Kamal',       'U-1004', 'kurung_moden',  'measured',     9, 7,    false, false, '[{"kind":"zip_tgn","price":5}]', 85.00),
    ('Zainab Mohd Yusof',   'U-1005', 'kurung_pahang', 'consult',      12, 10,  false, false, '[]', 70.00),
    ('Khatijah Ali',        'U-1006', 'kurung_moden',  'deposit_paid', 6, 4,    false, false, '[{"kind":"cuff","price":10}]', 90.00),
    ('Aishah Rahman',       'U-1007', 'kurung_moden',  'fitting',      2, 0,    false, true,  '[]', 160.00),
    ('Faridah Kamal',       'U-1008', 'kurung_pahang', 'ready',        1, null, false, false, '[{"kind":"patch_lace","details":"Lace belakang","price":25}]', 95.00);

  insert into public.orders (
    owner_id, customer_id, order_no, garment_type, status,
    due_date, fitting_date, rush, lining, add_ons, price, measurement_set_id
  )
  select
    demo_user,
    cust.id,
    o.order_no,
    o.garment,
    o.status,
    current_date + o.due_in,
    case when o.fitting_in is null then null else current_date + o.fitting_in end,
    o.rush,
    o.lining,
    o.add_ons,
    o.price,
    (select m.id from public.measurement_sets m
      where m.customer_id = cust.id and m.owner_id = demo_user
      order by m.taken_at desc limit 1)
  from o8 o
  join public.customers cust on cust.name = o.cust
  where cust.owner_id = demo_user;

  -- Invoices + 50% deposits on most orders (all but the consult one).
  insert into public.invoices (owner_id, order_id, number, total, deposit_due)
  select
    demo_user,
    ord.id,
    'INV-2026-' || lpad(row_number() over (order by ord.order_no)::text, 4, '0'),
    ord.price,
    round(ord.price / 2, 2)
  from public.orders ord
  where ord.owner_id = demo_user
    and ord.status in ('invoiced', 'deposit_paid', 'cutting', 'sewing', 'fitting', 'ready');

  -- Deposit payments (50%) recorded for the stages past invoiced.
  insert into public.payments (owner_id, invoice_id, kind, amount, method, paid_at)
  select
    demo_user,
    inv.id,
    'deposit',
    inv.deposit_due,
    (array['qr','transfer','cash'])[1 + abs(hashtext(inv.number)) % 3],
    inv.issued_at
  from public.invoices inv
  where inv.owner_id = demo_user
    and inv.order_id in (select id from public.orders where owner_id = demo_user and status <> 'invoiced');

  raise notice 'Seeded demo data for user %.', demo_user;
end $$;

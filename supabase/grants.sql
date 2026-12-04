-- Fix grants: the API roles need explicit privileges on all Ukur tables.
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;
grant all on all sequences in schema public to anon, authenticated;
grant execute on function public.next_invoice_number() to anon, authenticated;

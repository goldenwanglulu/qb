-- Provision independently of the existing survey_responses table.
-- Run through the owner's authorized Supabase SQL editor after a backup.
begin;
create table if not exists public.qb_private_records (
  owner_id uuid not null references auth.users(id) on delete cascade,
  record_id text not null check (char_length(record_id) between 1 and 100),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  primary key(owner_id, record_id)
);
alter table public.qb_private_records enable row level security;
revoke all on public.qb_private_records from public, anon, authenticated;
grant select, insert, update, delete on public.qb_private_records to authenticated;
create policy "QB owners read" on public.qb_private_records for select to authenticated using ((select auth.uid()) = owner_id);
create policy "QB owners insert" on public.qb_private_records for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy "QB owners update" on public.qb_private_records for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create policy "QB owners delete" on public.qb_private_records for delete to authenticated using ((select auth.uid()) = owner_id);
commit;

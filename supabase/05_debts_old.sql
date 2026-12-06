-- Barakat: mark debts that existed before you started using Barakat.
-- Such "old" debts don't change your balance when added (only when they are repaid).
-- Run once in Supabase → SQL Editor → Run.
alter table public.debts add column if not exists old boolean not null default false;

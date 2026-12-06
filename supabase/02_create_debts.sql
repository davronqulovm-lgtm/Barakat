-- Barakat: Qarzlar (debts) table.
-- Run once in Supabase → SQL Editor → Run.
--   dir = 'lent'     → I gave money, they owe me   (Qarz berdim)
--   dir = 'borrowed' → I took money, I owe them    (Qarz oldim)
create table if not exists public.debts (
  id uuid primary key default gen_random_uuid(),
  tg_user_id bigint not null,
  dir text not null check (dir in ('lent', 'borrowed')),
  person text not null check (char_length(person) between 1 and 40),
  amt bigint not null check (amt > 0 and amt < 1000000000000),
  note text not null default '' check (char_length(note) <= 60),
  due date,
  paid boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists debts_user on public.debts (tg_user_id, paid, created_at desc);

-- Same lock as entries: nobody gets in except our guard function.
alter table public.debts enable row level security;
revoke all on public.debts from anon, authenticated;

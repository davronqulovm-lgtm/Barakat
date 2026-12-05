-- Barakat: the entries table.
-- Run this once in Supabase → SQL Editor.

create table if not exists public.entries (
  id          uuid primary key default gen_random_uuid(),
  tg_user_id  bigint      not null,                       -- whose entry (Telegram user id)
  kind        text        not null check (kind in ('income', 'expense', 'savings')),
  cat         text        not null check (char_length(cat) between 1 and 60),
  amt         bigint      not null check (amt > 0 and amt < 1000000000000),  -- so'm
  note        text        not null default '' check (char_length(note) <= 60),
  date        date        not null default current_date,
  created_at  timestamptz not null default now()
);

create index if not exists entries_user_date on public.entries (tg_user_id, date desc);

-- LOCK the table: Row Level Security on, and NO policies.
-- Nobody can read or write it from the outside.
-- Only our "api" function (the guard) can, after it checks Telegram.
alter table public.entries enable row level security;
revoke all on public.entries from anon, authenticated;

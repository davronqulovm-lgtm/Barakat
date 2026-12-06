-- Barakat: Eslatma (reminders) table.
-- Run once in Supabase → SQL Editor → Run.
--   repeat = 'once'    → one time (done after you mark it)
--   repeat = 'monthly' → every month (marking it moves it to next month)
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  tg_user_id bigint not null,
  title text not null check (char_length(title) between 1 and 60),
  amt bigint check (amt is null or (amt > 0 and amt < 1000000000000)),
  due date not null,
  repeat text not null default 'once' check (repeat in ('once', 'monthly')),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists reminders_user on public.reminders (tg_user_id, done, due);
create index if not exists reminders_due on public.reminders (done, due);

-- Same lock as the other tables: only our guard function gets in.
alter table public.reminders enable row level security;
revoke all on public.reminders from anon, authenticated;

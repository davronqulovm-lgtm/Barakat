-- Barakat: remember each person's language, so the bot writes to them in it.
-- Run once in Supabase → SQL Editor → Run.
create table if not exists public.user_settings (
  tg_user_id bigint primary key,
  lang text not null default 'uz' check (lang in ('uz', 'cyr', 'ru', 'en')),
  updated_at timestamptz not null default now()
);

-- Same lock as the other tables: only our guard function gets in.
alter table public.user_settings enable row level security;
revoke all on public.user_settings from anon, authenticated;

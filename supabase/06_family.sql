-- Barakat: Oila (family budget).
-- The family head creates a family and gets an invite code.
-- Members join with the code; the head can see members' income and spending.
-- Run once in Supabase → SQL Editor → Run.
create table if not exists public.families (
  id uuid primary key default gen_random_uuid(),
  head_id bigint not null unique,
  name text not null check (char_length(name) between 1 and 60),
  code text not null unique check (char_length(code) between 6 and 12),
  created_at timestamptz not null default now()
);

create table if not exists public.family_members (
  tg_user_id bigint primary key,              -- one family per person
  family_id uuid not null references public.families (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  joined_at timestamptz not null default now()
);
create index if not exists family_members_family on public.family_members (family_id);

-- Same lock as the other tables: only our guard function gets in.
alter table public.families enable row level security;
alter table public.family_members enable row level security;
revoke all on public.families from anon, authenticated;
revoke all on public.family_members from anon, authenticated;

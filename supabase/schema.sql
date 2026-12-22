-- Forma: private HTML micro-tools vault
-- Run this whole file in the Supabase SQL Editor (safe to re-run).

create table if not exists public.tools (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title            text not null,
  description      text default '',
  category         text not null default 'General',
  tags             text[] not null default '{}',
  icon             text not null default 'sparkles',
  accent           text not null default 'indigo',
  html_content     text not null,
  file_size_bytes  integer not null default 0,
  is_pinned        boolean not null default false,
  open_count       integer not null default 0,
  last_opened_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists tools_user_pinned_updated_idx
  on public.tools (user_id, is_pinned desc, updated_at desc);

-- Automatic updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tools_set_updated_at on public.tools;
create trigger tools_set_updated_at
  before update on public.tools
  for each row execute function public.set_updated_at();

-- Strict owner-only Row Level Security
alter table public.tools enable row level security;
alter table public.tools force row level security;

drop policy if exists "tools_select_own" on public.tools;
drop policy if exists "tools_insert_own" on public.tools;
drop policy if exists "tools_update_own" on public.tools;
drop policy if exists "tools_delete_own" on public.tools;

create policy "tools_select_own" on public.tools
  for select to authenticated using (auth.uid() = user_id);

create policy "tools_insert_own" on public.tools
  for insert to authenticated with check (auth.uid() = user_id);

create policy "tools_update_own" on public.tools
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "tools_delete_own" on public.tools
  for delete to authenticated using (auth.uid() = user_id);

-- Anonymous visitors get nothing.
revoke all on public.tools from anon;

-- Forma: private HTML micro-tools vault  (v2: roles, locked tools, shared vault)
-- Run this whole file in the Supabase SQL Editor. Safe to re-run; also upgrades a v1 database.

/* ------------------------------------------------------------------ *
 * profiles: one row per auth user, holds the role ('admin' | 'user')
 * ------------------------------------------------------------------ */
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null default '',
  role        text not null default 'user' check (role in ('admin', 'user')),
  created_at  timestamptz not null default now()
);

-- New auth users get a profile automatically. The very first user becomes admin.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (
    new.id,
    coalesce(new.email, ''),
    case when exists (select 1 from public.profiles where role = 'admin') then 'user' else 'admin' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill users that existed before this migration; earliest user becomes admin if none exists.
insert into public.profiles (id, email, role)
select id, coalesce(email, ''), 'user' from auth.users
on conflict (id) do nothing;

update public.profiles
set role = 'admin'
where id = (select id from auth.users order by created_at asc limit 1)
  and not exists (select 1 from public.profiles where role = 'admin');

-- Role check used by RLS (security definer avoids recursive policies on profiles).
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());
-- No insert/update/delete policies: roles are only changed by the server (service role).
revoke all on public.profiles from anon;

/* ------------------------------------------------------------------ *
 * tools
 * ------------------------------------------------------------------ */
create table if not exists public.tools (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid references auth.users(id) on delete set null default auth.uid(),
  title            text not null,
  description      text default '',
  category         text not null default 'General',
  tags             text[] not null default '{}',
  icon             text not null default 'sparkles',
  accent           text not null default 'indigo',
  html_content     text not null,
  file_size_bytes  integer not null default 0,
  is_pinned        boolean not null default false,
  is_locked        boolean not null default false,
  open_count       integer not null default 0,
  last_opened_at   timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Upgrade path from v1 (owner-only, cascade delete) to v2 (shared vault, lockable tools).
alter table public.tools add column if not exists is_locked boolean not null default false;
alter table public.tools alter column user_id drop not null;
alter table public.tools drop constraint if exists tools_user_id_fkey;
alter table public.tools
  add constraint tools_user_id_fkey foreign key (user_id) references auth.users(id) on delete set null;

create index if not exists tools_user_pinned_updated_idx
  on public.tools (user_id, is_pinned desc, updated_at desc);
create index if not exists tools_pinned_updated_idx
  on public.tools (is_pinned desc, updated_at desc);

-- updated_at only moves when the tool itself changes (not on open-count bumps).
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'open_count' - 'last_opened_at' - 'updated_at')
     is distinct from (to_jsonb(old) - 'open_count' - 'last_opened_at' - 'updated_at') then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;

drop trigger if exists tools_set_updated_at on public.tools;
create trigger tools_set_updated_at
  before update on public.tools
  for each row execute function public.set_updated_at();

-- RLS: admins see/manage everything; regular users only see UNLOCKED tools, read-only.
alter table public.tools enable row level security;
alter table public.tools no force row level security;

drop policy if exists "tools_select_own" on public.tools;
drop policy if exists "tools_insert_own" on public.tools;
drop policy if exists "tools_update_own" on public.tools;
drop policy if exists "tools_delete_own" on public.tools;
drop policy if exists "tools_select_visible" on public.tools;
drop policy if exists "tools_insert_admin" on public.tools;
drop policy if exists "tools_update_admin" on public.tools;
drop policy if exists "tools_delete_admin" on public.tools;

create policy "tools_select_visible" on public.tools
  for select to authenticated using (public.is_admin() or not is_locked);

create policy "tools_insert_admin" on public.tools
  for insert to authenticated with check (public.is_admin());

create policy "tools_update_admin" on public.tools
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "tools_delete_admin" on public.tools
  for delete to authenticated using (public.is_admin());

revoke all on public.tools from anon;

-- Anyone who can see a tool may record that they opened it (users can't update rows directly).
create or replace function public.record_tool_open(p_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.tools
  set open_count = open_count + 1, last_opened_at = now()
  where id = p_id and (not is_locked or public.is_admin());
$$;

revoke all on function public.record_tool_open(uuid) from public, anon;
grant execute on function public.record_tool_open(uuid) to authenticated;

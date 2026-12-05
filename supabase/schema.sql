-- NodeVerse (formerly Nexus Mind) — Supabase PostgreSQL + Realtime + Hardened RLS Schema
-- Chạy script này trong Supabase SQL Editor để bật đồng bộ đa thiết bị (Windows, Web & Android)

create table if not exists public.nexus_boards (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text default '',
  color text not null default '#38BDF8',
  icon text default '🧠',
  created_at bigint not null,
  deleted boolean not null default false,
  updated_at bigint not null,
  primary key (user_id, id)
);

create table if not exists public.nexus_groups (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null default 'board-default',
  name text not null,
  color text not null,
  collapsed boolean not null default false,
  position_2d jsonb,
  dimensions_2d jsonb,
  deleted boolean not null default false,
  updated_at bigint not null,
  primary key (user_id, id)
);

create table if not exists public.nexus_nodes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null default 'board-default',
  title text not null,
  description text,
  color text not null,
  tags jsonb not null default '[]'::jsonb,
  group_id text,
  icon text,
  status text,
  url text,
  collapsed boolean not null default false,
  position_2d jsonb not null,
  created_at bigint not null,
  deleted boolean not null default false,
  updated_at bigint not null,
  primary key (user_id, id)
);

create table if not exists public.nexus_edges (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  board_id text not null default 'board-default',
  source_id text not null,
  target_id text not null,
  label text,
  type text not null,
  direction text not null,
  color text,
  deleted boolean not null default false,
  updated_at bigint not null,
  primary key (user_id, id)
);

-- Idempotent column upgrades for existing deployments
alter table public.nexus_groups add column if not exists board_id text not null default 'board-default';
alter table public.nexus_nodes add column if not exists board_id text not null default 'board-default';
alter table public.nexus_nodes add column if not exists icon text;
alter table public.nexus_nodes add column if not exists status text;
alter table public.nexus_nodes add column if not exists url text;
alter table public.nexus_nodes add column if not exists collapsed boolean not null default false;
alter table public.nexus_edges add column if not exists board_id text not null default 'board-default';

alter table public.nexus_boards enable row level security;
alter table public.nexus_groups enable row level security;
alter table public.nexus_nodes enable row level security;
alter table public.nexus_edges enable row level security;

drop policy if exists "Users manage own boards" on public.nexus_boards;
create policy "Users manage own boards" on public.nexus_boards
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own groups" on public.nexus_groups;
create policy "Users manage own groups" on public.nexus_groups
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own nodes" on public.nexus_nodes;
create policy "Users manage own nodes" on public.nexus_nodes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own edges" on public.nexus_edges;
create policy "Users manage own edges" on public.nexus_edges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Bật Supabase Realtime cho 4 bảng (bỏ qua nếu đã thêm trước đó)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nexus_boards'
  ) then
    alter publication supabase_realtime add table public.nexus_boards;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nexus_groups'
  ) then
    alter publication supabase_realtime add table public.nexus_groups;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nexus_nodes'
  ) then
    alter publication supabase_realtime add table public.nexus_nodes;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'nexus_edges'
  ) then
    alter publication supabase_realtime add table public.nexus_edges;
  end if;
end $$;

-- =============================================================================
-- NodeVerse Community & Sharing Schema (Hardened RLS + RPCs)
-- =============================================================================

create table if not exists public.nv_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  handle text not null unique,
  avatar_color text not null default '#38BDF8',
  bio text default '',
  created_at bigint not null,
  updated_at bigint not null
);

create table if not exists public.nv_forum_posts (
  id text primary key,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_handle text not null,
  author_avatar_color text not null default '#38BDF8',
  title text not null,
  summary text not null default '',
  category text not null default 'tech',
  tags jsonb not null default '[]'::jsonb,
  snapshot jsonb not null,
  node_count integer not null default 0,
  edge_count integer not null default 0,
  group_count integer not null default 0,
  likes jsonb not null default '[]'::jsonb,
  clone_count integer not null default 0,
  comment_count integer not null default 0,
  created_at bigint not null,
  updated_at bigint not null
);

create table if not exists public.nv_forum_comments (
  id text primary key,
  post_id text not null references public.nv_forum_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  author_handle text not null,
  author_avatar_color text not null default '#38BDF8',
  content text not null,
  created_at bigint not null
);

create table if not exists public.nv_shared_mindmaps (
  id text primary key,
  share_code text not null unique,
  owner_id uuid not null references auth.users(id) on delete cascade,
  owner_name text not null,
  owner_handle text not null,
  owner_avatar_color text not null default '#38BDF8',
  recipient_email text,
  recipient_handle text,
  permission text not null default 'view',
  title text not null,
  message text,
  snapshot jsonb not null,
  created_at bigint not null,
  expires_at bigint
);

alter table public.nv_profiles enable row level security;
alter table public.nv_forum_posts enable row level security;
alter table public.nv_forum_comments enable row level security;
alter table public.nv_shared_mindmaps enable row level security;

-- Privacy-safe profiles: only owner reads full row (with email); public reads nv_public_profiles view
drop policy if exists "Public read profiles" on public.nv_profiles;
drop policy if exists "Owners read own profile" on public.nv_profiles;
create policy "Owners read own profile" on public.nv_profiles
  for select using (auth.uid() = id);

drop policy if exists "Users upsert own profile" on public.nv_profiles;
create policy "Users upsert own profile" on public.nv_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create or replace view public.nv_public_profiles as
  select id, display_name, handle, avatar_color, bio, created_at, updated_at
  from public.nv_profiles;

grant select on public.nv_public_profiles to anon, authenticated;

-- Forum posts: only authors can edit/delete their own post contents
drop policy if exists "Public read forum posts" on public.nv_forum_posts;
create policy "Public read forum posts" on public.nv_forum_posts
  for select using (true);

drop policy if exists "Authenticated create forum posts" on public.nv_forum_posts;
create policy "Authenticated create forum posts" on public.nv_forum_posts
  for insert with check (auth.uid() = author_id);

drop policy if exists "Authenticated update forum reactions/posts" on public.nv_forum_posts;
drop policy if exists "Authors update own forum posts" on public.nv_forum_posts;
create policy "Authors update own forum posts" on public.nv_forum_posts
  for update using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "Authors delete own forum posts" on public.nv_forum_posts;
create policy "Authors delete own forum posts" on public.nv_forum_posts
  for delete using (auth.uid() = author_id);

-- Atomic RPCs for likes & clone count without exposing post editing to third parties
create or replace function public.nv_toggle_post_like(p_post_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid text := coalesce(auth.uid()::text, '');
  v_likes jsonb;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if v_uid = '' then
    raise exception 'Authentication required';
  end if;

  select likes into v_likes from public.nv_forum_posts where id = p_post_id for update;
  if not found then
    return null;
  end if;

  if v_likes ? v_uid then
    v_likes := coalesce(
      (select jsonb_agg(elem) from jsonb_array_elements_text(v_likes) elem where elem <> v_uid),
      '[]'::jsonb
    );
  else
    v_likes := v_likes || to_jsonb(v_uid);
  end if;

  update public.nv_forum_posts
  set likes = v_likes, updated_at = v_now
  where id = p_post_id;

  return jsonb_build_object('likes', v_likes, 'updated_at', v_now);
end;
$$;

grant execute on function public.nv_toggle_post_like(text) to authenticated;

create or replace function public.nv_increment_post_clone(p_post_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
  v_now bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  update public.nv_forum_posts
  set clone_count = clone_count + 1, updated_at = v_now
  where id = p_post_id
  returning clone_count into v_count;

  if not found then
    return null;
  end if;
  return jsonb_build_object('clone_count', v_count, 'updated_at', v_now);
end;
$$;

grant execute on function public.nv_increment_post_clone(text) to anon, authenticated;

-- Forum comments
drop policy if exists "Public read forum comments" on public.nv_forum_comments;
create policy "Public read forum comments" on public.nv_forum_comments
  for select using (true);

drop policy if exists "Authenticated create forum comments" on public.nv_forum_comments;
create policy "Authenticated create forum comments" on public.nv_forum_comments
  for insert with check (auth.uid() = author_id);

drop policy if exists "Authors delete own comments" on public.nv_forum_comments;
create policy "Authors delete own comments" on public.nv_forum_comments
  for delete using (auth.uid() = author_id);

-- Shared mindmaps: restrict table listing to owner or targeted recipient; lookup by exact share code via RPC
drop policy if exists "Read shares by code or owner or recipient" on public.nv_shared_mindmaps;
create policy "Read shares by owner or recipient" on public.nv_shared_mindmaps
  for select using (
    auth.uid() = owner_id
    or (
      recipient_email is not null
      and lower(recipient_email) = lower(coalesce(auth.jwt()->>'email', ''))
    )
  );

drop policy if exists "Owners manage own shares" on public.nv_shared_mindmaps;
create policy "Owners manage own shares" on public.nv_shared_mindmaps
  for insert with check (auth.uid() = owner_id);

drop policy if exists "Owners delete own shares" on public.nv_shared_mindmaps;
create policy "Owners delete own shares" on public.nv_shared_mindmaps
  for delete using (auth.uid() = owner_id);

create or replace function public.nv_lookup_share_by_code(p_code text)
returns setof public.nv_shared_mindmaps
language sql
security definer
set search_path = public
as $$
  select *
  from public.nv_shared_mindmaps
  where share_code = upper(trim(p_code))
    and (expires_at is null or expires_at > (extract(epoch from now()) * 1000)::bigint)
  limit 1;
$$;

grant execute on function public.nv_lookup_share_by_code(text) to anon, authenticated;

-- Nexus Mind — Supabase PostgreSQL + Realtime + RLS Schema
-- Chạy script này trong Supabase SQL Editor để bật đồng bộ đa thiết bị (Windows & Android)

create table if not exists public.nexus_groups (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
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
  title text not null,
  description text,
  color text not null,
  tags jsonb not null default '[]'::jsonb,
  group_id text,
  position_2d jsonb not null,
  created_at bigint not null,
  deleted boolean not null default false,
  updated_at bigint not null,
  primary key (user_id, id)
);

create table if not exists public.nexus_edges (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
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

alter table public.nexus_groups enable row level security;
alter table public.nexus_nodes enable row level security;
alter table public.nexus_edges enable row level security;

drop policy if exists "Users manage own groups" on public.nexus_groups;
create policy "Users manage own groups" on public.nexus_groups
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own nodes" on public.nexus_nodes;
create policy "Users manage own nodes" on public.nexus_nodes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Users manage own edges" on public.nexus_edges;
create policy "Users manage own edges" on public.nexus_edges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Bật Supabase Realtime cho 3 bảng
alter publication supabase_realtime add table public.nexus_groups;
alter publication supabase_realtime add table public.nexus_nodes;
alter publication supabase_realtime add table public.nexus_edges;

-- =============================================================================
-- NodeVerse Community & Sharing Schema (Profiles, Forum, Direct/Code Sharing)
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

drop policy if exists "Public read profiles" on public.nv_profiles;
create policy "Public read profiles" on public.nv_profiles
  for select using (true);

drop policy if exists "Users upsert own profile" on public.nv_profiles;
create policy "Users upsert own profile" on public.nv_profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Public read forum posts" on public.nv_forum_posts;
create policy "Public read forum posts" on public.nv_forum_posts
  for select using (true);

drop policy if exists "Authenticated create forum posts" on public.nv_forum_posts;
create policy "Authenticated create forum posts" on public.nv_forum_posts
  for insert with check (auth.uid() = author_id);

drop policy if exists "Authenticated update forum reactions/posts" on public.nv_forum_posts;
create policy "Authenticated update forum reactions/posts" on public.nv_forum_posts
  for update using (auth.uid() is not null);

drop policy if exists "Authors delete own forum posts" on public.nv_forum_posts;
create policy "Authors delete own forum posts" on public.nv_forum_posts
  for delete using (auth.uid() = author_id);

drop policy if exists "Public read forum comments" on public.nv_forum_comments;
create policy "Public read forum comments" on public.nv_forum_comments
  for select using (true);

drop policy if exists "Authenticated create forum comments" on public.nv_forum_comments;
create policy "Authenticated create forum comments" on public.nv_forum_comments
  for insert with check (auth.uid() = author_id);

drop policy if exists "Authors delete own comments" on public.nv_forum_comments;
create policy "Authors delete own comments" on public.nv_forum_comments
  for delete using (auth.uid() = author_id);

drop policy if exists "Read shares by code or owner or recipient" on public.nv_shared_mindmaps;
create policy "Read shares by code or owner or recipient" on public.nv_shared_mindmaps
  for select using (true);

drop policy if exists "Owners manage own shares" on public.nv_shared_mindmaps;
create policy "Owners manage own shares" on public.nv_shared_mindmaps
  for insert with check (auth.uid() = owner_id);

drop policy if exists "Owners delete own shares" on public.nv_shared_mindmaps;
create policy "Owners delete own shares" on public.nv_shared_mindmaps
  for delete using (auth.uid() = owner_id);

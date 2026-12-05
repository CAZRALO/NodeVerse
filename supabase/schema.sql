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

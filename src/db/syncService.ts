import { createClient, type RealtimeChannel, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  loadAllLocalRecords,
  upsertEdgesLocal,
  upsertGroupsLocal,
  upsertNodesLocal,
} from './localDb';
import type { EdgeData, GroupData, NodeData, SupabaseConfig } from '../types/graph';

const CONFIG_STORAGE_KEY = 'nexus_mind_supabase_config';

export function getSavedSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: parsed.url || envUrl,
        anonKey: parsed.anonKey || envKey,
      };
    }
  } catch {
    // ignore invalid localStorage entry
  }

  return { url: envUrl, anonKey: envKey };
}

export function saveSupabaseConfig(cfg: SupabaseConfig): void {
  localStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({ url: cfg.url.trim(), anonKey: cfg.anonKey.trim() }),
  );
  resetSupabaseClient();
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = '';

export function resetSupabaseClient(): void {
  cachedClient = null;
  cachedSignature = '';
}

export function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey) return null;
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (!cachedClient || cachedSignature !== sig) {
    cachedClient = createClient(cfg.url, cfg.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
    cachedSignature = sig;
  }
  return cachedClient;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

interface RemoteNodeRow {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  color: string;
  tags: string[] | null;
  group_id: string | null;
  position_2d: { x: number; y: number };
  created_at: number;
  deleted: boolean;
  updated_at: number;
}

interface RemoteEdgeRow {
  id: string;
  user_id: string;
  source_id: string;
  target_id: string;
  label: string | null;
  type: 'hierarchy' | 'relation';
  direction: 'none' | 'forward' | 'both';
  color: string | null;
  deleted: boolean;
  updated_at: number;
}

interface RemoteGroupRow {
  id: string;
  user_id: string;
  name: string;
  color: string;
  collapsed: boolean;
  position_2d: { x: number; y: number } | null;
  dimensions_2d: { width: number; height: number } | null;
  deleted: boolean;
  updated_at: number;
}

function toNodeData(row: RemoteNodeRow): NodeData {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? '',
    color: row.color,
    tags: Array.isArray(row.tags) ? row.tags : [],
    groupId: row.group_id ?? null,
    position2D: row.position_2d ?? { x: 100, y: 100 },
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

function toEdgeData(row: RemoteEdgeRow): EdgeData {
  return {
    id: row.id,
    sourceId: row.source_id,
    targetId: row.target_id,
    label: row.label ?? '',
    type: row.type === 'hierarchy' ? 'hierarchy' : 'relation',
    direction: row.direction ?? 'forward',
    color: row.color ?? undefined,
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

function toGroupData(row: RemoteGroupRow): GroupData {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    collapsed: Boolean(row.collapsed),
    position2D: row.position_2d ?? undefined,
    dimensions2D: row.dimensions_2d ?? undefined,
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

export async function performTwoWaySync(): Promise<{
  pushed: number;
  pulled: number;
  merged: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] };
}> {
  const client = getSupabaseClient();
  if (!client) throw new Error('Chưa cấu hình Supabase URL & Anon Key.');
  const { data: authData, error: authErr } = await client.auth.getUser();
  if (authErr || !authData.user) {
    throw new Error('Vui lòng đăng nhập để đồng bộ Cloud.');
  }

  const userId = authData.user.id;
  const local = await loadAllLocalRecords();

  const dirtyGroups = local.groups.filter((g) => g.syncStatus !== 'synced');
  const dirtyNodes = local.nodes.filter((n) => n.syncStatus !== 'synced');
  const dirtyEdges = local.edges.filter((e) => e.syncStatus !== 'synced');

  if (dirtyGroups.length > 0) {
    const { error } = await client.from('nexus_groups').upsert(
      dirtyGroups.map((g) => ({
        id: g.id,
        user_id: userId,
        name: g.name,
        color: g.color,
        collapsed: g.collapsed,
        position_2d: g.position2D ?? null,
        dimensions_2d: g.dimensions2D ?? null,
        deleted: g.syncStatus === 'deleted',
        updated_at: g.updatedAt,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }

  if (dirtyNodes.length > 0) {
    const { error } = await client.from('nexus_nodes').upsert(
      dirtyNodes.map((n) => ({
        id: n.id,
        user_id: userId,
        title: n.title,
        description: n.description ?? null,
        color: n.color,
        tags: n.tags,
        group_id: n.groupId ?? null,
        position_2d: n.position2D,
        created_at: n.createdAt,
        deleted: n.syncStatus === 'deleted',
        updated_at: n.updatedAt,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }

  if (dirtyEdges.length > 0) {
    const { error } = await client.from('nexus_edges').upsert(
      dirtyEdges.map((e) => ({
        id: e.id,
        user_id: userId,
        source_id: e.sourceId,
        target_id: e.targetId,
        label: e.label ?? null,
        type: e.type,
        direction: e.direction,
        color: e.color ?? null,
        deleted: e.syncStatus === 'deleted',
        updated_at: e.updatedAt,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }

  // Pull remote state and resolve with Last-Write-Wins (updatedAt)
  const [resGroups, resNodes, resEdges] = await Promise.all([
    client.from('nexus_groups').select('*').eq('user_id', userId),
    client.from('nexus_nodes').select('*').eq('user_id', userId),
    client.from('nexus_edges').select('*').eq('user_id', userId),
  ]);

  if (resGroups.error) throw resGroups.error;
  if (resNodes.error) throw resNodes.error;
  if (resEdges.error) throw resEdges.error;

  const mergeLWW = <T extends { id: string; updatedAt: number; syncStatus?: 'synced' | 'dirty' | 'deleted' }>(
    localArr: T[],
    remoteArr: T[],
  ): { winners: T[]; pulledCount: number } => {
    const map = new Map<string, T>();
    for (const item of localArr) {
      map.set(item.id, item.syncStatus === 'dirty' ? { ...item, syncStatus: 'synced' } : item);
    }
    let pulledCount = 0;
    for (const r of remoteArr) {
      const existing = map.get(r.id);
      if (!existing || r.updatedAt > existing.updatedAt) {
        map.set(r.id, r);
        pulledCount += 1;
      }
    }
    return { winners: Array.from(map.values()), pulledCount };
  };

  const remoteGroups = ((resGroups.data ?? []) as RemoteGroupRow[]).map(toGroupData);
  const remoteNodes = ((resNodes.data ?? []) as RemoteNodeRow[]).map(toNodeData);
  const remoteEdges = ((resEdges.data ?? []) as RemoteEdgeRow[]).map(toEdgeData);

  const mergedGroups = mergeLWW(local.groups, remoteGroups);
  const mergedNodes = mergeLWW(local.nodes, remoteNodes);
  const mergedEdges = mergeLWW(local.edges, remoteEdges);

  await Promise.all([
    upsertGroupsLocal(mergedGroups.winners),
    upsertNodesLocal(mergedNodes.winners),
    upsertEdgesLocal(mergedEdges.winners),
  ]);

  return {
    pushed: dirtyGroups.length + dirtyNodes.length + dirtyEdges.length,
    pulled: mergedGroups.pulledCount + mergedNodes.pulledCount + mergedEdges.pulledCount,
    merged: {
      groups: mergedGroups.winners,
      nodes: mergedNodes.winners,
      edges: mergedEdges.winners,
    },
  };
}

export function subscribeRealtimeChanges(
  userId: string,
  onRemoteUpdate: () => void,
): (() => void) | null {
  const client = getSupabaseClient();
  if (!client) return null;

  const channel: RealtimeChannel = client
    .channel(`nexus-sync-${userId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nexus_nodes', filter: `user_id=eq.${userId}` },
      onRemoteUpdate,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nexus_edges', filter: `user_id=eq.${userId}` },
      onRemoteUpdate,
    )
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'nexus_groups', filter: `user_id=eq.${userId}` },
      onRemoteUpdate,
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}

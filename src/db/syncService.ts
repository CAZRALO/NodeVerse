import { createClient, type RealtimeChannel, type SupabaseClient, type User } from '@supabase/supabase-js';
import { getTranslations } from '../i18n/translations';
import { useSettingsStore } from '../store/useSettingsStore';
import {
  DEFAULT_BOARD_ID,
  type BoardData,
  type EdgeData,
  type GroupData,
  type NodeData,
  type NodeStatus,
  type SupabaseConfig,
} from '../types/graph';
import { isValidSupabaseUrl, sanitizeCoordinate, sanitizeHexColor } from '../utils/validation';
import {
  deleteBoardsLocal,
  deleteEdgesLocal,
  deleteGroupsLocal,
  deleteNodesLocal,
  loadAllLocalRecords,
  upsertBoardsLocal,
  upsertEdgesLocal,
  upsertGroupsLocal,
  upsertNodesLocal,
} from './localDb';

const CONFIG_STORAGE_KEY = 'nexus_mind_supabase_config';
const SYNC_CURSOR_PREFIX = 'nodeverse_sync_cursor_';

export function getSavedSupabaseConfig(): SupabaseConfig {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? '';
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ?? '';

  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
      return {
        url: typeof parsed.url === 'string' && parsed.url ? parsed.url : envUrl,
        anonKey: typeof parsed.anonKey === 'string' && parsed.anonKey ? parsed.anonKey : envKey,
      };
    }
  } catch {
    // ignore invalid localStorage entry
  }

  return { url: envUrl, anonKey: envKey };
}

export function saveSupabaseConfig(cfg: SupabaseConfig): void {
  const trimmedUrl = cfg.url.trim();
  const trimmedKey = cfg.anonKey.trim();

  if (trimmedUrl && !isValidSupabaseUrl(trimmedUrl)) {
    throw new Error('Supabase URL phải dùng HTTPS (hoặc http://localhost khi phát triển).');
  }

  localStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({ url: trimmedUrl, anonKey: trimmedKey }),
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
  if (!cfg.url || !cfg.anonKey || !isValidSupabaseUrl(cfg.url)) return null;
  const sig = `${cfg.url}::${cfg.anonKey}`;
  if (!cachedClient || cachedSignature !== sig) {
    try {
      cachedClient = createClient(cfg.url, cfg.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
        },
      });
      cachedSignature = sig;
    } catch {
      return null;
    }
  }
  return cachedClient;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data, error } = await client.auth.getUser();
    if (error) return null;
    return data.user ?? null;
  } catch {
    return null;
  }
}

interface RemoteBoardRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string;
  icon: string | null;
  created_at: number;
  deleted: boolean;
  updated_at: number;
}

interface RemoteNodeRow {
  id: string;
  user_id: string;
  board_id?: string | null;
  title: string;
  description: string | null;
  color: string;
  tags: string[] | null;
  group_id: string | null;
  icon?: string | null;
  status?: NodeStatus | null;
  url?: string | null;
  linked_board_id?: string | null;
  collapsed?: boolean | null;
  position_2d: { x: number; y: number };
  created_at: number;
  deleted: boolean;
  updated_at: number;
}

interface RemoteEdgeRow {
  id: string;
  user_id: string;
  board_id?: string | null;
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
  board_id?: string | null;
  name: string;
  color: string;
  collapsed: boolean;
  position_2d: { x: number; y: number } | null;
  dimensions_2d: { width: number; height: number } | null;
  deleted: boolean;
  updated_at: number;
}

function toBoardData(row: RemoteBoardRow): BoardData {
  return {
    id: row.id,
    name: row.name || 'Workspace',
    description: row.description ?? '',
    color: sanitizeHexColor(row.color, '#38BDF8'),
    icon: row.icon ?? undefined,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

function toNodeData(row: RemoteNodeRow): NodeData {
  return {
    id: row.id,
    boardId: row.board_id || DEFAULT_BOARD_ID,
    title: row.title || 'Không tiêu đề',
    description: row.description ?? '',
    color: sanitizeHexColor(row.color, '#38BDF8'),
    tags: Array.isArray(row.tags) ? row.tags.filter((t) => typeof t === 'string') : [],
    groupId: row.group_id ?? null,
    icon: row.icon ?? undefined,
    status: row.status ?? undefined,
    url: row.url ?? undefined,
    linkedBoardId: row.linked_board_id ?? undefined,
    collapsed: Boolean(row.collapsed),
    position2D: {
      x: sanitizeCoordinate(row.position_2d?.x, 100),
      y: sanitizeCoordinate(row.position_2d?.y, 100),
    },
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

function toEdgeData(row: RemoteEdgeRow): EdgeData {
  return {
    id: row.id,
    boardId: row.board_id || DEFAULT_BOARD_ID,
    sourceId: row.source_id,
    targetId: row.target_id,
    label: row.label ?? '',
    type: row.type === 'hierarchy' ? 'hierarchy' : 'relation',
    direction: row.direction ?? 'forward',
    color: row.color ? sanitizeHexColor(row.color, '#38BDF8') : undefined,
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

function toGroupData(row: RemoteGroupRow): GroupData {
  return {
    id: row.id,
    boardId: row.board_id || DEFAULT_BOARD_ID,
    name: row.name || 'Nhóm',
    color: sanitizeHexColor(row.color, '#38BDF8'),
    collapsed: Boolean(row.collapsed),
    position2D: row.position_2d
      ? {
          x: sanitizeCoordinate(row.position_2d.x, 100),
          y: sanitizeCoordinate(row.position_2d.y, 100),
        }
      : undefined,
    dimensions2D: row.dimensions_2d
      ? {
          width: Math.max(160, sanitizeCoordinate(row.dimensions_2d.width, 300)),
          height: Math.max(100, sanitizeCoordinate(row.dimensions_2d.height, 200)),
        }
      : undefined,
    updatedAt: Number(row.updated_at) || Date.now(),
    syncStatus: row.deleted ? 'deleted' : 'synced',
  };
}

/**
 * Pure Last-Write-Wins merge that prunes confirmed deleted tombstones locally
 * and computes exact local records that are strictly newer than remote (recordsToPush)
 * so stale offline writes never overwrite newer remote state.
 */
export function mergeRecordsLWW<
  T extends { id: string; updatedAt: number; syncStatus?: 'synced' | 'dirty' | 'deleted' },
>(
  localArr: T[],
  remoteArr: T[],
): {
  winners: T[];
  deleteIds: string[];
  pulledCount: number;
  activeRecords: T[];
  recordsToPush: T[];
} {
  const remoteMap = new Map<string, T>(remoteArr.map((r) => [r.id, r]));
  const map = new Map<string, T>();
  const deleteIdSet = new Set<string>();
  const recordsToPush: T[] = [];

  for (const item of localArr) {
    const remote = remoteMap.get(item.id);
    if (item.syncStatus === 'dirty' || item.syncStatus === 'deleted') {
      if (!remote || item.updatedAt > remote.updatedAt) {
        recordsToPush.push(item);
      }
    }

    if (item.syncStatus === 'deleted') {
      map.set(item.id, item);
      deleteIdSet.add(item.id);
    } else {
      map.set(item.id, item.syncStatus === 'dirty' ? { ...item, syncStatus: 'synced' } : item);
    }
  }

  let pulledCount = 0;
  for (const r of remoteArr) {
    const existing = map.get(r.id);
    if (!existing || r.updatedAt > existing.updatedAt) {
      pulledCount += 1;
      if (r.syncStatus === 'deleted') {
        map.delete(r.id);
        deleteIdSet.add(r.id);
      } else {
        map.set(r.id, { ...r, syncStatus: 'synced' });
        deleteIdSet.delete(r.id);
      }
    }
  }

  const winners: T[] = [];
  for (const item of map.values()) {
    if (item.syncStatus === 'deleted') {
      deleteIdSet.add(item.id);
    } else {
      winners.push(item);
    }
  }

  return {
    winners,
    deleteIds: Array.from(deleteIdSet),
    pulledCount,
    activeRecords: winners,
    recordsToPush,
  };
}

function readSyncCursor(userId: string): number {
  try {
    const raw = localStorage.getItem(`${SYNC_CURSOR_PREFIX}${userId}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeSyncCursor(userId: string, cursor: number): void {
  try {
    localStorage.setItem(`${SYNC_CURSOR_PREFIX}${userId}`, String(cursor));
  } catch {
    // ignore storage errors
  }
}

export function clearSyncCursor(userId?: string): void {
  try {
    if (userId) {
      localStorage.removeItem(`${SYNC_CURSOR_PREFIX}${userId}`);
      return;
    }
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(SYNC_CURSOR_PREFIX)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

export interface SupabaseDiagnosticResult {
  ok: boolean;
  configured: boolean;
  reachable: boolean;
  authenticated: boolean;
  userEmail: string | null;
  schemaReady: boolean;
  schemaVersion: number | null;
  missingTables: string[];
  hasLinkedBoardId: boolean;
  latencyMs: number;
  error?: string;
}

const CORE_PROBE_TABLES = [
  'nexus_boards',
  'nexus_nodes',
  'nv_forum_posts',
  'nv_shared_mindmaps',
] as const;

export async function testSupabaseConnection(): Promise<SupabaseDiagnosticResult> {
  const cfg = getSavedSupabaseConfig();
  if (!cfg.url || !cfg.anonKey || !isValidSupabaseUrl(cfg.url)) {
    return {
      ok: false,
      configured: false,
      reachable: false,
      authenticated: false,
      userEmail: null,
      schemaReady: false,
      schemaVersion: null,
      missingTables: [],
      hasLinkedBoardId: false,
      latencyMs: 0,
      error: !cfg.url || !cfg.anonKey
        ? getTranslations(useSettingsStore.getState().locale).store.syncNeedConfig
        : getTranslations(useSettingsStore.getState().locale).syncModal.invalidUrl,
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      ok: false,
      configured: false,
      reachable: false,
      authenticated: false,
      userEmail: null,
      schemaReady: false,
      schemaVersion: null,
      missingTables: [],
      hasLinkedBoardId: false,
      latencyMs: 0,
      error: getTranslations(useSettingsStore.getState().locale).store.syncNeedConfig,
    };
  }

  const started = Date.now();
  try {
    let authenticated = false;
    let userEmail: string | null = null;
    if (typeof client.auth.getSession === 'function') {
      const { data: sessData, error: sessErr } = await client.auth.getSession();
      if (sessErr) {
        return {
          ok: false,
          configured: true,
          reachable: false,
          authenticated: false,
          userEmail: null,
          schemaReady: false,
          schemaVersion: null,
          missingTables: [],
          hasLinkedBoardId: false,
          latencyMs: Date.now() - started,
          error: sessErr.message,
        };
      }
      if (sessData?.session?.user) {
        authenticated = true;
        userEmail = sessData.session.user.email ?? null;
      }
    } else if (typeof client.auth.getUser === 'function') {
      const { data: userData } = await client.auth.getUser();
      if (userData?.user) {
        authenticated = true;
        userEmail = userData.user.email ?? null;
      }
    }

    if (typeof client.rpc === 'function') {
      const rpcRes = await client.rpc('nv_healthcheck');
      const latencyMs = Date.now() - started;

      if (!rpcRes.error && rpcRes.data && typeof rpcRes.data === 'object') {
        const payload = rpcRes.data as {
          ok?: boolean;
          schema_version?: number;
          missing_tables?: unknown;
          has_linked_board_id?: boolean;
        };
        const missingTables = Array.isArray(payload.missing_tables)
          ? payload.missing_tables.filter((t): t is string => typeof t === 'string')
          : [];
        const hasLinkedBoardId = Boolean(payload.has_linked_board_id);
        const schemaReady = Boolean(payload.ok) && missingTables.length === 0;
        return {
          ok: schemaReady,
          configured: true,
          reachable: true,
          authenticated,
          userEmail,
          schemaReady,
          schemaVersion:
            typeof payload.schema_version === 'number' ? payload.schema_version : 2,
          missingTables,
          hasLinkedBoardId,
          latencyMs,
        };
      }

      // If nv_healthcheck RPC is missing (legacy DB / schema not yet applied), probe core tables
      const missingTables: string[] = [];
      let reachable = true;
      let probeErrMsg: string | undefined;

      for (const table of CORE_PROBE_TABLES) {
        try {
          const res = await client.from(table).select('id').limit(1);
          if (res.error) {
            const msg = res.error.message ?? '';
            if (/fetch|network|timeout|enotfound/i.test(msg)) {
              reachable = false;
              probeErrMsg = msg;
              break;
            }
            missingTables.push(table);
          }
        } catch (err) {
          reachable = false;
          probeErrMsg = err instanceof Error ? err.message : 'Network error';
          break;
        }
      }

      if (!reachable) {
        return {
          ok: false,
          configured: true,
          reachable: false,
          authenticated,
          userEmail,
          schemaReady: false,
          schemaVersion: null,
          missingTables: [],
          hasLinkedBoardId: false,
          latencyMs: Date.now() - started,
          error: probeErrMsg || rpcRes.error?.message,
        };
      }

      return {
        ok: false,
        configured: true,
        reachable: true,
        authenticated,
        userEmail,
        schemaReady: false,
        schemaVersion: missingTables.length === 0 ? 1 : null,
        missingTables,
        hasLinkedBoardId: false,
        latencyMs: Date.now() - started,
        error: rpcRes.error?.message,
      };
    }

    return {
      ok: true,
      configured: true,
      reachable: true,
      authenticated,
      userEmail,
      schemaReady: true,
      schemaVersion: null,
      missingTables: [],
      hasLinkedBoardId: false,
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      reachable: false,
      authenticated: false,
      userEmail: null,
      schemaReady: false,
      schemaVersion: null,
      missingTables: [],
      hasLinkedBoardId: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

async function selectTableForUser(
  client: SupabaseClient,
  table: string,
  userId: string,
  cursor: number,
): Promise<{ data: unknown[] | null; error: { message?: string } | null }> {
  const baseQuery = client.from(table).select('*').eq('user_id', userId) as unknown as {
    gt?: (col: string, val: number) => Promise<{ data: unknown[] | null; error: { message?: string } | null }>;
  } & Promise<{ data: unknown[] | null; error: { message?: string } | null }>;

  if (cursor > 0 && typeof baseQuery.gt === 'function') {
    return baseQuery.gt('updated_at', cursor);
  }
  return baseQuery;
}

export async function performTwoWaySync(options?: { fullSync?: boolean }): Promise<{
  pushed: number;
  pulled: number;
  merged: { boards: BoardData[]; nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] };
}> {
  const client = getSupabaseClient();
  if (!client) throw new Error(getTranslations(useSettingsStore.getState().locale).store.syncNeedConfig);
  const { data: authData, error: authErr } = await client.auth.getUser();
  if (authErr || !authData.user) {
    throw new Error(getTranslations(useSettingsStore.getState().locale).store.syncNeedAuth);
  }

  const userId = authData.user.id;
  if (options?.fullSync) {
    clearSyncCursor(userId);
  }
  const cursor = options?.fullSync ? 0 : readSyncCursor(userId);
  const local = await loadAllLocalRecords();

  // 1. PULL FIRST (Pull-Merge-Push ensures stale offline writes never overwrite newer remote state)
  const [resGroups, resNodes, resEdges, resBoards] = await Promise.all([
    selectTableForUser(client, 'nexus_groups', userId, cursor),
    selectTableForUser(client, 'nexus_nodes', userId, cursor),
    selectTableForUser(client, 'nexus_edges', userId, cursor),
    selectTableForUser(client, 'nexus_boards', userId, cursor).catch(() => ({
      data: null,
      error: null,
    })),
  ]);

  if (resGroups.error) throw resGroups.error;
  if (resNodes.error) throw resNodes.error;
  if (resEdges.error) throw resEdges.error;

  const remoteBoards = Array.isArray(resBoards.data)
    ? (resBoards.data as RemoteBoardRow[]).map(toBoardData)
    : [];
  const remoteGroups = ((resGroups.data ?? []) as RemoteGroupRow[]).map(toGroupData);
  const remoteNodes = ((resNodes.data ?? []) as RemoteNodeRow[]).map(toNodeData);
  const remoteEdges = ((resEdges.data ?? []) as RemoteEdgeRow[]).map(toEdgeData);

  // 2. MERGE WITH LWW
  const mergedBoards = mergeRecordsLWW(local.boards, remoteBoards);
  const mergedGroups = mergeRecordsLWW(local.groups, remoteGroups);
  const mergedNodes = mergeRecordsLWW(local.nodes, remoteNodes);
  const mergedEdges = mergeRecordsLWW(local.edges, remoteEdges);

  // 3. PUSH ONLY RECORDS THAT ARE STRICTLY NEWER THAN REMOTE
  if (mergedBoards.recordsToPush.length > 0 && !resBoards.error) {
    try {
      await client.from('nexus_boards').upsert(
        mergedBoards.recordsToPush.map((b) => ({
          id: b.id,
          user_id: userId,
          name: b.name,
          description: b.description ?? '',
          color: b.color,
          icon: b.icon ?? null,
          created_at: b.createdAt,
          deleted: b.syncStatus === 'deleted',
          updated_at: b.updatedAt,
        })),
        { onConflict: 'user_id,id' },
      );
    } catch {
      // ignore if nexus_boards hasn't been created yet on legacy DB
    }
  }

  if (mergedGroups.recordsToPush.length > 0) {
    const { error } = await client.from('nexus_groups').upsert(
      mergedGroups.recordsToPush.map((g) => ({
        id: g.id,
        user_id: userId,
        board_id: g.boardId ?? DEFAULT_BOARD_ID,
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

  if (mergedNodes.recordsToPush.length > 0) {
    const { error } = await client.from('nexus_nodes').upsert(
      mergedNodes.recordsToPush.map((n) => ({
        id: n.id,
        user_id: userId,
        board_id: n.boardId ?? DEFAULT_BOARD_ID,
        title: n.title,
        description: n.description ?? null,
        color: n.color,
        tags: n.tags,
        group_id: n.groupId ?? null,
        icon: n.icon ?? null,
        status: n.status ?? null,
        url: n.url ?? null,
        linked_board_id: n.linkedBoardId ?? null,
        collapsed: Boolean(n.collapsed),
        position_2d: n.position2D,
        created_at: n.createdAt,
        deleted: n.syncStatus === 'deleted',
        updated_at: n.updatedAt,
      })),
      { onConflict: 'user_id,id' },
    );
    if (error) throw error;
  }

  if (mergedEdges.recordsToPush.length > 0) {
    const { error } = await client.from('nexus_edges').upsert(
      mergedEdges.recordsToPush.map((e) => ({
        id: e.id,
        user_id: userId,
        board_id: e.boardId ?? DEFAULT_BOARD_ID,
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

  // 4. COMMIT MERGED WINNERS LOCALLY & ADVANCE CURSOR
  await Promise.all([
    upsertBoardsLocal(mergedBoards.winners),
    upsertGroupsLocal(mergedGroups.winners),
    upsertNodesLocal(mergedNodes.winners),
    upsertEdgesLocal(mergedEdges.winners),
    deleteBoardsLocal(mergedBoards.deleteIds),
    deleteGroupsLocal(mergedGroups.deleteIds),
    deleteNodesLocal(mergedNodes.deleteIds),
    deleteEdgesLocal(mergedEdges.deleteIds),
  ]);

  const maxRemoteTs = Math.max(
    cursor,
    ...remoteBoards.map((b) => b.updatedAt),
    ...remoteGroups.map((g) => g.updatedAt),
    ...remoteNodes.map((n) => n.updatedAt),
    ...remoteEdges.map((e) => e.updatedAt),
  );
  if (maxRemoteTs > 0) {
    writeSyncCursor(userId, maxRemoteTs);
  }

  const remoteDeletedBoards = remoteBoards.filter((b) => b.syncStatus === 'deleted');
  const remoteDeletedNodes = remoteNodes.filter((n) => n.syncStatus === 'deleted');
  const remoteDeletedEdges = remoteEdges.filter((e) => e.syncStatus === 'deleted');
  const remoteDeletedGroups = remoteGroups.filter((g) => g.syncStatus === 'deleted');

  const pushed =
    mergedBoards.recordsToPush.length +
    mergedGroups.recordsToPush.length +
    mergedNodes.recordsToPush.length +
    mergedEdges.recordsToPush.length;

  const pulled =
    mergedBoards.pulledCount +
    mergedGroups.pulledCount +
    mergedNodes.pulledCount +
    mergedEdges.pulledCount;

  return {
    pushed,
    pulled,
    merged: {
      boards: [...mergedBoards.winners, ...remoteDeletedBoards],
      groups: [...mergedGroups.winners, ...remoteDeletedGroups],
      nodes: [...mergedNodes.winners, ...remoteDeletedNodes],
      edges: [...mergedEdges.winners, ...remoteDeletedEdges],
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
      { event: '*', schema: 'public', table: 'nexus_boards', filter: `user_id=eq.${userId}` },
      onRemoteUpdate,
    )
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

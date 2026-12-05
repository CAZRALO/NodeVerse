import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeRecordsLWW } from '../../db/syncService';
import type { NodeData } from '../../types/graph';

const mockSignInWithPassword = vi.fn();
const mockGetUser = vi.fn();
const mockGetSession = vi.fn();
const mockRpc = vi.fn();
const mockOnAuthStateChange = vi.fn(() => ({
  data: { subscription: { unsubscribe: vi.fn() } },
}));
const mockFrom = vi.fn();
const mockChannel = vi.fn();
const mockRemoveChannel = vi.fn();

vi.mock('@supabase/supabase-js', () => ({
  createClient: vi.fn(() => ({
    auth: {
      signInWithPassword: mockSignInWithPassword,
      signUp: vi.fn(),
      signOut: vi.fn(),
      getUser: mockGetUser,
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange,
    },
    from: mockFrom,
    rpc: mockRpc,
    channel: mockChannel,
    removeChannel: mockRemoveChannel,
  })),
}));

// Provide minimal browser globals for Node test environment
const storageMap = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => storageMap.set(k, v),
    removeItem: (k: string) => storageMap.delete(k),
    clear: () => storageMap.clear(),
    get length() {
      return storageMap.size;
    },
    key: (i: number) => Array.from(storageMap.keys())[i] ?? null,
  },
  configurable: true,
});

Object.defineProperty(globalThis, 'navigator', {
  value: { onLine: true },
  configurable: true,
});

describe('syncService & useSyncStore P0 fixes', () => {
  beforeEach(() => {
    storageMap.clear();
    vi.clearAllMocks();
  });

  it('prunes confirmed deleted tombstones in mergeRecordsLWW and applies newer remote winners', () => {
    const base: NodeData = {
      id: 'n1',
      title: 'Keep',
      color: '#38BDF8',
      tags: [],
      groupId: null,
      position2D: { x: 0, y: 0 },
      createdAt: 100,
      updatedAt: 200,
      syncStatus: 'dirty',
    };

    const deletedLocal: NodeData = {
      ...base,
      id: 'n-del',
      updatedAt: 300,
      syncStatus: 'deleted',
    };

    const remoteNewer: NodeData = {
      ...base,
      id: 'n1',
      title: 'Remote Winner',
      updatedAt: 500,
      syncStatus: 'synced',
    };

    const remoteDeleted: NodeData = {
      ...base,
      id: 'n-remote-del',
      updatedAt: 600,
      syncStatus: 'deleted',
    };

    const merged = mergeRecordsLWW([base, deletedLocal], [remoteNewer, remoteDeleted]);
    expect(merged.winners).toHaveLength(1);
    expect(merged.winners[0].title).toBe('Remote Winner');
    expect(merged.deleteIds).toContain('n-del');
    expect(merged.deleteIds).toContain('n-remote-del');
    expect(merged.pulledCount).toBe(2);
  });

  it('does not deadlock signIn when transitioning to syncNow', async () => {
    const { useSyncStore } = await import('../useSyncStore');
    await useSyncStore.getState().updateConfig({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key-123',
    });

    mockSignInWithPassword.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'dev@example.com' } },
      error: null,
    });
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-1', email: 'dev@example.com' } },
      error: null,
    });
    mockChannel.mockReturnValue({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnThis(),
    });
    mockFrom.mockReturnValue({
      upsert: vi.fn().mockResolvedValue({ error: null }),
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    });

    await useSyncStore.getState().signIn('dev@example.com', 'secret123');

    const state = useSyncStore.getState();
    // Previously deadlocked on 'syncing'; must finish cleanly in 'synced' state
    expect(state.syncState).toBe('synced');
    expect(state.userId).toBe('user-1');
    expect(state.lastSyncedAt).not.toBeNull();
  });

  it('rejects non-HTTPS Supabase URLs cleanly', async () => {
    const { useSyncStore } = await import('../useSyncStore');
    await expect(
      useSyncStore.getState().updateConfig({
        url: 'http://insecure-remote.example.com',
        anonKey: 'key',
      }),
    ).rejects.toThrow();
  });

  it('Pull-before-Push LWW never overwrites newer remote records with stale offline dirty edits', async () => {
    const { localDb } = await import('../../db/localDb');
    const { performTwoWaySync } = await import('../../db/syncService');
    const { useSyncStore } = await import('../useSyncStore');

    await localDb.nodes.clear();
    await localDb.edges.clear();
    await localDb.groups.clear();
    await localDb.boards.clear();

    await localDb.nodes.put({
      id: 'n-conflict',
      boardId: 'board-default',
      title: 'Stale Offline Title',
      color: '#38BDF8',
      tags: [],
      groupId: null,
      position2D: { x: 0, y: 0 },
      createdAt: 50,
      updatedAt: 100,
      syncStatus: 'dirty',
    });

    await useSyncStore.getState().updateConfig({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key-123',
    });

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-lww', email: 'dev@example.com' } },
      error: null,
    });

    const nodeUpsertMock = vi.fn().mockResolvedValue({ error: null });
    mockFrom.mockImplementation((table: string) => ({
      upsert: table === 'nexus_nodes' ? nodeUpsertMock : vi.fn().mockResolvedValue({ error: null }),
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({
          data:
            table === 'nexus_nodes'
              ? [
                  {
                    id: 'n-conflict',
                    user_id: 'user-lww',
                    board_id: 'board-default',
                    title: 'Newer Remote Title',
                    description: null,
                    color: '#22C55E',
                    tags: [],
                    group_id: null,
                    position_2d: { x: 10, y: 20 },
                    created_at: 50,
                    deleted: false,
                    updated_at: 500,
                  },
                ]
              : [],
          error: null,
        }),
      }),
    }));

    const res = await performTwoWaySync();
    expect(nodeUpsertMock).not.toHaveBeenCalled();
    expect(res.pushed).toBe(0);
    expect(res.pulled).toBe(1);
    expect(res.merged.nodes.find((n) => n.id === 'n-conflict')?.title).toBe('Newer Remote Title');
  });

  it('syncs linkedBoardId on nexus_nodes and supports forceFullSync', async () => {
    const { localDb } = await import('../../db/localDb');
    const { useSyncStore } = await import('../useSyncStore');

    await localDb.nodes.clear();
    await localDb.edges.clear();
    await localDb.groups.clear();
    await localDb.boards.clear();

    await localDb.nodes.put({
      id: 'n-portal',
      boardId: 'board-default',
      title: 'Portal Node',
      color: '#38BDF8',
      tags: [],
      groupId: null,
      linkedBoardId: 'board-target',
      position2D: { x: 10, y: 20 },
      createdAt: 100,
      updatedAt: 900,
      syncStatus: 'dirty',
    });

    await useSyncStore.getState().updateConfig({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key-123',
    });
    useSyncStore.setState({ userId: 'user-portal', userEmail: 'portal@example.com' });
    storageMap.set('nodeverse_sync_cursor_user-portal', '999999');

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-portal', email: 'portal@example.com' } },
      error: null,
    });

    const nodeUpsertMock = vi.fn().mockResolvedValue({ error: null });
    const eqMock = vi.fn().mockResolvedValue({
      data: [
        {
          id: 'n-remote-portal',
          user_id: 'user-portal',
          board_id: 'board-default',
          title: 'Remote Portal',
          description: null,
          color: '#A855F7',
          tags: [],
          group_id: null,
          linked_board_id: 'board-secondary',
          position_2d: { x: 40, y: 50 },
          created_at: 100,
          deleted: false,
          updated_at: 1200,
        },
      ],
      error: null,
    });

    mockFrom.mockImplementation((table: string) => ({
      upsert: table === 'nexus_nodes' ? nodeUpsertMock : vi.fn().mockResolvedValue({ error: null }),
      select: vi.fn().mockReturnValue({
        eq: table === 'nexus_nodes' ? eqMock : vi.fn().mockResolvedValue({ data: [], error: null }),
      }),
    }));

    await useSyncStore.getState().forceFullSync();

    // forceFullSync bypasses cursor (does not call .gt) and pulls all remote records
    expect(eqMock).toHaveBeenCalled();
    expect(nodeUpsertMock).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({
          id: 'n-portal',
          linked_board_id: 'board-target',
        }),
      ]),
      { onConflict: 'user_id,id' },
    );

    const savedRemote = await localDb.nodes.get('n-remote-portal');
    expect(savedRemote?.linkedBoardId).toBe('board-secondary');
  });

  it('testSupabaseConnection reports unconfigured, schema-v2 ok, and missing schema fallback cleanly', async () => {
    const { testSupabaseConnection } = await import('../../db/syncService');
    const { useSyncStore } = await import('../useSyncStore');

    // 1. Unconfigured
    await useSyncStore.getState().updateConfig({ url: '', anonKey: '' });
    const unconf = await testSupabaseConnection();
    expect(unconf.configured).toBe(false);
    expect(unconf.ok).toBe(false);

    // 2. Configured & schema v2 RPC succeeds
    await useSyncStore.getState().updateConfig({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key-123',
    });
    mockGetSession.mockResolvedValue({
      data: { session: { user: { id: 'u1', email: 'db@example.com' } } },
      error: null,
    });
    mockRpc.mockResolvedValue({
      data: {
        ok: true,
        schema_version: 2,
        missing_tables: [],
        has_linked_board_id: true,
      },
      error: null,
    });

    const okDiag = await useSyncStore.getState().testConnection();
    expect(okDiag.ok).toBe(true);
    expect(okDiag.reachable).toBe(true);
    expect(okDiag.schemaReady).toBe(true);
    expect(okDiag.schemaVersion).toBe(2);
    expect(okDiag.authenticated).toBe(true);
    expect(okDiag.userEmail).toBe('db@example.com');

    // 3. Fallback when nv_healthcheck RPC does not exist and tables are missing
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'Could not find the function public.nv_healthcheck' },
    });
    mockFrom.mockImplementation((table: string) => ({
      select: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue(
          table === 'nv_shared_mindmaps'
            ? { data: null, error: { message: 'relation "public.nv_shared_mindmaps" does not exist' } }
            : { data: [], error: null },
        ),
      }),
    }));

    const fallbackDiag = await testSupabaseConnection();
    expect(fallbackDiag.reachable).toBe(true);
    expect(fallbackDiag.schemaReady).toBe(false);
    expect(fallbackDiag.missingTables).toEqual(['nv_shared_mindmaps']);
  });

  it('retries nv_profiles upsert with unique handle when Supabase returns duplicate handle (23505)', async () => {
    const { getActiveSessionAccount } = await import('../../db/authService');
    const { useSyncStore } = await import('../useSyncStore');

    await useSyncStore.getState().updateConfig({
      url: 'https://demo.supabase.co',
      anonKey: 'anon-key-123',
    });

    mockGetUser.mockResolvedValue({
      data: {
        user: {
          id: 'abcdef12-3456-7890-abcd-ef1234567890',
          email: 'alex@example.com',
          user_metadata: { display_name: 'Alex', handle: 'alex' },
        },
      },
      error: null,
    });

    const upsertMock = vi
      .fn()
      .mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate key value violates unique constraint "nv_profiles_handle_key"' } })
      .mockResolvedValueOnce({ error: null });

    mockFrom.mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
        }),
      }),
      upsert: upsertMock,
    });

    const account = await getActiveSessionAccount();
    expect(upsertMock).toHaveBeenCalledTimes(2);
    expect(account?.provider).toBe('supabase');
    expect(account?.handle).toMatch(/^alex_abcdef/);
  });
});

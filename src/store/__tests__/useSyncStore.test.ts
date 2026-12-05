import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mergeRecordsLWW } from '../../db/syncService';
import type { NodeData } from '../../types/graph';

const mockSignInWithPassword = vi.fn();
const mockGetUser = vi.fn();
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
    },
    from: mockFrom,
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
});

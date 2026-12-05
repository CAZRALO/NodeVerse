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
});

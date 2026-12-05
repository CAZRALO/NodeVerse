import { create } from 'zustand';
import {
  getCurrentUser,
  getSavedSupabaseConfig,
  getSupabaseClient,
  performTwoWaySync,
  saveSupabaseConfig,
  subscribeRealtimeChanges,
} from '../db/syncService';
import type { SupabaseConfig, SyncState } from '../types/graph';
import { registerGraphDirtyListener, useGraphStore } from './useGraphStore';

interface SyncStoreState {
  isOnline: boolean;
  syncState: SyncState;
  userEmail: string | null;
  userId: string | null;
  lastSyncedAt: number | null;
  lastError: string | null;
  lastSummary: string | null;
  config: SupabaseConfig;
  realtimeUnsub: (() => void) | null;

  initSync: () => Promise<void>;
  updateConfig: (cfg: SupabaseConfig) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
}

let pushDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export const useSyncStore = create<SyncStoreState>((set, get) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  syncState: 'local',
  userEmail: null,
  userId: null,
  lastSyncedAt: null,
  lastError: null,
  lastSummary: null,
  config: getSavedSupabaseConfig(),
  realtimeUnsub: null,

  initSync: async () => {
    const handleOnline = () => {
      set({ isOnline: true });
      if (get().userId) {
        void get().syncNow();
      } else {
        set({ syncState: get().config.url ? 'idle' : 'local' });
      }
    };

    const handleOffline = () => {
      set({ isOnline: false, syncState: 'offline' });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    registerGraphDirtyListener(() => {
      const state = get();
      if (!state.userId || !state.isOnline) return;
      if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
      pushDebounceTimer = setTimeout(() => {
        void get().syncNow();
      }, 1500);
    });

    if (!navigator.onLine) {
      set({ isOnline: false, syncState: 'offline' });
      return;
    }

    const cfg = getSavedSupabaseConfig();
    set({ config: cfg });
    if (!cfg.url || !cfg.anonKey) {
      set({ syncState: 'local' });
      return;
    }

    const user = await getCurrentUser();
    if (!user) {
      set({ syncState: 'idle', userEmail: null, userId: null });
      return;
    }

    const unsub = subscribeRealtimeChanges(user.id, () => {
      void get().syncNow();
    });

    set({
      userEmail: user.email ?? null,
      userId: user.id,
      realtimeUnsub: unsub,
      syncState: 'idle',
    });

    await get().syncNow();
  },

  updateConfig: async (cfg) => {
    saveSupabaseConfig(cfg);
    get().realtimeUnsub?.();
    set({
      config: cfg,
      userEmail: null,
      userId: null,
      realtimeUnsub: null,
      lastError: null,
      syncState: cfg.url && cfg.anonKey ? (get().isOnline ? 'idle' : 'offline') : 'local',
    });
  },

  signIn: async (email, password) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Vui lòng lưu Supabase URL và Anon Key trước.');

    set({ syncState: 'syncing', lastError: null });
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      set({ syncState: 'error', lastError: error.message });
      throw error;
    }

    const user = data.user;
    get().realtimeUnsub?.();
    const unsub = user
      ? subscribeRealtimeChanges(user.id, () => {
          void get().syncNow();
        })
      : null;

    set({
      userEmail: user?.email ?? null,
      userId: user?.id ?? null,
      realtimeUnsub: unsub,
    });

    await get().syncNow();
  },

  signUp: async (email, password) => {
    const client = getSupabaseClient();
    if (!client) throw new Error('Vui lòng lưu Supabase URL và Anon Key trước.');

    set({ syncState: 'syncing', lastError: null });
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) {
      set({ syncState: 'error', lastError: error.message });
      throw error;
    }

    if (data.session && data.user) {
      get().realtimeUnsub?.();
      const unsub = subscribeRealtimeChanges(data.user.id, () => {
        void get().syncNow();
      });
      set({
        userEmail: data.user.email ?? null,
        userId: data.user.id,
        realtimeUnsub: unsub,
      });
      await get().syncNow();
    } else {
      set({
        syncState: 'idle',
        lastSummary: 'Đã tạo tài khoản. Kiểm tra email để xác nhận trước khi đăng nhập.',
      });
    }
  },

  signOut: async () => {
    const client = getSupabaseClient();
    get().realtimeUnsub?.();
    if (client) await client.auth.signOut();
    set({
      userEmail: null,
      userId: null,
      realtimeUnsub: null,
      syncState: get().config.url ? 'idle' : 'local',
      lastSummary: 'Đã đăng xuất khỏi Cloud.',
    });
  },

  syncNow: async () => {
    if (!navigator.onLine) {
      set({ isOnline: false, syncState: 'offline' });
      return;
    }
    if (!get().userId) {
      set({ syncState: get().config.url ? 'idle' : 'local' });
      return;
    }
    if (get().syncState === 'syncing') return;

    set({ syncState: 'syncing', lastError: null });
    try {
      const result = await performTwoWaySync();
      useGraphStore.getState().applyRemoteChanges(result.merged);
      set({
        syncState: 'synced',
        lastSyncedAt: Date.now(),
        lastSummary: `Đẩy ${result.pushed} · Nhận ${result.pulled} thay đổi`,
        lastError: null,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đồng bộ thất bại.';
      set({ syncState: 'error', lastError: msg });
    }
  },
}));

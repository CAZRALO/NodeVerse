import { create } from 'zustand';
import {
  clearDriveCredentials,
  connectDriveWithOAuth,
  finalizeOAuthCallback,
  getDriveAdapter,
  loadAllDriveConfigs,
  saveDriveCredentials,
  syncWithCloudDrive,
} from '../db/cloud/cloudDriveSync';
import { handleOAuthRedirectCallbackIfPresent } from '../db/cloud/oauthPkce';
import {
  getCurrentUser,
  getSavedSupabaseConfig,
  getSupabaseClient,
  performTwoWaySync,
  saveSupabaseConfig,
  subscribeRealtimeChanges,
} from '../db/syncService';
import { getTranslations } from '../i18n/translations';
import {
  DRIVE_PROVIDER_IDS,
  type CloudProviderId,
  type DriveCredentials,
  type DriveProviderId,
  type DriveRuntimeStatus,
  type WpsConnectionMode,
} from '../types/cloud';
import type { SupabaseConfig, SyncState } from '../types/graph';
import { isValidHttpsOrLocalUrl } from '../utils/validation';
import { registerGraphDirtyListener, useGraphStore } from './useGraphStore';
import { useSettingsStore } from './useSettingsStore';

function tStore() {
  return getTranslations(useSettingsStore.getState().locale).store;
}

function createInitialDriveStatuses(
  drives: Record<DriveProviderId, DriveCredentials>,
): Record<DriveProviderId, DriveRuntimeStatus> {
  const mk = (id: DriveProviderId): DriveRuntimeStatus => ({
    syncState: drives[id].accessToken ? 'idle' : 'local',
    lastSyncedAt: null,
    lastSummary: null,
    lastError: null,
  });
  return {
    google_drive: mk('google_drive'),
    onedrive: mk('onedrive'),
    wps_drive: mk('wps_drive'),
    dropbox: mk('dropbox'),
  };
}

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

  // Multi-cloud drive state
  activeProvider: CloudProviderId;
  drives: Record<DriveProviderId, DriveCredentials>;
  driveStatuses: Record<DriveProviderId, DriveRuntimeStatus>;

  initSync: () => Promise<void>;
  updateConfig: (cfg: SupabaseConfig) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;

  // Multi-cloud drive actions
  setActiveProvider: (id: CloudProviderId) => void;
  saveDriveClientConfig: (id: DriveProviderId, patch: Partial<DriveCredentials>) => void;
  connectDriveOAuth: (
    id: DriveProviderId,
    clientId: string,
    options?: { endpointUrl?: string; wpsMode?: WpsConnectionMode },
  ) => Promise<void>;
  connectDriveToken: (
    id: DriveProviderId,
    token: string,
    options?: { clientId?: string; endpointUrl?: string; wpsMode?: WpsConnectionMode },
  ) => Promise<void>;
  disconnectDrive: (id: DriveProviderId) => void;
  toggleDriveAutoSync: (id: DriveProviderId) => void;
  syncDrive: (id: DriveProviderId) => Promise<void>;
  syncAllConnected: () => Promise<void>;
}

let pushDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let realtimeDebounceTimer: ReturnType<typeof setTimeout> | null = null;
let listenersAttached = false;
let syncInFlight = false;
let syncPending = false;
let lastSyncCompletedAt = 0;

const driveInFlight: Record<DriveProviderId, boolean> = {
  google_drive: false,
  onedrive: false,
  wps_drive: false,
  dropbox: false,
};
const drivePending: Record<DriveProviderId, boolean> = {
  google_drive: false,
  onedrive: false,
  wps_drive: false,
  dropbox: false,
};

export const useSyncStore = create<SyncStoreState>((set, get) => {
  const initialDrives = loadAllDriveConfigs();
  const initialConnected = DRIVE_PROVIDER_IDS.find((id) => Boolean(initialDrives[id].accessToken));

  const scheduleRealtimeSync = () => {
    if (Date.now() - lastSyncCompletedAt < 1200) return;
    if (realtimeDebounceTimer) clearTimeout(realtimeDebounceTimer);
    realtimeDebounceTimer = setTimeout(() => {
      void get().syncNow();
    }, 500);
  };

  return {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    syncState: 'local',
    userEmail: null,
    userId: null,
    lastSyncedAt: null,
    lastError: null,
    lastSummary: null,
    config: getSavedSupabaseConfig(),
    realtimeUnsub: null,

    activeProvider: initialConnected ?? 'google_drive',
    drives: initialDrives,
    driveStatuses: createInitialDriveStatuses(initialDrives),

    initSync: async () => {
      if (!listenersAttached && typeof window !== 'undefined') {
        listenersAttached = true;

        const handleOnline = () => {
          set({ isOnline: true });
          void get().syncAllConnected();
        };

        const handleOffline = () => {
          set({ isOnline: false, syncState: 'offline' });
        };

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
      }

      registerGraphDirtyListener(() => {
        const state = get();
        if (!state.isOnline) return;
        const hasSupabase = Boolean(state.userId);
        const autoSyncDrives = DRIVE_PROVIDER_IDS.filter(
          (id) => Boolean(state.drives[id].accessToken) && state.drives[id].autoSync,
        );
        if (!hasSupabase && autoSyncDrives.length === 0) return;

        if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
        pushDebounceTimer = setTimeout(() => {
          if (get().userId) void get().syncNow();
          for (const id of autoSyncDrives) {
            void get().syncDrive(id);
          }
        }, 1600);
      });

      // Check for full-page OAuth redirect callback (e.g. mobile WebView / popup blocked fallback)
      const oauthRes = handleOAuthRedirectCallbackIfPresent();
      if (oauthRes.callback && oauthRes.pending) {
        const provider = oauthRes.pending.provider;
        try {
          const creds = await finalizeOAuthCallback(oauthRes.callback, oauthRes.pending);
          set((s) => ({
            activeProvider: provider,
            drives: { ...s.drives, [provider]: creds },
            driveStatuses: {
              ...s.driveStatuses,
              [provider]: {
                ...s.driveStatuses[provider],
                syncState: 'idle',
                lastError: null,
              },
            },
          }));
          await get().syncDrive(provider);
        } catch (err) {
          const msg = err instanceof Error ? err.message : tStore().syncFailed;
          set((s) => ({
            activeProvider: provider,
            driveStatuses: {
              ...s.driveStatuses,
              [provider]: {
                ...s.driveStatuses[provider],
                syncState: 'error',
                lastError: msg,
              },
            },
          }));
        }
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        set({ isOnline: false, syncState: 'offline' });
        return;
      }

      // Auto-sync connected drives on boot
      for (const id of DRIVE_PROVIDER_IDS) {
        if (get().drives[id].accessToken && get().drives[id].autoSync) {
          void get().syncDrive(id);
        }
      }

      const cfg = getSavedSupabaseConfig();
      set({ config: cfg });
      if (!cfg.url || !cfg.anonKey) {
        set({ syncState: 'local' });
        return;
      }

      const user = await getCurrentUser();
      if (!user) {
        get().realtimeUnsub?.();
        set({ syncState: 'idle', userEmail: null, userId: null, realtimeUnsub: null });
        return;
      }

      get().realtimeUnsub?.();
      const unsub = subscribeRealtimeChanges(user.id, scheduleRealtimeSync);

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
      const saved = getSavedSupabaseConfig();
      get().realtimeUnsub?.();
      set({
        config: saved,
        userEmail: null,
        userId: null,
        realtimeUnsub: null,
        lastError: null,
        syncState: saved.url && saved.anonKey ? (get().isOnline ? 'idle' : 'offline') : 'local',
      });
    },

    signIn: async (email, password) => {
      const client = getSupabaseClient();
      if (!client) throw new Error(tStore().syncNeedConfig);

      set({ syncState: 'syncing', lastError: null });
      const { data, error } = await client.auth.signInWithPassword({ email, password });
      if (error) {
        set({ syncState: 'error', lastError: error.message });
        throw error;
      }

      const user = data.user;
      get().realtimeUnsub?.();
      const unsub = user ? subscribeRealtimeChanges(user.id, scheduleRealtimeSync) : null;

      set({
        userEmail: user?.email ?? null,
        userId: user?.id ?? null,
        realtimeUnsub: unsub,
        syncState: 'idle',
      });

      await get().syncNow();
    },

    signUp: async (email, password) => {
      const client = getSupabaseClient();
      if (!client) throw new Error(tStore().syncNeedConfig);

      set({ syncState: 'syncing', lastError: null });
      const { data, error } = await client.auth.signUp({ email, password });
      if (error) {
        set({ syncState: 'error', lastError: error.message });
        throw error;
      }

      if (data.session && data.user) {
        get().realtimeUnsub?.();
        const unsub = subscribeRealtimeChanges(data.user.id, scheduleRealtimeSync);
        set({
          userEmail: data.user.email ?? null,
          userId: data.user.id,
          realtimeUnsub: unsub,
          syncState: 'idle',
        });
        await get().syncNow();
      } else {
        set({
          syncState: 'idle',
          lastSummary: tStore().signupConfirmEmail,
        });
      }
    },

    signOut: async () => {
      const client = getSupabaseClient();
      if (pushDebounceTimer) clearTimeout(pushDebounceTimer);
      if (realtimeDebounceTimer) clearTimeout(realtimeDebounceTimer);
      get().realtimeUnsub?.();
      if (client) await client.auth.signOut();
      set({
        userEmail: null,
        userId: null,
        realtimeUnsub: null,
        syncState: get().config.url ? 'idle' : 'local',
        lastSummary: tStore().signedOut,
      });
    },

    syncNow: async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        set({ isOnline: false, syncState: 'offline' });
        return;
      }
      if (!get().userId) {
        set({ syncState: get().config.url ? 'idle' : 'local' });
        return;
      }
      if (syncInFlight) {
        syncPending = true;
        return;
      }

      syncInFlight = true;
      set({ syncState: 'syncing', lastError: null });
      try {
        const result = await performTwoWaySync();
        lastSyncCompletedAt = Date.now();
        useGraphStore.getState().applyRemoteChanges(result.merged);
        set({
          syncState: 'synced',
          lastSyncedAt: lastSyncCompletedAt,
          lastSummary: tStore().syncSummary(result.pushed, result.pulled),
          lastError: null,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : tStore().syncFailed;
        set({ syncState: 'error', lastError: msg });
      } finally {
        syncInFlight = false;
        if (syncPending) {
          syncPending = false;
          void get().syncNow();
        }
      }
    },

    setActiveProvider: (id) => set({ activeProvider: id }),

    saveDriveClientConfig: (id, patch) => {
      if (patch.endpointUrl && patch.endpointUrl.trim() && !isValidHttpsOrLocalUrl(patch.endpointUrl)) {
        throw new Error('Endpoint URL phải sử dụng HTTPS (hoặc http://localhost).');
      }
      const nextCreds: DriveCredentials = {
        ...get().drives[id],
        ...patch,
      };
      const all = saveDriveCredentials(id, nextCreds);
      set({ drives: all });
    },

    connectDriveOAuth: async (id, clientId, options) => {
      if (options?.endpointUrl && options.endpointUrl.trim() && !isValidHttpsOrLocalUrl(options.endpointUrl)) {
        throw new Error('Endpoint URL phải sử dụng HTTPS (hoặc http://localhost).');
      }
      set((s) => ({
        driveStatuses: {
          ...s.driveStatuses,
          [id]: { ...s.driveStatuses[id], syncState: 'syncing', lastError: null },
        },
      }));
      try {
        const creds = await connectDriveWithOAuth(id, clientId, options);
        set((s) => ({
          drives: { ...s.drives, [id]: creds },
          driveStatuses: {
            ...s.driveStatuses,
            [id]: {
              ...s.driveStatuses[id],
              syncState: 'idle',
              lastError: null,
            },
          },
        }));
        await get().syncDrive(id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : tStore().syncFailed;
        set((s) => ({
          driveStatuses: {
            ...s.driveStatuses,
            [id]: { ...s.driveStatuses[id], syncState: 'error', lastError: msg },
          },
        }));
        throw err;
      }
    },

    connectDriveToken: async (id, token, options) => {
      const trimmedToken = token.trim();
      if (!trimmedToken) {
        throw new Error('Vui lòng nhập Access Token.');
      }
      if (options?.endpointUrl && options.endpointUrl.trim() && !isValidHttpsOrLocalUrl(options.endpointUrl)) {
        throw new Error('Endpoint URL phải sử dụng HTTPS (hoặc http://localhost).');
      }

      set((s) => ({
        driveStatuses: {
          ...s.driveStatuses,
          [id]: { ...s.driveStatuses[id], syncState: 'syncing', lastError: null },
        },
      }));

      try {
        const current = get().drives[id];
        const draft: DriveCredentials = {
          ...current,
          clientId: options?.clientId?.trim() || current.clientId,
          accessToken: trimmedToken,
          refreshToken: undefined,
          expiresAt: undefined,
          endpointUrl: options?.endpointUrl?.trim() || current.endpointUrl,
          wpsMode: options?.wpsMode ?? current.wpsMode,
          autoSync: true,
        };
        const account = await getDriveAdapter(id).fetchAccountInfo(draft);
        const finalized: DriveCredentials = {
          ...draft,
          accountName: account.name ?? draft.accountName,
          accountEmail: account.email ?? draft.accountEmail,
        };
        const all = saveDriveCredentials(id, finalized);
        set({ drives: all });
        await get().syncDrive(id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : tStore().syncFailed;
        set((s) => ({
          driveStatuses: {
            ...s.driveStatuses,
            [id]: { ...s.driveStatuses[id], syncState: 'error', lastError: msg },
          },
        }));
        throw err;
      }
    },

    disconnectDrive: (id) => {
      const all = clearDriveCredentials(id);
      set((s) => ({
        drives: all,
        driveStatuses: {
          ...s.driveStatuses,
          [id]: {
            syncState: 'local',
            lastSyncedAt: null,
            lastSummary: null,
            lastError: null,
          },
        },
      }));
    },

    toggleDriveAutoSync: (id) => {
      const current = get().drives[id];
      const next: DriveCredentials = { ...current, autoSync: !current.autoSync };
      const all = saveDriveCredentials(id, next);
      set({ drives: all });
    },

    syncDrive: async (id) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        set((s) => ({
          isOnline: false,
          driveStatuses: {
            ...s.driveStatuses,
            [id]: { ...s.driveStatuses[id], syncState: 'offline' },
          },
        }));
        return;
      }
      if (!get().drives[id].accessToken) return;
      if (driveInFlight[id]) {
        drivePending[id] = true;
        return;
      }

      driveInFlight[id] = true;
      set((s) => ({
        driveStatuses: {
          ...s.driveStatuses,
          [id]: { ...s.driveStatuses[id], syncState: 'syncing', lastError: null },
        },
      }));

      try {
        const res = await syncWithCloudDrive(id);
        useGraphStore.getState().applyRemoteChanges(res.merged);
        const now = Date.now();
        set((s) => ({
          drives: { ...s.drives, [id]: res.updatedCreds },
          driveStatuses: {
            ...s.driveStatuses,
            [id]: {
              syncState: 'synced',
              lastSyncedAt: now,
              lastSummary: tStore().syncSummary(res.pushed, res.pulled),
              lastError: null,
            },
          },
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : tStore().syncFailed;
        set((s) => ({
          driveStatuses: {
            ...s.driveStatuses,
            [id]: { ...s.driveStatuses[id], syncState: 'error', lastError: msg },
          },
        }));
      } finally {
        driveInFlight[id] = false;
        if (drivePending[id]) {
          drivePending[id] = false;
          void get().syncDrive(id);
        }
      }
    },

    syncAllConnected: async () => {
      const tasks: Promise<void>[] = [];
      if (get().userId) {
        tasks.push(get().syncNow());
      }
      for (const id of DRIVE_PROVIDER_IDS) {
        if (get().drives[id].accessToken) {
          tasks.push(get().syncDrive(id));
        }
      }
      await Promise.all(tasks);
    },
  };
});

import { create } from 'zustand';
import {
  getActiveSessionAccount,
  listDiscoverableUsers,
  loginAccount,
  logoutAccount,
  registerAccount,
  updateAccountProfile,
} from '../db/authService';
import type { UserAccount } from '../types/community';
import { useSyncStore } from './useSyncStore';

interface AuthState {
  user: UserAccount | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  directory: UserAccount[];

  initAuth: () => Promise<void>;
  login: (identifier: string, password: string) => Promise<UserAccount>;
  register: (params: {
    email: string;
    password: string;
    displayName: string;
    handle: string;
    avatarColor?: string;
  }) => Promise<{ account: UserAccount | null; confirmationRequired: boolean }>;
  updateProfile: (patch: {
    displayName?: string;
    bio?: string;
    avatarColor?: string;
  }) => Promise<UserAccount>;
  logout: () => Promise<void>;
  refreshDirectory: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  initialized: false,
  loading: false,
  error: null,
  directory: [],

  initAuth: async () => {
    try {
      const [user, directory] = await Promise.all([
        getActiveSessionAccount(),
        listDiscoverableUsers(),
      ]);
      set({ user, directory, initialized: true, error: null });
    } catch {
      set({ user: null, initialized: true });
    }
  },

  login: async (identifier, password) => {
    set({ loading: true, error: null });
    try {
      const account = await loginAccount(identifier, password);
      const directory = await listDiscoverableUsers();
      set({ user: account, directory, loading: false, error: null });
      if (account.provider === 'supabase') {
        void useSyncStore.getState().initSync();
      }
      return account;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'LOGIN_FAILED';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  register: async (params) => {
    set({ loading: true, error: null });
    try {
      const res = await registerAccount(params);
      const directory = await listDiscoverableUsers();
      set({
        user: res.account ?? get().user,
        directory,
        loading: false,
        error: null,
      });
      if (res.account?.provider === 'supabase') {
        void useSyncStore.getState().initSync();
      }
      return res;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'REGISTER_FAILED';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  updateProfile: async (patch) => {
    const current = get().user;
    if (!current) throw new Error('NOT_AUTHENTICATED');
    set({ loading: true, error: null });
    try {
      const updated = await updateAccountProfile(current.id, patch);
      const directory = await listDiscoverableUsers();
      set({ user: updated, directory, loading: false });
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PROFILE_UPDATE_FAILED';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  logout: async () => {
    set({ loading: true, error: null });
    const prevProvider = get().user?.provider;
    await logoutAccount();
    if (prevProvider === 'supabase') {
      await useSyncStore.getState().signOut();
    }
    set({ user: null, loading: false, error: null });
  },

  refreshDirectory: async () => {
    try {
      const directory = await listDiscoverableUsers();
      set({ directory });
    } catch {
      // ignore error
    }
  },

  clearError: () => set({ error: null }),
}));

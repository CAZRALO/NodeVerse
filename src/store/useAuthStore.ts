import { create } from 'zustand';
import {
  ensureDefaultAdminAccount,
  getActiveSessionAccount,
  listDiscoverableUsers,
  loginAccount,
  logoutAccount,
  registerAccount,
  updateAccountProfile,
  updateUserRole,
} from '../db/authService';
import { getUserRole, type AccountRole, type UserAccount, type UserRole } from '../types/community';
import { useSyncStore } from './useSyncStore';

interface AuthState {
  user: UserAccount | null;
  role: UserRole;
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
  setUserRole: (targetUserId: string, nextRole: AccountRole) => Promise<UserAccount>;
  logout: () => Promise<void>;
  refreshDirectory: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  role: 'guest',
  initialized: false,
  loading: false,
  error: null,
  directory: [],

  initAuth: async () => {
    try {
      await ensureDefaultAdminAccount();
      const [user, directory] = await Promise.all([
        getActiveSessionAccount(),
        listDiscoverableUsers(),
      ]);
      set({ user, role: getUserRole(user), directory, initialized: true, error: null });
    } catch {
      set({ user: null, role: 'guest', initialized: true });
    }
  },

  login: async (identifier, password) => {
    set({ loading: true, error: null });
    try {
      const account = await loginAccount(identifier, password);
      const directory = await listDiscoverableUsers();
      set({ user: account, role: getUserRole(account), directory, loading: false, error: null });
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
      const nextUser = res.account ?? get().user;
      set({
        user: nextUser,
        role: getUserRole(nextUser),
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
      set({ user: updated, role: getUserRole(updated), directory, loading: false });
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'PROFILE_UPDATE_FAILED';
      set({ loading: false, error: msg });
      throw err;
    }
  },

  setUserRole: async (targetUserId, nextRole) => {
    const current = get().user;
    if (!current) throw new Error('NOT_AUTHENTICATED');
    set({ loading: true, error: null });
    try {
      const updated = await updateUserRole(current, targetUserId, nextRole);
      const directory = await listDiscoverableUsers();
      const nextCurrent = updated.id === current.id ? updated : current;
      set({
        user: nextCurrent,
        role: getUserRole(nextCurrent),
        directory,
        loading: false,
      });
      return updated;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ROLE_UPDATE_FAILED';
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
    set({ user: null, role: 'guest', loading: false, error: null });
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

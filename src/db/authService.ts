import type { AccountRole, LocalUserRecord, UserAccount } from '../types/community';
import { sanitizeHexColor } from '../utils/validation';
import { localDb } from './localDb';
import { getSupabaseClient } from './syncService';

const LOCAL_SESSION_KEY = 'nodeverse_local_session_uid';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DEFAULT_ADMIN_ID = 'admin-nodeverse';
export const DEFAULT_ADMIN_EMAIL = 'admin@nodeverse.app';
export const DEFAULT_ADMIN_HANDLE = 'admin';
export const DEFAULT_ADMIN_DISPLAY_NAME = 'NodeVerse Admin';
export const DEFAULT_ADMIN_AVATAR_COLOR = '#6366F1';
export const DEFAULT_ADMIN_BIO =
  'Quản trị viên chính thức của NodeVerse · Official NodeVerse Administrator';
export const DEFAULT_ADMIN_PASSWORD =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_DEFAULT_ADMIN_PASSWORD) ||
  'Admin@123';

let ensuringAdminPromise: Promise<UserAccount> | null = null;

export function isValidEmail(email: string): boolean {
  return EMAIL_RE.test(email.trim());
}

export function normalizeHandle(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 24);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function generateSaltHex(): string {
  const salt = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(salt);
  } else {
    for (let i = 0; i < 16; i++) salt[i] = Math.floor(Math.random() * 256);
  }
  return bytesToHex(salt);
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    );
    const saltBytes = hexToBytes(saltHex);
    const saltBuf = new ArrayBuffer(saltBytes.byteLength);
    new Uint8Array(saltBuf).set(saltBytes);
    const bits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBuf,
        iterations: 100_000,
        hash: 'SHA-256',
      },
      keyMaterial,
      256,
    );
    return bytesToHex(new Uint8Array(bits));
  }

  // Deterministic fallback only if WebCrypto subtle is unavailable
  const combined = `${saltHex}:${password}`;
  let h = 2166136261;
  for (let i = 0; i < combined.length; i++) {
    h ^= combined.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  expectedHash: string,
): Promise<boolean> {
  const actual = await hashPassword(password, saltHex);
  if (actual.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) {
    diff |= actual.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

function toSafeAccount(rec: LocalUserRecord): UserAccount {
  return {
    id: rec.id,
    email: rec.email,
    displayName: rec.displayName,
    handle: rec.handle,
    avatarColor: sanitizeHexColor(rec.avatarColor, '#38BDF8'),
    bio: rec.bio,
    role: rec.role === 'admin' ? 'admin' : 'user',
    provider: 'local',
    createdAt: rec.createdAt,
    updatedAt: rec.updatedAt,
  };
}

export async function ensureDefaultAdminAccount(): Promise<UserAccount> {
  if (ensuringAdminPromise) {
    return ensuringAdminPromise;
  }

  ensuringAdminPromise = (async () => {
    const existingById = await localDb.users.get(DEFAULT_ADMIN_ID);
    const existing =
      existingById ??
      (await localDb.users.where('email').equals(DEFAULT_ADMIN_EMAIL).first()) ??
      (await localDb.users.where('handle').equals(DEFAULT_ADMIN_HANDLE).first());

    if (existing) {
      if (existing.role !== 'admin') {
        const promoted: LocalUserRecord = {
          ...existing,
          role: 'admin',
          updatedAt: Date.now(),
        };
        await localDb.users.put(promoted);
        return toSafeAccount(promoted);
      }
      return toSafeAccount(existing);
    }

    const now = Date.now();
    const salt = generateSaltHex();
    const hash = await hashPassword(DEFAULT_ADMIN_PASSWORD, salt);
    const record: LocalUserRecord = {
      id: DEFAULT_ADMIN_ID,
      email: DEFAULT_ADMIN_EMAIL,
      handle: DEFAULT_ADMIN_HANDLE,
      displayName: DEFAULT_ADMIN_DISPLAY_NAME,
      avatarColor: DEFAULT_ADMIN_AVATAR_COLOR,
      bio: DEFAULT_ADMIN_BIO,
      role: 'admin',
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
    };

    await localDb.users.put(record);
    return toSafeAccount(record);
  })();

  try {
    return await ensuringAdminPromise;
  } finally {
    ensuringAdminPromise = null;
  }
}

function readLocalSessionId(): string | null {
  try {
    return localStorage.getItem(LOCAL_SESSION_KEY);
  } catch {
    return null;
  }
}

function writeLocalSessionId(uid: string | null): void {
  try {
    if (uid) {
      localStorage.setItem(LOCAL_SESSION_KEY, uid);
    } else {
      localStorage.removeItem(LOCAL_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function createUid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `usr-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `usr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

interface SupabaseProfileRow {
  id: string;
  email: string;
  display_name: string;
  handle: string;
  avatar_color: string;
  bio: string | null;
  role?: AccountRole | null;
  created_at: number;
  updated_at: number;
}

function profileRowToAccount(row: SupabaseProfileRow): UserAccount {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    handle: row.handle,
    avatarColor: sanitizeHexColor(row.avatar_color, '#38BDF8'),
    bio: row.bio ?? '',
    role: row.role === 'admin' ? 'admin' : 'user',
    provider: 'supabase',
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

async function upsertSupabaseProfileSafe(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  row: SupabaseProfileRow,
): Promise<SupabaseProfileRow> {
  const res = await client.from('nv_profiles').upsert(row, { onConflict: 'id' });
  if (!res.error) return row;

  const errCode = (res.error as { code?: string }).code;
  const errMsg = res.error.message ?? '';
  if (errCode === '42703' || /column.*role/i.test(errMsg)) {
    const { role: _omitRole, ...rowWithoutRole } = row;
    const retryNoRole = await client
      .from('nv_profiles')
      .upsert(rowWithoutRole, { onConflict: 'id' });
    if (!retryNoRole.error) return row;
  }

  if (errCode === '23505' || /handle|duplicate/i.test(errMsg)) {
    const suffix = normalizeHandle(row.id.slice(0, 6)) || Math.random().toString(36).slice(2, 6);
    const dedupedRow: SupabaseProfileRow = {
      ...row,
      handle: `${row.handle.slice(0, 17)}_${suffix}`.slice(0, 24),
    };
    const retry = await client.from('nv_profiles').upsert(dedupedRow, { onConflict: 'id' });
    if (!retry.error) return dedupedRow;
    console.warn('[NodeVerse authService] Profile upsert retry failed:', retry.error.message);
    return dedupedRow;
  }

  console.warn('[NodeVerse authService] Profile upsert failed:', errMsg);
  return row;
}

export async function getActiveSessionAccount(): Promise<UserAccount | null> {
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client.auth.getUser();
      if (!error && data.user) {
        const uid = data.user.id;
        const email = data.user.email ?? '';
        const { data: prof } = await client
          .from('nv_profiles')
          .select('*')
          .eq('id', uid)
          .maybeSingle();

        if (prof) {
          return profileRowToAccount(prof as SupabaseProfileRow);
        }

        const now = Date.now();
        const defaultName =
          (data.user.user_metadata?.display_name as string | undefined) ||
          email.split('@')[0] ||
          'NodeVerse User';
        const defaultHandle =
          normalizeHandle(
            (data.user.user_metadata?.handle as string | undefined) ||
              email.split('@')[0] ||
              uid.slice(0, 8),
          ) || `user_${uid.slice(0, 6)}`;

        const row: SupabaseProfileRow = {
          id: uid,
          email,
          display_name: defaultName,
          handle: defaultHandle,
          avatar_color: '#38BDF8',
          bio: '',
          created_at: now,
          updated_at: now,
        };
        const savedRow = await upsertSupabaseProfileSafe(client, row);
        return profileRowToAccount(savedRow);
      }
    } catch {
      // fall through to local session check
    }
  }

  const localUid = readLocalSessionId();
  if (!localUid) return null;
  const rec = await localDb.users.get(localUid);
  if (!rec) {
    writeLocalSessionId(null);
    return null;
  }
  return toSafeAccount(rec);
}

export async function registerAccount(params: {
  email: string;
  password: string;
  displayName: string;
  handle: string;
  avatarColor?: string;
}): Promise<{ account: UserAccount | null; confirmationRequired: boolean }> {
  const email = params.email.trim().toLowerCase();
  const displayName = params.displayName.trim().slice(0, 60);
  const handle = normalizeHandle(params.handle || email.split('@')[0] || 'user');
  const avatarColor = sanitizeHexColor(params.avatarColor, '#38BDF8');

  if (!isValidEmail(email)) {
    throw new Error('INVALID_EMAIL');
  }
  if (params.password.length < 6) {
    throw new Error('PASSWORD_TOO_SHORT');
  }
  if (!displayName) {
    throw new Error('DISPLAY_NAME_REQUIRED');
  }
  if (handle.length < 3) {
    throw new Error('HANDLE_TOO_SHORT');
  }

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.auth.signUp({
      email,
      password: params.password,
      options: {
        data: { display_name: displayName, handle, avatar_color: avatarColor },
      },
    });
    if (error) throw error;

    if (!data.session || !data.user) {
      return { account: null, confirmationRequired: true };
    }

    const now = Date.now();
    const profileRow: SupabaseProfileRow = {
      id: data.user.id,
      email,
      display_name: displayName,
      handle,
      avatar_color: avatarColor,
      bio: '',
      created_at: now,
      updated_at: now,
    };
    const savedRow = await upsertSupabaseProfileSafe(client, profileRow);
    return { account: profileRowToAccount(savedRow), confirmationRequired: false };
  }

  await ensureDefaultAdminAccount();

  const [existingEmail, existingHandle] = await Promise.all([
    localDb.users.where('email').equals(email).first(),
    localDb.users.where('handle').equals(handle).first(),
  ]);
  if (existingEmail) {
    throw new Error('EMAIL_EXISTS');
  }
  if (existingHandle) {
    throw new Error('HANDLE_EXISTS');
  }

  const now = Date.now();
  const salt = generateSaltHex();
  const hash = await hashPassword(params.password, salt);

  const record: LocalUserRecord = {
    id: createUid(),
    email,
    handle,
    displayName,
    avatarColor,
    bio: '',
    role: 'user',
    passwordSalt: salt,
    passwordHash: hash,
    createdAt: now,
    updatedAt: now,
  };

  await localDb.users.put(record);
  writeLocalSessionId(record.id);
  return { account: toSafeAccount(record), confirmationRequired: false };
}

export async function loginAccount(
  identifier: string,
  password: string,
): Promise<UserAccount> {
  const cleanId = identifier.trim().toLowerCase();
  if (!cleanId || !password) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const client = getSupabaseClient();
  if (client) {
    const email = isValidEmail(cleanId) ? cleanId : '';
    if (!email) {
      throw new Error('INVALID_EMAIL');
    }
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user) {
      throw error ?? new Error('INVALID_CREDENTIALS');
    }

    const { data: prof } = await client
      .from('nv_profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    if (prof) {
      return profileRowToAccount(prof as SupabaseProfileRow);
    }

    const now = Date.now();
    const fallbackRow: SupabaseProfileRow = {
      id: data.user.id,
      email: data.user.email ?? email,
      display_name:
        (data.user.user_metadata?.display_name as string | undefined) ||
        email.split('@')[0] ||
        'User',
      handle:
        normalizeHandle(
          (data.user.user_metadata?.handle as string | undefined) ||
            email.split('@')[0] ||
            data.user.id.slice(0, 8),
        ) || `user_${data.user.id.slice(0, 6)}`,
      avatar_color: '#38BDF8',
      bio: '',
      created_at: now,
      updated_at: now,
    };
    const savedRow = await upsertSupabaseProfileSafe(client, fallbackRow);
    return profileRowToAccount(savedRow);
  }

  await ensureDefaultAdminAccount();

  let rec: LocalUserRecord | undefined;
  if (cleanId.includes('@') && isValidEmail(cleanId)) {
    rec = await localDb.users.where('email').equals(cleanId).first();
  } else {
    const normalized = normalizeHandle(cleanId);
    rec = await localDb.users.where('handle').equals(normalized).first();
  }

  if (!rec) {
    throw new Error('INVALID_CREDENTIALS');
  }

  const ok = await verifyPassword(password, rec.passwordSalt, rec.passwordHash);
  if (!ok) {
    throw new Error('INVALID_CREDENTIALS');
  }

  writeLocalSessionId(rec.id);
  return toSafeAccount(rec);
}

export async function updateAccountProfile(
  userId: string,
  patch: { displayName?: string; bio?: string; avatarColor?: string },
): Promise<UserAccount> {
  const now = Date.now();
  const client = getSupabaseClient();
  if (client) {
    const { data: authData } = await client.auth.getUser();
    if (authData.user && authData.user.id === userId) {
      const updateFields: Record<string, unknown> = { updated_at: now };
      if (patch.displayName !== undefined) {
        const trimmed = patch.displayName.trim().slice(0, 60);
        if (!trimmed) throw new Error('DISPLAY_NAME_REQUIRED');
        updateFields.display_name = trimmed;
      }
      if (patch.bio !== undefined) {
        updateFields.bio = patch.bio.trim().slice(0, 240);
      }
      if (patch.avatarColor !== undefined) {
        updateFields.avatar_color = sanitizeHexColor(patch.avatarColor, '#38BDF8');
      }

      const { data, error } = await client
        .from('nv_profiles')
        .update(updateFields)
        .eq('id', userId)
        .select('*')
        .single();
      if (error || !data) throw error ?? new Error('PROFILE_UPDATE_FAILED');
      return profileRowToAccount(data as SupabaseProfileRow);
    }
  }

  const existing = await localDb.users.get(userId);
  if (!existing) throw new Error('USER_NOT_FOUND');

  const nextDisplay =
    patch.displayName !== undefined
      ? patch.displayName.trim().slice(0, 60)
      : existing.displayName;
  if (!nextDisplay) throw new Error('DISPLAY_NAME_REQUIRED');

  const updated: LocalUserRecord = {
    ...existing,
    displayName: nextDisplay,
    bio: patch.bio !== undefined ? patch.bio.trim().slice(0, 240) : existing.bio,
    avatarColor:
      patch.avatarColor !== undefined
        ? sanitizeHexColor(patch.avatarColor, existing.avatarColor)
        : existing.avatarColor,
    updatedAt: now,
  };

  await localDb.users.put(updated);
  return toSafeAccount(updated);
}

export async function logoutAccount(): Promise<void> {
  writeLocalSessionId(null);
  const client = getSupabaseClient();
  if (client) {
    try {
      await client.auth.signOut();
    } catch {
      // ignore remote signout error
    }
  }
}

export async function updateUserRole(
  actor: UserAccount,
  targetUserId: string,
  nextRole: AccountRole,
): Promise<UserAccount> {
  if (actor.role !== 'admin') {
    throw new Error('UNAUTHORIZED_ROLE_CHANGE');
  }
  if (targetUserId === DEFAULT_ADMIN_ID && nextRole !== 'admin') {
    throw new Error('CANNOT_DEMOTE_PRIMARY_ADMIN');
  }
  if (targetUserId === actor.id && nextRole !== 'admin') {
    throw new Error('CANNOT_DEMOTE_SELF');
  }

  const existing = await localDb.users.get(targetUserId);
  if (!existing) {
    throw new Error('USER_NOT_FOUND');
  }

  const updated: LocalUserRecord = {
    ...existing,
    role: nextRole,
    updatedAt: Date.now(),
  };
  await localDb.users.put(updated);
  return toSafeAccount(updated);
}

export async function listDiscoverableUsers(): Promise<UserAccount[]> {
  await ensureDefaultAdminAccount();
  const map = new Map<string, UserAccount>();

  const localUsers = await localDb.users.toArray();
  for (const u of localUsers) {
    map.set(u.id, toSafeAccount(u));
  }

  const client = getSupabaseClient();
  if (client) {
    try {
      const publicRes = await client.from('nv_public_profiles').select('*').limit(40);
      if (!publicRes.error && Array.isArray(publicRes.data)) {
        for (const row of publicRes.data as Array<Omit<SupabaseProfileRow, 'email'>>) {
          map.set(
            row.id,
            profileRowToAccount({
              ...row,
              email: '',
            }),
          );
        }
      } else {
        const { data } = await client
          .from('nv_profiles')
          .select('id, display_name, handle, avatar_color, bio, created_at, updated_at')
          .limit(40);
        if (Array.isArray(data)) {
          for (const row of data as Array<Omit<SupabaseProfileRow, 'email'>>) {
            map.set(
              row.id,
              profileRowToAccount({
                ...row,
                email: '',
              }),
            );
          }
        }
      }
    } catch {
      // offline/unconfigured fallback uses local accounts
    }
  }

  return Array.from(map.values()).sort((a, b) => a.displayName.localeCompare(b.displayName));
}

import {
  DRIVE_PROVIDER_IDS,
  type CloudDriveAdapter,
  type CloudSyncSnapshot,
  type DriveCredentials,
  type DriveProviderId,
  type WpsConnectionMode,
} from '../../types/cloud';
import type { BoardData, EdgeData, GroupData, NodeData } from '../../types/graph';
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
} from '../localDb';
import { dropboxProvider } from './dropboxProvider';
import { googleDriveProvider } from './googleDriveProvider';
import {
  generateCodeChallenge,
  generateCodeVerifier,
  generateOAuthState,
  getOAuthRedirectUri,
  openOAuthPopup,
  savePendingOAuthSession,
  type OAuthCallbackPayload,
  type PendingOAuthSession,
} from './oauthPkce';
import { oneDriveProvider } from './oneDriveProvider';
import { wpsDriveProvider } from './wpsDriveProvider';

const DRIVES_STORAGE_KEY = 'nodeverse_cloud_drives_v1';
const DEVICE_ID_STORAGE_KEY = 'nodeverse_device_id';
const TOMBSTONE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const ADAPTERS: Record<DriveProviderId, CloudDriveAdapter> = {
  google_drive: googleDriveProvider,
  onedrive: oneDriveProvider,
  wps_drive: wpsDriveProvider,
  dropbox: dropboxProvider,
};

export function getDriveAdapter(id: DriveProviderId): CloudDriveAdapter {
  return ADAPTERS[id];
}

function getEnvDefaultClientId(id: DriveProviderId): string {
  const env = import.meta.env as Record<string, string | undefined>;
  switch (id) {
    case 'google_drive':
      return env.VITE_GOOGLE_CLIENT_ID ?? '';
    case 'onedrive':
      return env.VITE_ONEDRIVE_CLIENT_ID ?? '';
    case 'dropbox':
      return env.VITE_DROPBOX_CLIENT_ID ?? '';
    case 'wps_drive':
      return env.VITE_WPS_APP_ID ?? '';
  }
}

export function createEmptyDriveCredentials(id: DriveProviderId): DriveCredentials {
  return {
    clientId: getEnvDefaultClientId(id),
    accessToken: '',
    autoSync: true,
    ...(id === 'wps_drive' ? { wpsMode: 'openapi' as WpsConnectionMode } : {}),
  };
}

export function loadAllDriveConfigs(): Record<DriveProviderId, DriveCredentials> {
  const result: Record<DriveProviderId, DriveCredentials> = {
    google_drive: createEmptyDriveCredentials('google_drive'),
    onedrive: createEmptyDriveCredentials('onedrive'),
    wps_drive: createEmptyDriveCredentials('wps_drive'),
    dropbox: createEmptyDriveCredentials('dropbox'),
  };

  try {
    const raw = localStorage.getItem(DRIVES_STORAGE_KEY);
    if (!raw) return result;
    const parsed = JSON.parse(raw) as Partial<Record<DriveProviderId, Partial<DriveCredentials>>>;
    for (const id of DRIVE_PROVIDER_IDS) {
      const saved = parsed?.[id];
      if (!saved) continue;
      result[id] = {
        ...result[id],
        ...saved,
        clientId: saved.clientId || result[id].clientId,
        accessToken: saved.accessToken ?? '',
        autoSync: saved.autoSync ?? true,
      };
    }
  } catch {
    // ignore invalid JSON in localStorage
  }

  return result;
}

function persistDriveMap(map: Record<DriveProviderId, DriveCredentials>): void {
  try {
    localStorage.setItem(DRIVES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function saveDriveCredentials(
  id: DriveProviderId,
  creds: DriveCredentials,
): Record<DriveProviderId, DriveCredentials> {
  const all = loadAllDriveConfigs();
  all[id] = creds;
  persistDriveMap(all);
  return all;
}

export function clearDriveCredentials(
  id: DriveProviderId,
): Record<DriveProviderId, DriveCredentials> {
  const all = loadAllDriveConfigs();
  all[id] = {
    ...createEmptyDriveCredentials(id),
    clientId: all[id].clientId || getEnvDefaultClientId(id),
    endpointUrl: all[id].endpointUrl,
    wpsMode: all[id].wpsMode,
  };
  persistDriveMap(all);
  return all;
}

export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev-${crypto.randomUUID().slice(0, 8)}`
        : `dev-${Date.now().toString(36)}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'dev-local';
  }
}

/**
 * Pure Last-Write-Wins snapshot merge.
 * Keeps deleted tombstones for 30 days so deletions propagate to other devices,
 * and prunes tombstones older than 30 days.
 */
export function mergeSnapshotLWW(
  local: { boards?: BoardData[]; nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] },
  remote: { boards?: BoardData[]; nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } | null,
  now = Date.now(),
): {
  snapshotBoards: BoardData[];
  snapshotNodes: NodeData[];
  snapshotEdges: EdgeData[];
  snapshotGroups: GroupData[];
  activeBoards: BoardData[];
  activeNodes: NodeData[];
  activeEdges: EdgeData[];
  activeGroups: GroupData[];
  expiredBoardIds: string[];
  expiredNodeIds: string[];
  expiredEdgeIds: string[];
  expiredGroupIds: string[];
  pushedCount: number;
  pulledCount: number;
} {
  const mergeCollection = <
    T extends { id: string; updatedAt: number; syncStatus?: 'synced' | 'dirty' | 'deleted' },
  >(
    localArr: T[],
    remoteArr: T[],
  ) => {
    const map = new Map<string, T>();
    let pushedCount = 0;
    let pulledCount = 0;

    for (const item of localArr) {
      if (item.syncStatus === 'dirty') pushedCount += 1;
      map.set(item.id, item.syncStatus === 'deleted' ? item : { ...item, syncStatus: 'synced' });
    }

    for (const r of remoteArr) {
      const existing = map.get(r.id);
      if (!existing || r.updatedAt > existing.updatedAt) {
        pulledCount += 1;
        map.set(r.id, {
          ...r,
          syncStatus: r.syncStatus === 'deleted' ? 'deleted' : 'synced',
        });
      } else if (existing.updatedAt > r.updatedAt) {
        pushedCount += 1;
      }
    }

    const snapshotList: T[] = [];
    const activeList: T[] = [];
    const expiredIds: string[] = [];

    for (const item of map.values()) {
      if (item.syncStatus === 'deleted') {
        if (now - item.updatedAt > TOMBSTONE_TTL_MS) {
          expiredIds.push(item.id);
        } else {
          snapshotList.push(item);
        }
      } else {
        snapshotList.push(item);
        activeList.push(item);
      }
    }

    return { snapshotList, activeList, expiredIds, pushedCount, pulledCount };
  };

  const remoteSafe = remote ?? { boards: [], nodes: [], edges: [], groups: [] };
  const mergedBoards = mergeCollection(local.boards ?? [], remoteSafe.boards ?? []);
  const mergedGroups = mergeCollection(local.groups, remoteSafe.groups);
  const mergedNodes = mergeCollection(local.nodes, remoteSafe.nodes);
  const mergedEdges = mergeCollection(local.edges, remoteSafe.edges);

  return {
    snapshotBoards: mergedBoards.snapshotList,
    snapshotNodes: mergedNodes.snapshotList,
    snapshotEdges: mergedEdges.snapshotList,
    snapshotGroups: mergedGroups.snapshotList,
    activeBoards: mergedBoards.activeList,
    activeNodes: mergedNodes.activeList,
    activeEdges: mergedEdges.activeList,
    activeGroups: mergedGroups.activeList,
    expiredBoardIds: mergedBoards.expiredIds,
    expiredNodeIds: mergedNodes.expiredIds,
    expiredEdgeIds: mergedEdges.expiredIds,
    expiredGroupIds: mergedGroups.expiredIds,
    pushedCount:
      mergedBoards.pushedCount +
      mergedGroups.pushedCount +
      mergedNodes.pushedCount +
      mergedEdges.pushedCount,
    pulledCount:
      mergedBoards.pulledCount +
      mergedGroups.pulledCount +
      mergedNodes.pulledCount +
      mergedEdges.pulledCount,
  };
}

export async function finalizeOAuthCallback(
  callback: OAuthCallbackPayload,
  pending: PendingOAuthSession,
): Promise<DriveCredentials> {
  if (callback.error) {
    throw new Error(callback.error);
  }
  const adapter = getDriveAdapter(pending.provider);
  let accessToken = callback.accessToken ?? '';
  let refreshToken: string | undefined;
  let expiresIn = callback.expiresIn;

  if (!accessToken && callback.code && adapter.exchangeCode) {
    const exchanged = await adapter.exchangeCode({
      clientId: pending.clientId,
      code: callback.code,
      redirectUri: pending.redirectUri,
      codeVerifier: pending.codeVerifier,
      endpointUrl: pending.endpointUrl,
    });
    accessToken = exchanged.accessToken;
    refreshToken = exchanged.refreshToken;
    expiresIn = exchanged.expiresIn;
  }

  if (!accessToken) {
    throw new Error('Không nhận được Access Token từ nhà cung cấp OAuth.');
  }

  const existing = loadAllDriveConfigs()[pending.provider];
  const draftCreds: DriveCredentials = {
    ...existing,
    clientId: pending.clientId,
    accessToken,
    refreshToken: refreshToken ?? existing.refreshToken,
    expiresAt: expiresIn ? Date.now() + expiresIn * 1000 : undefined,
    endpointUrl: pending.endpointUrl ?? existing.endpointUrl,
    autoSync: existing.autoSync ?? true,
  };

  const account = await adapter.fetchAccountInfo(draftCreds);
  const finalized: DriveCredentials = {
    ...draftCreds,
    accountName: account.name ?? draftCreds.accountName,
    accountEmail: account.email ?? draftCreds.accountEmail,
  };

  saveDriveCredentials(pending.provider, finalized);
  return finalized;
}

export async function connectDriveWithOAuth(
  providerId: DriveProviderId,
  clientId: string,
  options?: { endpointUrl?: string; wpsMode?: WpsConnectionMode },
): Promise<DriveCredentials> {
  const trimmedClientId = clientId.trim();
  if (!trimmedClientId) {
    throw new Error('Vui lòng nhập Client ID / App ID trước khi kết nối.');
  }

  const adapter = getDriveAdapter(providerId);
  const state = generateOAuthState();
  const codeVerifier = generateCodeVerifier();
  const codeChallenge = await generateCodeChallenge(codeVerifier);
  const redirectUri = getOAuthRedirectUri();

  const existing = loadAllDriveConfigs()[providerId];
  saveDriveCredentials(providerId, {
    ...existing,
    clientId: trimmedClientId,
    endpointUrl: options?.endpointUrl ?? existing.endpointUrl,
    wpsMode: options?.wpsMode ?? existing.wpsMode,
  });

  const pendingSession: PendingOAuthSession = {
    provider: providerId,
    state,
    codeVerifier,
    clientId: trimmedClientId,
    redirectUri,
    endpointUrl: options?.endpointUrl ?? existing.endpointUrl,
    createdAt: Date.now(),
  };
  savePendingOAuthSession(pendingSession);

  const authUrl = adapter.getAuthorizationUrl({
    clientId: trimmedClientId,
    redirectUri,
    state,
    codeChallenge,
    endpointUrl: options?.endpointUrl ?? existing.endpointUrl,
  });

  const callback = await openOAuthPopup(authUrl, state, providerId);
  return finalizeOAuthCallback(callback, pendingSession);
}

export async function syncWithCloudDrive(providerId: DriveProviderId): Promise<{
  pushed: number;
  pulled: number;
  updatedCreds: DriveCredentials;
  merged: { boards: BoardData[]; nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] };
}> {
  const adapter = getDriveAdapter(providerId);
  let creds = loadAllDriveConfigs()[providerId];
  if (!creds.accessToken) {
    throw new Error('Chưa kết nối tài khoản Cloud Drive.');
  }

  // Refresh OAuth token automatically when within 60s of expiry
  if (
    creds.expiresAt &&
    Date.now() > creds.expiresAt - 60_000 &&
    creds.refreshToken &&
    creds.clientId &&
    adapter.refreshToken
  ) {
    const refreshed = await adapter.refreshToken({
      clientId: creds.clientId,
      refreshToken: creds.refreshToken,
      endpointUrl: creds.endpointUrl,
    });
    creds = {
      ...creds,
      accessToken: refreshed.accessToken,
      refreshToken: refreshed.refreshToken ?? creds.refreshToken,
      expiresAt: refreshed.expiresIn ? Date.now() + refreshed.expiresIn * 1000 : creds.expiresAt,
    };
    saveDriveCredentials(providerId, creds);
  }

  const downloaded = await adapter.downloadSnapshot(creds);
  const local = await loadAllLocalRecords();
  const merged = mergeSnapshotLWW(local, downloaded.snapshot);

  const nextSnapshot: CloudSyncSnapshot = {
    version: 1,
    app: 'nodeverse',
    syncedAt: Date.now(),
    deviceId: getOrCreateDeviceId(),
    boards: merged.snapshotBoards,
    nodes: merged.snapshotNodes,
    edges: merged.snapshotEdges,
    groups: merged.snapshotGroups,
  };

  const uploaded = await adapter.uploadSnapshot(
    creds,
    nextSnapshot,
    downloaded.fileId ?? creds.remoteFileId,
  );

  const updatedCreds: DriveCredentials = {
    ...creds,
    remoteFileId: uploaded.fileId ?? downloaded.fileId ?? creds.remoteFileId,
  };
  saveDriveCredentials(providerId, updatedCreds);

  await Promise.all([
    upsertBoardsLocal(merged.snapshotBoards),
    upsertGroupsLocal(merged.snapshotGroups),
    upsertNodesLocal(merged.snapshotNodes),
    upsertEdgesLocal(merged.snapshotEdges),
    deleteBoardsLocal(merged.expiredBoardIds),
    deleteGroupsLocal(merged.expiredGroupIds),
    deleteNodesLocal(merged.expiredNodeIds),
    deleteEdgesLocal(merged.expiredEdgeIds),
  ]);

  return {
    pushed: merged.pushedCount,
    pulled: merged.pulledCount,
    updatedCreds,
    merged: {
      boards: merged.snapshotBoards,
      nodes: merged.snapshotNodes,
      edges: merged.snapshotEdges,
      groups: merged.snapshotGroups,
    },
  };
}

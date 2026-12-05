import type { BoardData, EdgeData, GroupData, NodeData, SyncState } from './graph';

export type DriveProviderId = 'google_drive' | 'onedrive' | 'wps_drive' | 'dropbox';
export type CloudProviderId = DriveProviderId | 'supabase';
export type WpsConnectionMode = 'openapi' | 'webdav';

export const DRIVE_PROVIDER_IDS: readonly DriveProviderId[] = [
  'google_drive',
  'onedrive',
  'wps_drive',
  'dropbox',
] as const;

export const CLOUD_SYNC_FILE_NAME = 'nodeverse-sync.json';

export interface DriveCredentials {
  clientId: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt?: number;
  accountName?: string;
  accountEmail?: string;
  remoteFileId?: string;
  endpointUrl?: string;
  wpsMode?: WpsConnectionMode;
  autoSync: boolean;
}

export interface DriveRuntimeStatus {
  syncState: SyncState;
  lastSyncedAt: number | null;
  lastSummary: string | null;
  lastError: string | null;
}

export interface CloudSyncSnapshot {
  version: 1;
  app: 'nodeverse';
  syncedAt: number;
  deviceId: string;
  boards?: BoardData[];
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}

export interface OAuthTokenResult {
  accessToken: string;
  refreshToken?: string;
  expiresIn?: number;
}

export interface CloudDriveAdapter {
  id: DriveProviderId;
  fileName: string;
  getAuthorizationUrl: (params: {
    clientId: string;
    redirectUri: string;
    state: string;
    codeChallenge: string;
    endpointUrl?: string;
  }) => string;
  exchangeCode?: (params: {
    clientId: string;
    code: string;
    redirectUri: string;
    codeVerifier: string;
    endpointUrl?: string;
  }) => Promise<OAuthTokenResult>;
  refreshToken?: (params: {
    clientId: string;
    refreshToken: string;
    endpointUrl?: string;
  }) => Promise<OAuthTokenResult>;
  fetchAccountInfo: (creds: DriveCredentials) => Promise<{ name?: string; email?: string }>;
  downloadSnapshot: (
    creds: DriveCredentials,
  ) => Promise<{ snapshot: CloudSyncSnapshot | null; fileId?: string }>;
  uploadSnapshot: (
    creds: DriveCredentials,
    snapshot: CloudSyncSnapshot,
    existingFileId?: string,
  ) => Promise<{ fileId?: string }>;
}

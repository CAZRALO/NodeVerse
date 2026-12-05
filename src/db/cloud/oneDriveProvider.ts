import {
  CLOUD_SYNC_FILE_NAME,
  type CloudDriveAdapter,
  type CloudSyncSnapshot,
  type DriveCredentials,
} from '../../types/cloud';
import { extractHttpError, parseCloudSnapshotText } from './snapshotParser';

const MS_AUTH_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize';
const MS_TOKEN_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/token';
const MS_GRAPH_ME = 'https://graph.microsoft.com/v1.0/me';
const MS_APP_FILE_URL = `https://graph.microsoft.com/v1.0/me/drive/special/approot:/${CLOUD_SYNC_FILE_NAME}:/content`;

const MS_SCOPES = 'Files.ReadWrite.AppFolder offline_access User.Read';

export const oneDriveProvider: CloudDriveAdapter = {
  id: 'onedrive',
  fileName: CLOUD_SYNC_FILE_NAME,

  getAuthorizationUrl: ({ clientId, redirectUri, state, codeChallenge }) => {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      response_mode: 'query',
      scope: MS_SCOPES,
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    return `${MS_AUTH_URL}?${params.toString()}`;
  },

  exchangeCode: async ({ clientId, code, redirectUri, codeVerifier }) => {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
      scope: MS_SCOPES,
    });
    const res = await fetch(MS_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) throw await extractHttpError(res, 'OneDrive OAuth');
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
    };
  },

  refreshToken: async ({ clientId, refreshToken }) => {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
      scope: MS_SCOPES,
    });
    const res = await fetch(MS_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) throw await extractHttpError(res, 'OneDrive Refresh');
    const data = (await res.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };
    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token ?? refreshToken,
      expiresIn: data.expires_in,
    };
  },

  fetchAccountInfo: async (creds: DriveCredentials) => {
    const res = await fetch(MS_GRAPH_ME, {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      displayName?: string;
      mail?: string;
      userPrincipalName?: string;
    };
    return {
      name: data.displayName,
      email: data.mail || data.userPrincipalName,
    };
  },

  downloadSnapshot: async (creds: DriveCredentials) => {
    const res = await fetch(MS_APP_FILE_URL, {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
    });
    if (res.status === 404) return { snapshot: null };
    if (!res.ok) throw await extractHttpError(res, 'OneDrive');
    const text = await res.text();
    return { snapshot: parseCloudSnapshotText(text) };
  },

  uploadSnapshot: async (creds: DriveCredentials, snapshot: CloudSyncSnapshot) => {
    const res = await fetch(MS_APP_FILE_URL, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(snapshot),
    });
    if (!res.ok) throw await extractHttpError(res, 'OneDrive');
    const data = (await res.json()) as { id?: string };
    return { fileId: data.id };
  },
};

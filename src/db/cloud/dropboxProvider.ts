import {
  CLOUD_SYNC_FILE_NAME,
  type CloudDriveAdapter,
  type CloudSyncSnapshot,
  type DriveCredentials,
} from '../../types/cloud';
import { extractHttpError, parseCloudSnapshotText } from './snapshotParser';

const DROPBOX_AUTH_URL = 'https://www.dropbox.com/oauth2/authorize';
const DROPBOX_TOKEN_URL = 'https://api.dropboxapi.com/oauth2/token';
const DROPBOX_ACCOUNT_URL = 'https://api.dropboxapi.com/2/users/get_current_account';
const DROPBOX_DOWNLOAD_URL = 'https://content.dropboxapi.com/2/files/download';
const DROPBOX_UPLOAD_URL = 'https://content.dropboxapi.com/2/files/upload';

const DROPBOX_PATH = `/${CLOUD_SYNC_FILE_NAME}`;

export const dropboxProvider: CloudDriveAdapter = {
  id: 'dropbox',
  fileName: CLOUD_SYNC_FILE_NAME,

  getAuthorizationUrl: ({ clientId, redirectUri, state, codeChallenge }) => {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      token_access_type: 'offline',
      state,
    });
    return `${DROPBOX_AUTH_URL}?${params.toString()}`;
  },

  exchangeCode: async ({ clientId, code, redirectUri, codeVerifier }) => {
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
    const res = await fetch(DROPBOX_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) throw await extractHttpError(res, 'Dropbox OAuth');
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
    });
    const res = await fetch(DROPBOX_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) throw await extractHttpError(res, 'Dropbox Refresh');
    const data = (await res.json()) as {
      access_token: string;
      expires_in?: number;
    };
    return {
      accessToken: data.access_token,
      refreshToken,
      expiresIn: data.expires_in,
    };
  },

  fetchAccountInfo: async (creds: DriveCredentials) => {
    const res = await fetch(DROPBOX_ACCOUNT_URL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.accessToken}` },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      name?: { display_name?: string };
      email?: string;
    };
    return {
      name: data.name?.display_name,
      email: data.email,
    };
  },

  downloadSnapshot: async (creds: DriveCredentials) => {
    const res = await fetch(DROPBOX_DOWNLOAD_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Dropbox-API-Arg': JSON.stringify({ path: DROPBOX_PATH }),
      },
    });
    if (res.status === 409) {
      const errText = await res.text();
      if (errText.includes('not_found')) {
        return { snapshot: null };
      }
      throw new Error(`Dropbox (409): ${errText.slice(0, 180)}`);
    }
    if (!res.ok) throw await extractHttpError(res, 'Dropbox');
    const text = await res.text();
    return { snapshot: parseCloudSnapshotText(text) };
  },

  uploadSnapshot: async (creds: DriveCredentials, snapshot: CloudSyncSnapshot) => {
    const res = await fetch(DROPBOX_UPLOAD_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': 'application/octet-stream',
        'Dropbox-API-Arg': JSON.stringify({
          path: DROPBOX_PATH,
          mode: 'overwrite',
          mute: true,
        }),
      },
      body: JSON.stringify(snapshot),
    });
    if (!res.ok) throw await extractHttpError(res, 'Dropbox');
    const data = (await res.json()) as { id?: string };
    return { fileId: data.id };
  },
};

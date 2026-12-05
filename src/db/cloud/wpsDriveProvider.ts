import {
  CLOUD_SYNC_FILE_NAME,
  type CloudDriveAdapter,
  type CloudSyncSnapshot,
  type DriveCredentials,
} from '../../types/cloud';
import { isValidHttpsOrLocalUrl } from '../../utils/validation';
import { extractHttpError, parseCloudSnapshotText } from './snapshotParser';

const DEFAULT_WPS_API_BASE = 'https://openapi.wps.cn';
const WPS_AUTH_URL = 'https://open.wps.cn/oauthapi/v2/authorize';

function resolveWpsBase(endpointUrl?: string): string {
  const raw = (endpointUrl ?? '').trim().replace(/\/+$/, '');
  if (!raw) return DEFAULT_WPS_API_BASE;
  if (!isValidHttpsOrLocalUrl(raw)) {
    throw new Error('WPS Drive Endpoint URL phải sử dụng HTTPS (hoặc http://localhost).');
  }
  return raw;
}

async function findWpsOpenApiFileId(
  base: string,
  accessToken: string,
): Promise<string | undefined> {
  const url = `${base}/v7/drives/me/files/search?name=${encodeURIComponent(CLOUD_SYNC_FILE_NAME)}&page_size=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404) return undefined;
  if (!res.ok) throw await extractHttpError(res, 'WPS Drive');
  const data = (await res.json()) as {
    data?: { items?: Array<{ id?: string }> };
    items?: Array<{ id?: string }>;
  };
  return data.data?.items?.[0]?.id ?? data.items?.[0]?.id;
}

export const wpsDriveProvider: CloudDriveAdapter = {
  id: 'wps_drive',
  fileName: CLOUD_SYNC_FILE_NAME,

  getAuthorizationUrl: ({ clientId, redirectUri, state, codeChallenge }) => {
    const params = new URLSearchParams({
      app_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'kso.file_readwrite.all',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
    });
    return `${WPS_AUTH_URL}?${params.toString()}`;
  },

  exchangeCode: async ({ clientId, code, redirectUri, codeVerifier, endpointUrl }) => {
    const base = resolveWpsBase(endpointUrl);
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier,
    });
    const res = await fetch(`${base}/oauthapi/v2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) throw await extractHttpError(res, 'WPS Drive OAuth');
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      data?: { access_token?: string; refresh_token?: string; expires_in?: number };
    };
    const token = data.access_token ?? data.data?.access_token;
    if (!token) {
      throw new Error('WPS Drive OAuth không trả về access_token.');
    }
    return {
      accessToken: token,
      refreshToken: data.refresh_token ?? data.data?.refresh_token,
      expiresIn: data.expires_in ?? data.data?.expires_in,
    };
  },

  refreshToken: async ({ clientId, refreshToken, endpointUrl }) => {
    const base = resolveWpsBase(endpointUrl);
    const body = new URLSearchParams({
      client_id: clientId,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    });
    const res = await fetch(`${base}/oauthapi/v2/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });
    if (!res.ok) throw await extractHttpError(res, 'WPS Drive Refresh');
    const data = (await res.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      data?: { access_token?: string; refresh_token?: string; expires_in?: number };
    };
    const token = data.access_token ?? data.data?.access_token;
    if (!token) {
      throw new Error('WPS Drive không trả về access_token mới.');
    }
    return {
      accessToken: token,
      refreshToken: data.refresh_token ?? data.data?.refresh_token ?? refreshToken,
      expiresIn: data.expires_in ?? data.data?.expires_in,
    };
  },

  fetchAccountInfo: async (creds: DriveCredentials) => {
    if (creds.wpsMode === 'webdav') {
      return { name: 'WPS WebDAV' };
    }
    try {
      const base = resolveWpsBase(creds.endpointUrl);
      const res = await fetch(`${base}/v7/users/current`, {
        headers: { Authorization: `Bearer ${creds.accessToken}` },
      });
      if (!res.ok) return {};
      const data = (await res.json()) as {
        name?: string;
        nick_name?: string;
        email?: string;
        data?: { name?: string; nick_name?: string; email?: string };
      };
      return {
        name: data.name ?? data.nick_name ?? data.data?.name ?? data.data?.nick_name,
        email: data.email ?? data.data?.email,
      };
    } catch {
      return {};
    }
  },

  downloadSnapshot: async (creds: DriveCredentials) => {
    const base = resolveWpsBase(creds.endpointUrl);

    if (creds.wpsMode === 'webdav') {
      const res = await fetch(`${base}/${CLOUD_SYNC_FILE_NAME}`, {
        headers: { Authorization: `Bearer ${creds.accessToken}` },
      });
      if (res.status === 404) return { snapshot: null };
      if (!res.ok) throw await extractHttpError(res, 'WPS WebDAV');
      const text = await res.text();
      return { snapshot: parseCloudSnapshotText(text) };
    }

    const fileId = creds.remoteFileId || (await findWpsOpenApiFileId(base, creds.accessToken));
    if (!fileId) return { snapshot: null };

    const metaRes = await fetch(`${base}/v7/drives/me/files/${encodeURIComponent(fileId)}/download`, {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
    });
    if (metaRes.status === 404) return { snapshot: null };
    if (!metaRes.ok) throw await extractHttpError(metaRes, 'WPS Drive');

    const metaData = (await metaRes.json()) as { url?: string; data?: { url?: string } };
    const downloadUrl = metaData.url ?? metaData.data?.url;
    if (!downloadUrl) return { snapshot: null, fileId };

    const fileRes = await fetch(downloadUrl);
    if (fileRes.status === 404) return { snapshot: null, fileId };
    if (!fileRes.ok) throw await extractHttpError(fileRes, 'WPS Drive');
    const text = await fileRes.text();
    return { snapshot: parseCloudSnapshotText(text), fileId };
  },

  uploadSnapshot: async (
    creds: DriveCredentials,
    snapshot: CloudSyncSnapshot,
    existingFileId?: string,
  ) => {
    const base = resolveWpsBase(creds.endpointUrl);
    const payload = JSON.stringify(snapshot);

    if (creds.wpsMode === 'webdav') {
      const res = await fetch(`${base}/${CLOUD_SYNC_FILE_NAME}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${creds.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: payload,
      });
      if (!res.ok) throw await extractHttpError(res, 'WPS WebDAV');
      return {};
    }

    const targetFileId =
      existingFileId || creds.remoteFileId || (await findWpsOpenApiFileId(base, creds.accessToken));

    const reqRes = await fetch(`${base}/v7/drives/me/files/upload_url`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: CLOUD_SYNC_FILE_NAME,
        file_id: targetFileId,
        size: payload.length,
        on_name_conflict: 'overwrite',
      }),
    });
    if (!reqRes.ok) throw await extractHttpError(reqRes, 'WPS Drive');
    const reqData = (await reqRes.json()) as {
      upload_url?: string;
      file_id?: string;
      data?: { upload_url?: string; file_id?: string };
    };
    const uploadUrl = reqData.upload_url ?? reqData.data?.upload_url;
    const nextFileId = reqData.file_id ?? reqData.data?.file_id ?? targetFileId;

    if (!uploadUrl) {
      throw new Error('WPS Drive không trả về upload_url.');
    }

    const putRes = await fetch(uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
    });
    if (!putRes.ok) throw await extractHttpError(putRes, 'WPS Drive');

    return { fileId: nextFileId };
  },
};

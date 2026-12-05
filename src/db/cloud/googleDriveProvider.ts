import {
  CLOUD_SYNC_FILE_NAME,
  type CloudDriveAdapter,
  type CloudSyncSnapshot,
  type DriveCredentials,
} from '../../types/cloud';
import { extractHttpError, parseCloudSnapshotText } from './snapshotParser';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';
const GOOGLE_FILES_URL = 'https://www.googleapis.com/drive/v3/files';
const GOOGLE_UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files';

async function findRemoteFileId(accessToken: string): Promise<string | undefined> {
  const query = `name='${CLOUD_SYNC_FILE_NAME}' and trashed=false`;
  const url = `${GOOGLE_FILES_URL}?q=${encodeURIComponent(query)}&spaces=drive&fields=files(id,name,modifiedTime)&pageSize=1`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw await extractHttpError(res, 'Google Drive');
  const data = (await res.json()) as { files?: Array<{ id: string }> };
  return data.files?.[0]?.id;
}

export const googleDriveProvider: CloudDriveAdapter = {
  id: 'google_drive',
  fileName: CLOUD_SYNC_FILE_NAME,

  getAuthorizationUrl: ({ clientId, redirectUri, state }) => {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'token',
      state,
      include_granted_scopes: 'true',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
      ].join(' '),
    });
    return `${GOOGLE_AUTH_URL}?${params.toString()}`;
  },

  fetchAccountInfo: async (creds: DriveCredentials) => {
    const res = await fetch(GOOGLE_USERINFO_URL, {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
    });
    if (!res.ok) return {};
    const data = (await res.json()) as { name?: string; email?: string };
    return { name: data.name, email: data.email };
  },

  downloadSnapshot: async (creds: DriveCredentials) => {
    const fileId = creds.remoteFileId || (await findRemoteFileId(creds.accessToken));
    if (!fileId) return { snapshot: null };

    const res = await fetch(`${GOOGLE_FILES_URL}/${encodeURIComponent(fileId)}?alt=media`, {
      headers: { Authorization: `Bearer ${creds.accessToken}` },
    });
    if (res.status === 404) return { snapshot: null };
    if (!res.ok) throw await extractHttpError(res, 'Google Drive');

    const text = await res.text();
    return { snapshot: parseCloudSnapshotText(text), fileId };
  },

  uploadSnapshot: async (
    creds: DriveCredentials,
    snapshot: CloudSyncSnapshot,
    existingFileId?: string,
  ) => {
    const targetFileId =
      existingFileId || creds.remoteFileId || (await findRemoteFileId(creds.accessToken));

    const boundary = `nodeverse_boundary_${Date.now().toString(36)}`;
    const metadata = JSON.stringify({
      name: CLOUD_SYNC_FILE_NAME,
      mimeType: 'application/json',
    });
    const body =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${metadata}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(snapshot)}\r\n` +
      `--${boundary}--`;

    const endpoint = targetFileId
      ? `${GOOGLE_UPLOAD_URL}/${encodeURIComponent(targetFileId)}?uploadType=multipart`
      : `${GOOGLE_UPLOAD_URL}?uploadType=multipart`;

    const res = await fetch(endpoint, {
      method: targetFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${creds.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    });
    if (!res.ok) throw await extractHttpError(res, 'Google Drive');
    const data = (await res.json()) as { id?: string };
    return { fileId: data.id ?? targetFileId };
  },
};

import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudSyncSnapshot, DriveCredentials } from '../../../types/cloud';
import type { NodeData } from '../../../types/graph';
import { localDb } from '../../localDb';
import { mergeSnapshotLWW } from '../cloudDriveSync';
import { dropboxProvider } from '../dropboxProvider';
import { googleDriveProvider } from '../googleDriveProvider';
import { generateCodeChallenge, generateCodeVerifier } from '../oauthPkce';
import { oneDriveProvider } from '../oneDriveProvider';
import { wpsDriveProvider } from '../wpsDriveProvider';

const storageMap = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => storageMap.set(k, v),
    removeItem: (k: string) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  },
  configurable: true,
});

Object.defineProperty(globalThis, 'navigator', {
  value: { onLine: true },
  configurable: true,
});

const makeNode = (id: string, title: string, updatedAt: number, syncStatus: NodeData['syncStatus'] = 'synced'): NodeData => ({
  id,
  title,
  color: '#38BDF8',
  tags: [],
  groupId: null,
  position2D: { x: 10, y: 20 },
  createdAt: 100,
  updatedAt,
  syncStatus,
});

const sampleSnapshot: CloudSyncSnapshot = {
  version: 1,
  app: 'nodeverse',
  syncedAt: 1000,
  deviceId: 'dev-test',
  nodes: [makeNode('n-cloud', 'Cloud Node', 500, 'synced')],
  edges: [],
  groups: [],
};

describe('Multi-Cloud Drive Providers & LWW Snapshot Merge', () => {
  beforeEach(async () => {
    storageMap.clear();
    vi.restoreAllMocks();
    await localDb.transaction(
      'rw',
      localDb.nodes,
      localDb.edges,
      localDb.groups,
      localDb.meta,
      async () => {
        await Promise.all([
          localDb.nodes.clear(),
          localDb.edges.clear(),
          localDb.groups.clear(),
          localDb.meta.clear(),
        ]);
      },
    );
  });

  it('generates valid S256 PKCE code_verifier and code_challenge', async () => {
    const verifier = generateCodeVerifier(64);
    const challenge = await generateCodeChallenge(verifier);
    expect(verifier).toHaveLength(64);
    expect(challenge).toMatch(/^[A-Za-z0-9\-_]+$/);
    expect(challenge).not.toBe(verifier);
  });

  it('merges local and remote snapshots with LWW and prunes 30-day expired tombstones', () => {
    const now = 100_000_000_000;
    const thirtyOneDays = 31 * 24 * 60 * 60 * 1000;
    const twoDays = 2 * 24 * 60 * 60 * 1000;

    const merged = mergeSnapshotLWW(
      {
        nodes: [
          makeNode('n1', 'Local Newer', now - 100, 'dirty'),
          makeNode('n-expired', 'Old Tombstone', now - thirtyOneDays, 'deleted'),
          makeNode('n-recent-del', 'Recent Tombstone', now - twoDays, 'deleted'),
        ],
        edges: [],
        groups: [],
      },
      {
        nodes: [
          makeNode('n1', 'Remote Older', now - 500, 'synced'),
          makeNode('n2', 'Remote Added', now - 50, 'synced'),
        ],
        edges: [],
        groups: [],
      },
      now,
    );

    expect(merged.activeNodes.map((n) => n.id).sort()).toEqual(['n1', 'n2']);
    expect(merged.activeNodes.find((n) => n.id === 'n1')?.title).toBe('Local Newer');
    expect(merged.snapshotNodes.some((n) => n.id === 'n-recent-del')).toBe(true);
    expect(merged.snapshotNodes.some((n) => n.id === 'n-expired')).toBe(false);
    expect(merged.expiredNodeIds).toEqual(['n-expired']);
  });

  it('supports Google Drive authorize URL, download, and multipart upload', async () => {
    const authUrl = googleDriveProvider.getAuthorizationUrl({
      clientId: 'g-client',
      redirectUri: 'http://localhost:5173/',
      state: 'st1',
      codeChallenge: 'cc1',
    });
    expect(authUrl).toContain('accounts.google.com/o/oauth2/v2/auth');
    expect(authUrl).toContain('drive.file');

    const fetchMock = vi.fn()
      // 1) search file
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ files: [{ id: 'gfile-1' }] }), { status: 200 }),
      )
      // 2) download media
      .mockResolvedValueOnce(
        new Response(JSON.stringify(sampleSnapshot), { status: 200 }),
      )
      // 3) multipart PATCH upload
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'gfile-1' }), { status: 200 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    const creds: DriveCredentials = { clientId: 'g-client', accessToken: 'tok-g', autoSync: true };
    const dl = await googleDriveProvider.downloadSnapshot(creds);
    expect(dl.fileId).toBe('gfile-1');
    expect(dl.snapshot?.nodes[0].id).toBe('n-cloud');

    const ul = await googleDriveProvider.uploadSnapshot(creds, sampleSnapshot, dl.fileId);
    expect(ul.fileId).toBe('gfile-1');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('supports OneDrive AppFolder 404 empty download and PUT upload', async () => {
    const authUrl = oneDriveProvider.getAuthorizationUrl({
      clientId: 'ms-client',
      redirectUri: 'http://localhost:5173/',
      state: 'st2',
      codeChallenge: 'cc2',
    });
    expect(authUrl).toContain('login.microsoftonline.com');
    expect(authUrl).toContain('Files.ReadWrite.AppFolder');

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'od-1' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const creds: DriveCredentials = { clientId: 'ms-client', accessToken: 'tok-ms', autoSync: true };
    const dl = await oneDriveProvider.downloadSnapshot(creds);
    expect(dl.snapshot).toBeNull();

    const ul = await oneDriveProvider.uploadSnapshot(creds, sampleSnapshot);
    expect(ul.fileId).toBe('od-1');
  });

  it('supports Dropbox 409 not_found handling and overwrite upload', async () => {
    const authUrl = dropboxProvider.getAuthorizationUrl({
      clientId: 'dbx-client',
      redirectUri: 'http://localhost:5173/',
      state: 'st3',
      codeChallenge: 'cc3',
    });
    expect(authUrl).toContain('dropbox.com/oauth2/authorize');

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('{"error_summary":"path/not_found/.."}', { status: 409 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'id:dbx-1' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const creds: DriveCredentials = { clientId: 'dbx-client', accessToken: 'tok-dbx', autoSync: true };
    const dl = await dropboxProvider.downloadSnapshot(creds);
    expect(dl.snapshot).toBeNull();

    const ul = await dropboxProvider.uploadSnapshot(creds, sampleSnapshot);
    expect(ul.fileId).toBe('id:dbx-1');
  });

  it('supports WPS Drive (OpenAPI + WebDAV) and blocks insecure HTTP endpoints', async () => {
    const authUrl = wpsDriveProvider.getAuthorizationUrl({
      clientId: 'wps-app',
      redirectUri: 'http://localhost:5173/',
      state: 'st4',
      codeChallenge: 'cc4',
    });
    expect(authUrl).toContain('open.wps.cn/oauthapi/v2/authorize');
    expect(authUrl).toContain('code_challenge=cc4');
    expect(authUrl).toContain('code_challenge_method=S256');

    await expect(
      wpsDriveProvider.downloadSnapshot({
        clientId: 'wps',
        accessToken: 'tok',
        wpsMode: 'webdav',
        endpointUrl: 'http://insecure.wps.example.com/dav',
        autoSync: true,
      }),
    ).rejects.toThrow();

    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(sampleSnapshot), { status: 200 }))
      .mockResolvedValueOnce(new Response('', { status: 201 }));
    vi.stubGlobal('fetch', fetchMock);

    const webdavCreds: DriveCredentials = {
      clientId: '',
      accessToken: 'tok-wps',
      wpsMode: 'webdav',
      endpointUrl: 'https://dav.wps.cn/nodeverse',
      autoSync: true,
    };
    const dl = await wpsDriveProvider.downloadSnapshot(webdavCreds);
    expect(dl.snapshot?.nodes[0].id).toBe('n-cloud');

    await wpsDriveProvider.uploadSnapshot(webdavCreds, sampleSnapshot);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('connects, syncs, toggles autoSync, and disconnects drives cleanly in useSyncStore', async () => {
    const fetchMock = vi.fn()
      // fetchAccountInfo
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ displayName: 'Alice', mail: 'alice@outlook.com' }), { status: 200 }),
      )
      // downloadSnapshot (404 initial)
      .mockResolvedValueOnce(new Response('', { status: 404 }))
      // uploadSnapshot
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 'od-file' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const { useSyncStore } = await import('../../../store/useSyncStore');
    await useSyncStore.getState().connectDriveToken('onedrive', 'token-abc');

    let state = useSyncStore.getState();
    expect(state.drives.onedrive.accessToken).toBe('token-abc');
    expect(state.drives.onedrive.accountEmail).toBe('alice@outlook.com');
    expect(state.driveStatuses.onedrive.syncState).toBe('synced');

    state.toggleDriveAutoSync('onedrive');
    expect(useSyncStore.getState().drives.onedrive.autoSync).toBe(false);

    state.disconnectDrive('onedrive');
    state = useSyncStore.getState();
    expect(state.drives.onedrive.accessToken).toBe('');
    expect(state.driveStatuses.onedrive.syncState).toBe('local');
  });
});

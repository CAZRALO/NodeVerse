import type { CloudSyncSnapshot } from '../../types/cloud';
import { parseAndValidateGraphJson } from '../../utils/exportImport';

export function parseCloudSnapshotText(rawText: string): CloudSyncSnapshot | null {
  if (!rawText || !rawText.trim()) return null;
  const parsedRes = parseAndValidateGraphJson(rawText);
  if (!parsedRes.ok) {
    throw new Error(parsedRes.error);
  }

  let syncedAt = Date.now();
  let deviceId = 'remote';
  try {
    const rawObj = JSON.parse(rawText) as { syncedAt?: unknown; deviceId?: unknown };
    if (typeof rawObj.syncedAt === 'number' && Number.isFinite(rawObj.syncedAt)) {
      syncedAt = rawObj.syncedAt;
    }
    if (typeof rawObj.deviceId === 'string' && rawObj.deviceId.trim()) {
      deviceId = rawObj.deviceId.trim();
    }
  } catch {
    // ignore
  }

  // Restore deleted flags if present on raw JSON records so tombstones propagate across devices
  const rawRecord = JSON.parse(rawText) as {
    nodes?: Array<{ id?: string; syncStatus?: string }>;
    edges?: Array<{ id?: string; syncStatus?: string }>;
    groups?: Array<{ id?: string; syncStatus?: string }>;
  };

  const deletedNodeIds = new Set(
    (rawRecord.nodes ?? []).filter((n) => n?.syncStatus === 'deleted' && n.id).map((n) => n.id!),
  );
  const deletedEdgeIds = new Set(
    (rawRecord.edges ?? []).filter((e) => e?.syncStatus === 'deleted' && e.id).map((e) => e.id!),
  );
  const deletedGroupIds = new Set(
    (rawRecord.groups ?? []).filter((g) => g?.syncStatus === 'deleted' && g.id).map((g) => g.id!),
  );

  return {
    version: 1,
    app: 'nodeverse',
    syncedAt,
    deviceId,
    nodes: parsedRes.payload.nodes.map((n) => ({
      ...n,
      syncStatus: deletedNodeIds.has(n.id) ? 'deleted' : 'synced',
    })),
    edges: parsedRes.payload.edges.map((e) => ({
      ...e,
      syncStatus: deletedEdgeIds.has(e.id) ? 'deleted' : 'synced',
    })),
    groups: parsedRes.payload.groups.map((g) => ({
      ...g,
      syncStatus: deletedGroupIds.has(g.id) ? 'deleted' : 'synced',
    })),
  };
}

export async function extractHttpError(res: Response, providerLabel: string): Promise<Error> {
  let detail = '';
  try {
    const text = await res.text();
    if (text) {
      try {
        const json = JSON.parse(text) as {
          error?: { message?: string } | string;
          error_description?: string;
          error_summary?: string;
          message?: string;
          msg?: string;
        };
        if (typeof json.error === 'string') {
          detail = json.error_description || json.error;
        } else if (json.error && typeof json.error === 'object' && json.error.message) {
          detail = json.error.message;
        } else {
          detail = json.error_summary || json.message || json.msg || text.slice(0, 180);
        }
      } catch {
        detail = text.slice(0, 180);
      }
    }
  } catch {
    // ignore body read error
  }
  return new Error(`${providerLabel} (${res.status}): ${detail || res.statusText || 'Request failed'}`);
}

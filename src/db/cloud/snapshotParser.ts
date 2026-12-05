import type { CloudSyncSnapshot } from '../../types/cloud';
import type { BoardData } from '../../types/graph';
import { parseAndValidateGraphJson } from '../../utils/exportImport';
import { sanitizeHexColor } from '../../utils/validation';

export function parseCloudSnapshotText(rawText: string): CloudSyncSnapshot | null {
  if (!rawText || !rawText.trim()) return null;
  const parsedRes = parseAndValidateGraphJson(rawText);
  if (!parsedRes.ok) {
    throw new Error(parsedRes.error);
  }

  let syncedAt = Date.now();
  let deviceId = 'remote';
  let rawBoards: Array<Partial<BoardData>> = [];
  try {
    const rawObj = JSON.parse(rawText) as {
      syncedAt?: unknown;
      deviceId?: unknown;
      boards?: unknown;
    };
    if (typeof rawObj.syncedAt === 'number' && Number.isFinite(rawObj.syncedAt)) {
      syncedAt = rawObj.syncedAt;
    }
    if (typeof rawObj.deviceId === 'string' && rawObj.deviceId.trim()) {
      deviceId = rawObj.deviceId.trim();
    }
    if (Array.isArray(rawObj.boards)) {
      rawBoards = rawObj.boards.filter((b): b is Partial<BoardData> =>
        Boolean(b && typeof b === 'object' && typeof (b as Partial<BoardData>).id === 'string'),
      );
    }
  } catch {
    // ignore
  }

  // Restore deleted flags if present on raw JSON records so tombstones propagate across devices
  const rawRecord = JSON.parse(rawText) as {
    boards?: Array<{ id?: string; syncStatus?: string }>;
    nodes?: Array<{ id?: string; syncStatus?: string }>;
    edges?: Array<{ id?: string; syncStatus?: string }>;
    groups?: Array<{ id?: string; syncStatus?: string }>;
  };

  const deletedBoardIds = new Set(
    (rawRecord.boards ?? []).filter((b) => b?.syncStatus === 'deleted' && b.id).map((b) => b.id!),
  );
  const deletedNodeIds = new Set(
    (rawRecord.nodes ?? []).filter((n) => n?.syncStatus === 'deleted' && n.id).map((n) => n.id!),
  );
  const deletedEdgeIds = new Set(
    (rawRecord.edges ?? []).filter((e) => e?.syncStatus === 'deleted' && e.id).map((e) => e.id!),
  );
  const deletedGroupIds = new Set(
    (rawRecord.groups ?? []).filter((g) => g?.syncStatus === 'deleted' && g.id).map((g) => g.id!),
  );

  const boards: BoardData[] = rawBoards.map((b, idx) => ({
    id: b.id!,
    name: typeof b.name === 'string' && b.name.trim() ? b.name.trim().slice(0, 80) : `Workspace ${idx + 1}`,
    description: typeof b.description === 'string' ? b.description : '',
    color: sanitizeHexColor(b.color, '#38BDF8'),
    icon: typeof b.icon === 'string' ? b.icon : undefined,
    createdAt: typeof b.createdAt === 'number' && Number.isFinite(b.createdAt) ? b.createdAt : syncedAt,
    updatedAt: typeof b.updatedAt === 'number' && Number.isFinite(b.updatedAt) ? b.updatedAt : syncedAt,
    syncStatus: deletedBoardIds.has(b.id!) ? 'deleted' : 'synced',
  }));

  return {
    version: 1,
    app: 'nodeverse',
    syncedAt,
    deviceId,
    boards: boards.length > 0 ? boards : undefined,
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

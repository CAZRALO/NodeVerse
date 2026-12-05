import Dexie, { type Table } from 'dexie';
import type {
  ForumComment,
  ForumPost,
  LocalUserRecord,
  SharedMindmapRecord,
} from '../types/community';
import {
  DEFAULT_BOARD_ID,
  type BoardData,
  type EdgeData,
  type GroupData,
  type NodeData,
} from '../types/graph';

interface MetaRecord {
  key: string;
  value: string;
}

class NexusMindDB extends Dexie {
  boards!: Table<BoardData, string>;
  nodes!: Table<NodeData, string>;
  edges!: Table<EdgeData, string>;
  groups!: Table<GroupData, string>;
  meta!: Table<MetaRecord, string>;
  users!: Table<LocalUserRecord, string>;
  forumPosts!: Table<ForumPost, string>;
  forumComments!: Table<ForumComment, string>;
  sharedMindmaps!: Table<SharedMindmapRecord, string>;

  constructor() {
    super('nexus_mind_db');
    this.version(1).stores({
      nodes: 'id, groupId, updatedAt, syncStatus',
      edges: 'id, sourceId, targetId, type, updatedAt, syncStatus',
      groups: 'id, updatedAt, syncStatus',
      meta: 'key',
    });
    this.version(2).stores({
      nodes: 'id, groupId, updatedAt, syncStatus',
      edges: 'id, sourceId, targetId, type, updatedAt, syncStatus',
      groups: 'id, updatedAt, syncStatus',
      meta: 'key',
      users: 'id, &email, &handle',
      forumPosts: 'id, authorId, category, createdAt, updatedAt',
      forumComments: 'id, postId, authorId, createdAt',
      sharedMindmaps: 'id, &shareCode, ownerId, recipientEmail, recipientHandle, createdAt',
    });
    this.version(3)
      .stores({
        boards: 'id, updatedAt, syncStatus',
        nodes: 'id, boardId, groupId, updatedAt, syncStatus',
        edges: 'id, boardId, sourceId, targetId, type, updatedAt, syncStatus',
        groups: 'id, boardId, updatedAt, syncStatus',
        meta: 'key',
        users: 'id, &email, &handle',
        forumPosts: 'id, authorId, category, createdAt, updatedAt',
        forumComments: 'id, postId, authorId, createdAt',
        sharedMindmaps: 'id, &shareCode, ownerId, recipientEmail, recipientHandle, createdAt',
      })
      .upgrade(async (tx) => {
        const now = Date.now();
        const boardsTable = tx.table<BoardData, string>('boards');
        const existingDefault = await boardsTable.get(DEFAULT_BOARD_ID);
        if (!existingDefault) {
          await boardsTable.put({
            id: DEFAULT_BOARD_ID,
            name: 'NodeVerse Workspace',
            color: '#38BDF8',
            icon: '🧠',
            createdAt: now,
            updatedAt: now,
            syncStatus: 'dirty',
          });
        }
        await tx
          .table<NodeData, string>('nodes')
          .toCollection()
          .modify((n) => {
            if (!n.boardId) n.boardId = DEFAULT_BOARD_ID;
          });
        await tx
          .table<EdgeData, string>('edges')
          .toCollection()
          .modify((e) => {
            if (!e.boardId) e.boardId = DEFAULT_BOARD_ID;
          });
        await tx
          .table<GroupData, string>('groups')
          .toCollection()
          .modify((g) => {
            if (!g.boardId) g.boardId = DEFAULT_BOARD_ID;
          });
      });
  }
}

export const localDb = new NexusMindDB();

export async function loadActiveBoards(): Promise<BoardData[]> {
  const all = await localDb.boards.toArray();
  return all
    .filter((b) => b.syncStatus !== 'deleted')
    .sort((a, b) => a.createdAt - b.createdAt);
}

export async function loadActiveGraph(boardId?: string): Promise<{
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}> {
  const [allNodes, allEdges, allGroups] = await Promise.all([
    localDb.nodes.toArray(),
    localDb.edges.toArray(),
    localDb.groups.toArray(),
  ]);

  const matchesBoard = (itemBoardId?: string) =>
    !boardId || (itemBoardId ?? DEFAULT_BOARD_ID) === boardId;

  return {
    nodes: allNodes.filter((n) => n.syncStatus !== 'deleted' && matchesBoard(n.boardId)),
    edges: allEdges.filter((e) => e.syncStatus !== 'deleted' && matchesBoard(e.boardId)),
    groups: allGroups.filter((g) => g.syncStatus !== 'deleted' && matchesBoard(g.boardId)),
  };
}

export async function loadAllActiveAcrossBoards(): Promise<{
  boards: BoardData[];
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}> {
  const [allBoards, allNodes, allEdges, allGroups] = await Promise.all([
    localDb.boards.toArray(),
    localDb.nodes.toArray(),
    localDb.edges.toArray(),
    localDb.groups.toArray(),
  ]);

  return {
    boards: allBoards
      .filter((b) => b.syncStatus !== 'deleted')
      .sort((a, b) => a.createdAt - b.createdAt),
    nodes: allNodes
      .filter((n) => n.syncStatus !== 'deleted')
      .map((n) => ({ ...n, boardId: n.boardId ?? DEFAULT_BOARD_ID })),
    edges: allEdges
      .filter((e) => e.syncStatus !== 'deleted')
      .map((e) => ({ ...e, boardId: e.boardId ?? DEFAULT_BOARD_ID })),
    groups: allGroups
      .filter((g) => g.syncStatus !== 'deleted')
      .map((g) => ({ ...g, boardId: g.boardId ?? DEFAULT_BOARD_ID })),
  };
}

export async function loadAllLocalRecords(): Promise<{
  boards: BoardData[];
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}> {
  const [boards, nodes, edges, groups] = await Promise.all([
    localDb.boards.toArray(),
    localDb.nodes.toArray(),
    localDb.edges.toArray(),
    localDb.groups.toArray(),
  ]);
  return { boards, nodes, edges, groups };
}

export async function upsertBoardLocal(board: BoardData): Promise<void> {
  await localDb.boards.put(board);
}

export async function upsertBoardsLocal(boards: BoardData[]): Promise<void> {
  if (boards.length === 0) return;
  await localDb.boards.bulkPut(boards);
}

export async function deleteBoardsLocal(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await localDb.boards.bulkDelete(ids);
}

export async function upsertNodeLocal(node: NodeData): Promise<void> {
  await localDb.nodes.put(node);
}

export async function upsertNodesLocal(nodes: NodeData[]): Promise<void> {
  if (nodes.length === 0) return;
  await localDb.nodes.bulkPut(nodes);
}

export async function upsertEdgeLocal(edge: EdgeData): Promise<void> {
  await localDb.edges.put(edge);
}

export async function upsertEdgesLocal(edges: EdgeData[]): Promise<void> {
  if (edges.length === 0) return;
  await localDb.edges.bulkPut(edges);
}

export async function upsertGroupLocal(group: GroupData): Promise<void> {
  await localDb.groups.put(group);
}

export async function upsertGroupsLocal(groups: GroupData[]): Promise<void> {
  if (groups.length === 0) return;
  await localDb.groups.bulkPut(groups);
}

export async function deleteNodesLocal(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await localDb.nodes.bulkDelete(ids);
}

export async function deleteEdgesLocal(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await localDb.edges.bulkDelete(ids);
}

export async function deleteGroupsLocal(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await localDb.groups.bulkDelete(ids);
}

export async function replaceAllLocal(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): Promise<void> {
  await localDb.transaction('rw', localDb.nodes, localDb.edges, localDb.groups, async () => {
    await Promise.all([localDb.nodes.clear(), localDb.edges.clear(), localDb.groups.clear()]);
    if (nodes.length > 0) await localDb.nodes.bulkPut(nodes);
    if (edges.length > 0) await localDb.edges.bulkPut(edges);
    if (groups.length > 0) await localDb.groups.bulkPut(groups);
  });
}

export async function replaceBoardLocal(
  boardId: string,
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): Promise<void> {
  await localDb.transaction('rw', localDb.nodes, localDb.edges, localDb.groups, async () => {
    const [existingNodes, existingEdges, existingGroups] = await Promise.all([
      localDb.nodes.toArray(),
      localDb.edges.toArray(),
      localDb.groups.toArray(),
    ]);
    const oldNodeIds = existingNodes
      .filter((n) => (n.boardId ?? DEFAULT_BOARD_ID) === boardId)
      .map((n) => n.id);
    const oldEdgeIds = existingEdges
      .filter((e) => (e.boardId ?? DEFAULT_BOARD_ID) === boardId)
      .map((e) => e.id);
    const oldGroupIds = existingGroups
      .filter((g) => (g.boardId ?? DEFAULT_BOARD_ID) === boardId)
      .map((g) => g.id);

    await Promise.all([
      oldNodeIds.length > 0 ? localDb.nodes.bulkDelete(oldNodeIds) : Promise.resolve(),
      oldEdgeIds.length > 0 ? localDb.edges.bulkDelete(oldEdgeIds) : Promise.resolve(),
      oldGroupIds.length > 0 ? localDb.groups.bulkDelete(oldGroupIds) : Promise.resolve(),
    ]);
    if (nodes.length > 0) await localDb.nodes.bulkPut(nodes);
    if (edges.length > 0) await localDb.edges.bulkPut(edges);
    if (groups.length > 0) await localDb.groups.bulkPut(groups);
  });
}

export async function seedStarterGraphIfNeeded(locale: 'vi' | 'en' = 'vi'): Promise<void> {
  const seedTs = 1000;
  const boardCount = await localDb.boards.count();
  if (boardCount === 0) {
    await localDb.boards.put({
      id: DEFAULT_BOARD_ID,
      name: 'NodeVerse Workspace',
      color: '#38BDF8',
      icon: '🧠',
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    });
  }

  const seeded = await localDb.meta.get('starter_seeded');
  const existingCount = await localDb.nodes.count();
  if (seeded || existingCount > 0) return;
  const isVi = locale === 'vi';
  const groupCoreId = 'grp-core';
  const groupKnowledgeId = 'grp-knowledge';

  const groups: GroupData[] = [
    {
      id: groupCoreId,
      boardId: DEFAULT_BOARD_ID,
      name: isVi ? 'Ý tưởng cốt lõi' : 'Core Workspace',
      color: '#38BDF8',
      collapsed: false,
      position2D: { x: 964, y: 49 },
      dimensions2D: { width: 616, height: 320 },
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: groupKnowledgeId,
      boardId: DEFAULT_BOARD_ID,
      name: isVi ? 'Kiến thức liên kết' : 'Connected Knowledge',
      color: '#A855F7',
      collapsed: false,
      position2D: { x: 4, y: 164 },
      dimensions2D: { width: 590, height: 224 },
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
  ];

  const nodes: NodeData[] = [
    {
      id: 'node-root',
      boardId: DEFAULT_BOARD_ID,
      title: 'NodeVerse',
      description: isVi
        ? '# Hệ thống Tư duy Đa chiều\n- **2D Mindmap** thao tác nhanh bằng phím tắt (`Tab` / `Enter` / `↑↓←→`)\n- **3D Graph & Universe** trực quan hóa mối quan hệ chéo\n- **AI Studio** & `Ctrl+K` Command Palette hỗ trợ mở rộng ý tưởng'
        : '# Multi-Dimensional Thinking Studio\n- **2D Mindmap** with fast keyboard authoring (`Tab` / `Enter` / `Arrows`)\n- **3D Graph & Universe** for visualizing cross-board links\n- **AI Studio** & `Ctrl+K` Command Palette built right beside your map',
      color: '#22C55E',
      tags: ['core', 'workspace'],
      groupId: null,
      position2D: { x: 660, y: 270 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'node-mindmap',
      boardId: DEFAULT_BOARD_ID,
      title: isVi ? 'Sơ đồ Tư duy 2D' : '2D Mindmap Canvas',
      description: isVi
        ? 'Nhấn `Tab` để thêm nhánh con, `Enter` để tạo nhánh ngang cấp, hoặc nhấn `Ctrl+K` để mở bảng lệnh.'
        : 'Press `Tab` to add a child node, `Enter` for a sibling, or `Ctrl+K` to open the Command Palette.',
      color: '#38BDF8',
      tags: ['2d', 'mindmap'],
      groupId: groupCoreId,
      position2D: { x: 1000, y: 170 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'node-shortcuts',
      boardId: DEFAULT_BOARD_ID,
      title: isVi ? 'Phím tắt & Thao tác nhanh' : 'Shortcuts & Fast Authoring',
      description: isVi
        ? '- Double-click vùng trống để tạo node\n- Kéo node thả vào node khác để đổi nhánh cha\n- Bật **Study Mode** để tự kiểm tra trí nhớ'
        : '- Double-click empty canvas to create a node\n- Drag a node onto another to reparent\n- Toggle **Study Mode** for active recall',
      color: '#38BDF8',
      tags: ['productivity'],
      groupId: groupCoreId,
      position2D: { x: 1300, y: 105 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'node-grouping',
      boardId: DEFAULT_BOARD_ID,
      title: isVi ? 'Gom nhóm & Thu gọn' : 'Groups & Subtree Collapse',
      description: isVi
        ? 'Giữ `Shift` + kéo chuột hoặc bật **Lasso** để gom nhóm các node (`Ctrl+G`).'
        : 'Hold `Shift` + drag or use **Lasso** to group nodes (`Ctrl+G`) and collapse subtrees.',
      color: '#14B8A6',
      tags: ['group'],
      groupId: groupCoreId,
      position2D: { x: 1300, y: 245 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'node-3d-graph',
      boardId: DEFAULT_BOARD_ID,
      title: isVi ? 'Đồ thị Quan hệ 3D' : '3D Knowledge Graph',
      description: isVi
        ? 'Chuyển sang **3D View** hoặc **Universe 3D** để xem cấu trúc lực và liên kết giữa nhiều bảng.'
        : 'Switch to **3D View** or **Universe 3D** to explore force layouts and cross-board bridges.',
      color: '#A855F7',
      tags: ['3d', 'threejs'],
      groupId: groupKnowledgeId,
      position2D: { x: 330, y: 220 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'node-crosslink',
      boardId: DEFAULT_BOARD_ID,
      title: isVi ? 'Móc nối chéo & Wikilink' : 'Cross-Links & [[Wikilinks]]',
      description: isVi
        ? 'Gán nhãn mối quan hệ, đổi chiều mũi tên, dùng `[[Tên Node]]` để tạo Backlinks hai chiều.'
        : 'Label relations, flip arrow directions, and write `[[Node Title]]` for instant backlinks.',
      color: '#EC4899',
      tags: ['relation'],
      groupId: groupKnowledgeId,
      position2D: { x: 40, y: 220 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'node-sync',
      boardId: DEFAULT_BOARD_ID,
      title: isVi ? 'Lưu tự động & Đồng bộ Cloud' : 'Auto-Save & Cloud Sync',
      description: isVi
        ? 'Tự động lưu an toàn và đồng bộ đa thiết bị qua **Google Drive**, **OneDrive**, **Dropbox**, **WPS** & Cloud.'
        : 'Automatic saving with multi-device sync via **Google Drive**, **OneDrive**, **Dropbox**, **WPS** & Cloud.',
      color: '#F59E0B',
      tags: ['sync', 'cloud'],
      groupId: null,
      position2D: { x: 1000, y: 420 },
      createdAt: seedTs,
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
  ];

  const edges: EdgeData[] = [
    {
      id: 'edge-1',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-root',
      targetId: 'node-mindmap',
      type: 'hierarchy',
      direction: 'forward',
      color: '#38BDF8',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-2',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-mindmap',
      targetId: 'node-shortcuts',
      type: 'hierarchy',
      direction: 'forward',
      color: '#38BDF8',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-3',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-mindmap',
      targetId: 'node-grouping',
      type: 'hierarchy',
      direction: 'forward',
      color: '#14B8A6',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-4',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-root',
      targetId: 'node-3d-graph',
      type: 'hierarchy',
      direction: 'forward',
      color: '#A855F7',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-5',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-3d-graph',
      targetId: 'node-crosslink',
      type: 'hierarchy',
      direction: 'forward',
      color: '#EC4899',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-6',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-root',
      targetId: 'node-sync',
      type: 'hierarchy',
      direction: 'forward',
      color: '#F59E0B',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-cross-1',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-grouping',
      targetId: 'node-3d-graph',
      label: isVi ? 'tạo cụm lực' : 'clusters in 3D',
      type: 'relation',
      direction: 'forward',
      color: '#A855F7',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-cross-2',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-crosslink',
      targetId: 'node-mindmap',
      label: isVi ? 'mở rộng cấu trúc' : 'enriches map',
      type: 'relation',
      direction: 'both',
      color: '#EC4899',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
    {
      id: 'edge-cross-3',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-sync',
      targetId: 'node-3d-graph',
      label: isVi ? 'dùng chung dữ liệu' : 'shared graph',
      type: 'relation',
      direction: 'forward',
      color: '#F59E0B',
      updatedAt: seedTs,
      syncStatus: 'synced',
    },
  ];

  await localDb.transaction('rw', localDb.nodes, localDb.edges, localDb.groups, localDb.meta, async () => {
    await localDb.groups.bulkPut(groups);
    await localDb.nodes.bulkPut(nodes);
    await localDb.edges.bulkPut(edges);
    await localDb.meta.put({ key: 'starter_seeded', value: 'true' });
  });
}

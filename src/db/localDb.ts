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

export async function seedStarterGraphIfNeeded(): Promise<void> {
  const now = Date.now();
  const boardCount = await localDb.boards.count();
  if (boardCount === 0) {
    await localDb.boards.put({
      id: DEFAULT_BOARD_ID,
      name: 'NodeVerse Workspace',
      color: '#38BDF8',
      icon: '🧠',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    });
  }

  const seeded = await localDb.meta.get('starter_seeded');
  const existingCount = await localDb.nodes.count();
  if (seeded || existingCount > 0) return;
  const groupCoreId = 'grp-core';
  const groupKnowledgeId = 'grp-knowledge';

  const groups: GroupData[] = [
    {
      id: groupCoreId,
      boardId: DEFAULT_BOARD_ID,
      name: 'Ý tưởng cốt lõi',
      color: '#38BDF8',
      collapsed: false,
      position2D: { x: 280, y: 120 },
      dimensions2D: { width: 630, height: 320 },
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: groupKnowledgeId,
      boardId: DEFAULT_BOARD_ID,
      name: 'Kiến thức liên kết',
      color: '#A855F7',
      collapsed: false,
      position2D: { x: 280, y: 470 },
      dimensions2D: { width: 630, height: 220 },
      updatedAt: now,
      syncStatus: 'dirty',
    },
  ];

  const nodes: NodeData[] = [
    {
      id: 'node-root',
      boardId: DEFAULT_BOARD_ID,
      title: 'NodeVerse',
      description:
        '# Hệ thống Tư duy Đa chiều\n- **2D Mindmap** thao tác nhanh bằng phím tắt\n- **3D Graph** trực quan hóa mối quan hệ chéo\n- **Local-first** lưu ngay vào IndexedDB',
      color: '#22C55E',
      tags: ['core', 'workspace'],
      groupId: null,
      position2D: { x: 20, y: 310 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'node-mindmap',
      boardId: DEFAULT_BOARD_ID,
      title: 'Sơ đồ Tư duy 2D',
      description: 'Nhấn `Tab` để thêm nhánh con hoặc `Enter` để tạo nhánh ngang cấp.',
      color: '#38BDF8',
      tags: ['2d', 'mindmap'],
      groupId: groupCoreId,
      position2D: { x: 320, y: 185 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'node-shortcuts',
      boardId: DEFAULT_BOARD_ID,
      title: 'Phím tắt & Thao tác nhanh',
      description: '- Double-click vùng trống để tạo node\n- Kéo dây nối giữa 2 node bất kỳ',
      color: '#38BDF8',
      tags: ['productivity'],
      groupId: groupCoreId,
      position2D: { x: 650, y: 185 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'node-grouping',
      boardId: DEFAULT_BOARD_ID,
      title: 'Gom nhóm & Thu gọn',
      description: 'Giữ `Shift` + kéo chuột hoặc bật **Lasso** để gom nhóm các node.',
      color: '#14B8A6',
      tags: ['group'],
      groupId: groupCoreId,
      position2D: { x: 650, y: 325 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'node-3d-graph',
      boardId: DEFAULT_BOARD_ID,
      title: 'Đồ thị Quan hệ 3D',
      description: 'Chuyển sang **3D View** để xem cấu trúc lực và tập trung vào cụm liên kết.',
      color: '#A855F7',
      tags: ['3d', 'threejs'],
      groupId: groupKnowledgeId,
      position2D: { x: 320, y: 535 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'node-crosslink',
      boardId: DEFAULT_BOARD_ID,
      title: 'Móc nối chéo (n-n)',
      description: 'Cho phép gán nhãn mối quan hệ, đổi chiều mũi tên và kiểu nét đứt.',
      color: '#EC4899',
      tags: ['relation'],
      groupId: groupKnowledgeId,
      position2D: { x: 650, y: 535 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'node-sync',
      boardId: DEFAULT_BOARD_ID,
      title: 'Đồng bộ Đa nền tảng',
      description: 'IndexedDB offline-first + Supabase Realtime cho **Windows** & **Android**.',
      color: '#F59E0B',
      tags: ['offline-first', 'cloud'],
      groupId: null,
      position2D: { x: 320, y: 740 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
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
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-2',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-mindmap',
      targetId: 'node-shortcuts',
      type: 'hierarchy',
      direction: 'forward',
      color: '#38BDF8',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-3',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-mindmap',
      targetId: 'node-grouping',
      type: 'hierarchy',
      direction: 'forward',
      color: '#14B8A6',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-4',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-root',
      targetId: 'node-3d-graph',
      type: 'hierarchy',
      direction: 'forward',
      color: '#A855F7',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-5',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-3d-graph',
      targetId: 'node-crosslink',
      type: 'hierarchy',
      direction: 'forward',
      color: '#EC4899',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-6',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-root',
      targetId: 'node-sync',
      type: 'hierarchy',
      direction: 'forward',
      color: '#F59E0B',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-cross-1',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-grouping',
      targetId: 'node-3d-graph',
      label: 'tạo cụm lực',
      type: 'relation',
      direction: 'forward',
      color: '#A855F7',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-cross-2',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-crosslink',
      targetId: 'node-mindmap',
      label: 'mở rộng cấu trúc',
      type: 'relation',
      direction: 'both',
      color: '#EC4899',
      updatedAt: now,
      syncStatus: 'dirty',
    },
    {
      id: 'edge-cross-3',
      boardId: DEFAULT_BOARD_ID,
      sourceId: 'node-sync',
      targetId: 'node-3d-graph',
      label: 'dùng chung dữ liệu',
      type: 'relation',
      direction: 'forward',
      color: '#F59E0B',
      updatedAt: now,
      syncStatus: 'dirty',
    },
  ];

  await localDb.transaction('rw', localDb.nodes, localDb.edges, localDb.groups, localDb.meta, async () => {
    await localDb.groups.bulkPut(groups);
    await localDb.nodes.bulkPut(nodes);
    await localDb.edges.bulkPut(edges);
    await localDb.meta.put({ key: 'starter_seeded', value: 'true' });
  });
}

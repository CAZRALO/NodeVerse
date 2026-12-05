import { create } from 'zustand';
import {
  loadActiveBoards,
  loadActiveGraph,
  replaceBoardLocal,
  seedStarterGraphIfNeeded,
  upsertBoardLocal,
  upsertEdgeLocal,
  upsertEdgesLocal,
  upsertGroupLocal,
  upsertGroupsLocal,
  upsertNodeLocal,
  upsertNodesLocal,
} from '../db/localDb';
import { getTranslations } from '../i18n/translations';
import {
  DEFAULT_BOARD_ID,
  NODE_COLOR_PALETTE,
  type BoardData,
  type EdgeData,
  type GroupData,
  type LayoutDirection,
  type NodeData,
  type ViewMode,
} from '../types/graph';
import { computeDagreLayout, computeGroupBounds } from '../utils/autoLayout';
import { computePresentationOrder } from '../utils/graphGeometry';
import { ensureNodeVisible2D } from '../utils/nodeNavigation';
import { useSettingsStore } from './useSettingsStore';

const ACTIVE_BOARD_STORAGE_KEY = 'nodeverse_active_board_id';
const MAX_HISTORY_STEPS = 50;

let dirtyNotifier: (() => void) | null = null;
export function registerGraphDirtyListener(cb: () => void): void {
  dirtyNotifier = cb;
}

function tStore() {
  return getTranslations(useSettingsStore.getState().locale).store;
}

function notifyDirty(): void {
  if (dirtyNotifier) dirtyNotifier();
}

function persistSafely(promise: Promise<unknown>, context: string): void {
  void promise.catch((err) => {
    console.warn(`[NodeVerse IndexedDB] ${context}:`, err);
  });
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function readStoredActiveBoardId(): string {
  try {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem(ACTIVE_BOARD_STORAGE_KEY) || DEFAULT_BOARD_ID;
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_BOARD_ID;
}

function writeStoredActiveBoardId(boardId: string): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_BOARD_STORAGE_KEY, boardId);
    }
  } catch {
    // ignore storage errors
  }
}

export interface GraphSnapshot {
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}

export interface ReadOnlyPreviewData {
  title: string;
  authorName: string;
  authorHandle: string;
  snapshot: GraphSnapshot;
}

function cloneSnapshot(s: GraphSnapshot): GraphSnapshot {
  return {
    nodes: s.nodes.map((n) => ({
      ...n,
      tags: [...n.tags],
      position2D: { ...n.position2D },
    })),
    edges: s.edges.map((e) => ({ ...e })),
    groups: s.groups.map((g) => ({
      ...g,
      position2D: g.position2D ? { ...g.position2D } : undefined,
      dimensions2D: g.dimensions2D ? { ...g.dimensions2D } : undefined,
    })),
  };
}

let lastCoalesceKey = '';
let lastCoalesceTime = 0;

interface GraphState {
  boards: BoardData[];
  activeBoardId: string;
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
  viewMode: ViewMode;
  canvas3dScope: 'board' | 'universe';
  selectedNodeIds: string[];
  selectedEdgeId: string | null;
  selectedGroupId: string | null;
  editingNodeId: string | null;
  lassoMode: boolean;
  searchQuery: string;
  activeTagFilter: string | null;
  inspectorOpen: boolean;
  initialized: boolean;
  dbError: string | null;
  fitViewTrigger: number;
  focusNode3DTrigger: { nodeId: string; ts: number } | null;
  statusAnnouncement: string;

  // History & Clipboard
  past: GraphSnapshot[];
  future: GraphSnapshot[];
  dragSnapshot: GraphSnapshot | null;
  clipboard: { nodes: NodeData[]; edges: EdgeData[] } | null;

  // Read-only Share Preview
  readOnlyPreview: ReadOnlyPreviewData | null;

  // Presentation & Study Modes
  presentationMode: boolean;
  presentationOrder: string[];
  presentationIndex: number;
  studyMode: boolean;
  revealedStudyNodeIds: string[];

  initFromDb: () => Promise<void>;
  dismissDbError: () => void;
  setViewMode: (mode: ViewMode) => void;
  setCanvas3dScope: (scope: 'board' | 'universe') => void;
  openUniverse3D: () => void;
  setSelectedNodes: (ids: string[]) => void;
  selectSingleNode: (id: string | null, openInspector?: boolean) => void;
  selectEdge: (id: string | null, openInspector?: boolean) => void;
  selectGroup: (id: string | null, openInspector?: boolean) => void;
  clearSelection: () => void;
  setEditingNodeId: (id: string | null) => void;
  setLassoMode: (active: boolean) => void;
  setSearchQuery: (query: string) => void;
  setActiveTagFilter: (tag: string | null) => void;
  setInspectorOpen: (open: boolean) => void;
  triggerFitView: () => void;
  focusNodeIn3D: (nodeId: string) => void;
  announce: (msg: string) => void;

  // Multi-board actions
  createBoard: (
    name: string,
    options?: { color?: string; icon?: string; description?: string; seedRoot?: boolean },
  ) => Promise<BoardData>;
  switchBoard: (boardId: string) => Promise<void>;
  updateBoard: (boardId: string, patch: Partial<BoardData>) => void;
  duplicateBoard: (boardId: string) => Promise<BoardData | null>;
  deleteBoard: (boardId: string) => Promise<void>;

  // History & Clipboard actions
  captureDragSnapshot: () => void;
  undo: () => void;
  redo: () => void;
  copySelectedNodes: () => void;
  pasteClipboard: (offset?: { x: number; y: number }) => NodeData[];
  duplicateNodes: (ids: string[]) => NodeData[];

  // Node/Edge/Group CRUD
  addNode: (position2D: { x: number; y: number }, partial?: Partial<NodeData>) => NodeData;
  addChildNode: (parentId: string) => NodeData | null;
  addChildNodesBulk: (
    parentId: string,
    items: Array<{ title: string; description?: string; tags?: string[] }>,
  ) => NodeData[];
  addSiblingNode: (nodeId: string) => NodeData | null;
  reparentNode: (childId: string, newParentId: string) => boolean;
  updateNode: (id: string, patch: Partial<NodeData>) => void;
  updateNodesBulk: (ids: string[], patch: Partial<NodeData>) => void;
  toggleSubtreeCollapse: (nodeId: string) => void;
  moveNodes: (
    updates: Array<{ id: string; position2D: { x: number; y: number } }>,
    persist?: boolean,
  ) => void;
  commitNodePositions: (ids: string[]) => void;
  deleteNodes: (ids: string[]) => void;

  addEdge: (sourceId: string, targetId: string, partial?: Partial<EdgeData>) => EdgeData | null;
  addEdgesBulk: (
    items: Array<{
      sourceId: string;
      targetId: string;
      label?: string;
      type?: EdgeData['type'];
      direction?: EdgeData['direction'];
      color?: string;
    }>,
  ) => EdgeData[];
  updateEdge: (id: string, patch: Partial<EdgeData>) => void;
  deleteEdge: (id: string) => void;

  createGroupFromSelection: (nodeIds: string[], name?: string) => GroupData | null;
  updateGroup: (id: string, patch: Partial<GroupData>) => void;
  moveGroup: (id: string, dx: number, dy: number, persist?: boolean) => void;
  commitGroupMove: (id: string) => void;
  toggleGroupCollapsed: (id: string) => void;
  setAllGroupsCollapsed: (collapsed: boolean) => void;
  ungroup: (id: string) => void;
  deleteGroupAndMembers: (id: string) => void;

  applyAutoLayout: (
    direction?: LayoutDirection,
    nodeSizes?: Map<string, { width: number; height: number }>,
  ) => void;
  importGraph: (
    payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] },
    mode: 'replace' | 'merge' | 'new-board',
    newBoardName?: string,
  ) => Promise<void>;
  applyRemoteChanges: (remote: {
    boards?: BoardData[];
    nodes: NodeData[];
    edges: EdgeData[];
    groups: GroupData[];
  }) => void;

  // Read-Only Share Preview
  enterReadOnlyPreview: (preview: ReadOnlyPreviewData) => void;
  exitReadOnlyPreview: () => Promise<void>;
  cloneReadOnlyPreviewToNewBoard: () => Promise<void>;

  // Presentation & Study Modes
  startPresentation: (startNodeId?: string) => void;
  stopPresentation: () => void;
  stepPresentation: (delta: 1 | -1) => void;
  goToPresentationIndex: (index: number) => void;
  toggleStudyMode: () => void;
  toggleRevealStudyNode: (nodeId: string) => void;
  revealAllStudyNodes: () => void;
  resetStudyReveal: () => void;
}

export const useGraphStore = create<GraphState>((set, get) => {
  const pushUndo = (coalesceKey?: string) => {
    const state = get();
    if (state.readOnlyPreview) return;
    const now = Date.now();
    if (coalesceKey && coalesceKey === lastCoalesceKey && now - lastCoalesceTime < 550) {
      lastCoalesceTime = now;
      return;
    }
    lastCoalesceKey = coalesceKey ?? '';
    lastCoalesceTime = now;

    const snap = cloneSnapshot({
      nodes: state.nodes,
      edges: state.edges,
      groups: state.groups,
    });
    const nextPast = [...state.past, snap].slice(-MAX_HISTORY_STEPS);
    set({ past: nextPast, future: [] });
  };

  const applySnapshotDiffToDb = (prev: GraphSnapshot, next: GraphSnapshot) => {
    const now = Date.now();
    const boardId = get().activeBoardId;

    const nextNodeIds = new Set(next.nodes.map((n) => n.id));
    const nextEdgeIds = new Set(next.edges.map((e) => e.id));
    const nextGroupIds = new Set(next.groups.map((g) => g.id));

    const deletedNodes: NodeData[] = prev.nodes
      .filter((n) => !nextNodeIds.has(n.id))
      .map((n) => ({ ...n, boardId: n.boardId ?? boardId, updatedAt: now, syncStatus: 'deleted' }));
    const deletedEdges: EdgeData[] = prev.edges
      .filter((e) => !nextEdgeIds.has(e.id))
      .map((e) => ({ ...e, boardId: e.boardId ?? boardId, updatedAt: now, syncStatus: 'deleted' }));
    const deletedGroups: GroupData[] = prev.groups
      .filter((g) => !nextGroupIds.has(g.id))
      .map((g) => ({ ...g, boardId: g.boardId ?? boardId, updatedAt: now, syncStatus: 'deleted' }));

    const activeNodes = next.nodes.map((n) => ({
      ...n,
      boardId: n.boardId ?? boardId,
      updatedAt: now,
      syncStatus: 'dirty' as const,
    }));
    const activeEdges = next.edges.map((e) => ({
      ...e,
      boardId: e.boardId ?? boardId,
      updatedAt: now,
      syncStatus: 'dirty' as const,
    }));
    const activeGroups = next.groups.map((g) => ({
      ...g,
      boardId: g.boardId ?? boardId,
      updatedAt: now,
      syncStatus: 'dirty' as const,
    }));

    persistSafely(upsertNodesLocal([...activeNodes, ...deletedNodes]), 'history-nodes');
    persistSafely(upsertEdgesLocal([...activeEdges, ...deletedEdges]), 'history-edges');
    persistSafely(upsertGroupsLocal([...activeGroups, ...deletedGroups]), 'history-groups');
    notifyDirty();
  };

  return {
    boards: [],
    activeBoardId: readStoredActiveBoardId(),
    nodes: [],
    edges: [],
    groups: [],
    viewMode: '2d',
    canvas3dScope: 'board',
    selectedNodeIds: [],
    selectedEdgeId: null,
    selectedGroupId: null,
    editingNodeId: null,
    lassoMode: false,
    searchQuery: '',
    activeTagFilter: null,
    inspectorOpen: false,
    initialized: false,
    dbError: null,
    fitViewTrigger: 0,
    focusNode3DTrigger: null,
    statusAnnouncement: '',

    past: [],
    future: [],
    dragSnapshot: null,
    clipboard: null,
    readOnlyPreview: null,

    presentationMode: false,
    presentationOrder: [],
    presentationIndex: 0,
    studyMode: false,
    revealedStudyNodeIds: [],

    initFromDb: async () => {
      try {
        await seedStarterGraphIfNeeded(useSettingsStore.getState().locale);
        let boards = await loadActiveBoards();
        if (boards.length === 0) {
          const now = Date.now();
          const defBoard: BoardData = {
            id: DEFAULT_BOARD_ID,
            name: 'NodeVerse Workspace',
            color: '#38BDF8',
            icon: '🧠',
            createdAt: now,
            updatedAt: now,
            syncStatus: 'dirty',
          };
          await upsertBoardLocal(defBoard);
          boards = [defBoard];
        }

        const storedId = readStoredActiveBoardId();
        const activeBoard = boards.find((b) => b.id === storedId) ?? boards[0];
        writeStoredActiveBoardId(activeBoard.id);

        const { nodes, edges, groups } = await loadActiveGraph(activeBoard.id);
        set({
          boards,
          activeBoardId: activeBoard.id,
          nodes,
          edges,
          groups,
          past: [],
          future: [],
          readOnlyPreview: null,
          initialized: true,
          dbError: null,
          fitViewTrigger: get().fitViewTrigger + 1,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : tStore().dbErrorMsg('IndexedDB');
        set({
          initialized: true,
          dbError: tStore().dbErrorMsg(msg),
        });
      }
    },

    dismissDbError: () => set({ dbError: null }),

    setViewMode: (mode) =>
      set({
        viewMode: mode,
        lassoMode: false,
        editingNodeId: null,
        statusAnnouncement:
          mode === '3d'
            ? tStore().switched3d
            : mode === 'forum'
              ? tStore().switchedForum
              : tStore().switched2d,
      }),

    setCanvas3dScope: (scope) => set({ canvas3dScope: scope }),

    openUniverse3D: () =>
      set({
        viewMode: '3d',
        canvas3dScope: 'universe',
        lassoMode: false,
        editingNodeId: null,
        statusAnnouncement: tStore().switched3d,
      }),

    setSelectedNodes: (ids) =>
      set({
        selectedNodeIds: ids,
        selectedEdgeId: null,
        selectedGroupId: null,
        inspectorOpen: ids.length === 1 ? get().inspectorOpen : false,
      }),

    selectSingleNode: (id, openInspector = false) =>
      set({
        selectedNodeIds: id ? [id] : [],
        selectedEdgeId: null,
        selectedGroupId: null,
        inspectorOpen: id ? openInspector || get().inspectorOpen : false,
      }),

    selectEdge: (id, openInspector = true) =>
      set({
        selectedNodeIds: [],
        selectedEdgeId: id,
        selectedGroupId: null,
        editingNodeId: null,
        inspectorOpen: id ? openInspector : false,
      }),

    selectGroup: (id, openInspector = true) =>
      set({
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: id,
        editingNodeId: null,
        inspectorOpen: id ? openInspector : false,
      }),

    clearSelection: () =>
      set({
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
      }),

    setEditingNodeId: (id) => {
      if (get().readOnlyPreview && id) return;
      set({ editingNodeId: id });
    },

    setLassoMode: (active) =>
      set({
        lassoMode: active,
        statusAnnouncement: active ? tStore().lassoOn : tStore().lassoOff,
      }),

    setSearchQuery: (query) => set({ searchQuery: query }),

    setActiveTagFilter: (tag) => set({ activeTagFilter: tag }),

    setInspectorOpen: (open) => set({ inspectorOpen: open }),

    triggerFitView: () => set({ fitViewTrigger: get().fitViewTrigger + 1 }),

    focusNodeIn3D: (nodeId) =>
      set({
        selectedNodeIds: [nodeId],
        selectedEdgeId: null,
        selectedGroupId: null,
        focusNode3DTrigger: { nodeId, ts: Date.now() },
      }),

    announce: (msg) => set({ statusAnnouncement: msg }),

    createBoard: async (name, options = {}) => {
      const now = Date.now();
      const idx = get().boards.length;
      const board: BoardData = {
        id: createId('board'),
        name: name.trim().slice(0, 80) || `Workspace ${idx + 1}`,
        description: options.description?.trim() ?? '',
        color: options.color ?? NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
        icon: options.icon ?? '🧭',
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      await upsertBoardLocal(board);

      const initialNodes: NodeData[] = [];
      if (options.seedRoot !== false) {
        const root: NodeData = {
          id: createId('node'),
          boardId: board.id,
          title: board.name,
          description: '',
          color: board.color,
          tags: [],
          groupId: null,
          position2D: { x: 160, y: 220 },
          createdAt: now,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        initialNodes.push(root);
        await upsertNodeLocal(root);
      }

      writeStoredActiveBoardId(board.id);
      set((state) => ({
        boards: [...state.boards, board],
        activeBoardId: board.id,
        nodes: initialNodes,
        edges: [],
        groups: [],
        selectedNodeIds: initialNodes[0] ? [initialNodes[0].id] : [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
        activeTagFilter: null,
        past: [],
        future: [],
        readOnlyPreview: null,
        presentationMode: false,
        studyMode: false,
        fitViewTrigger: state.fitViewTrigger + 1,
      }));
      notifyDirty();
      return board;
    },

    switchBoard: async (boardId) => {
      const state = get();
      const target = state.boards.find((b) => b.id === boardId);
      if (!target) return;

      writeStoredActiveBoardId(boardId);
      const { nodes, edges, groups } = await loadActiveGraph(boardId);
      set((s) => ({
        activeBoardId: boardId,
        nodes,
        edges,
        groups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
        activeTagFilter: null,
        inspectorOpen: false,
        past: [],
        future: [],
        readOnlyPreview: null,
        presentationMode: false,
        studyMode: false,
        revealedStudyNodeIds: [],
        fitViewTrigger: s.fitViewTrigger + 1,
      }));
    },

    updateBoard: (boardId, patch) => {
      const now = Date.now();
      let updated: BoardData | null = null;
      const nextBoards = get().boards.map((b) => {
        if (b.id !== boardId) return b;
        updated = {
          ...b,
          ...patch,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        return updated;
      });
      if (!updated) return;
      set({ boards: nextBoards });
      persistSafely(upsertBoardLocal(updated), 'updateBoard');
      notifyDirty();
    },

    duplicateBoard: async (boardId) => {
      const state = get();
      const srcBoard = state.boards.find((b) => b.id === boardId);
      if (!srcBoard) return null;

      const srcGraph = await loadActiveGraph(boardId);
      const now = Date.now();
      const newBoard: BoardData = {
        ...srcBoard,
        id: createId('board'),
        name: `${srcBoard.name} (Copy)`.slice(0, 80),
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      const groupIdMap = new Map<string, string>();
      const nodeIdMap = new Map<string, string>();

      const newGroups: GroupData[] = srcGraph.groups.map((g) => {
        const nid = createId('grp');
        groupIdMap.set(g.id, nid);
        return { ...g, id: nid, boardId: newBoard.id, updatedAt: now, syncStatus: 'dirty' };
      });
      const newNodes: NodeData[] = srcGraph.nodes.map((n) => {
        const nid = createId('node');
        nodeIdMap.set(n.id, nid);
        return {
          ...n,
          id: nid,
          boardId: newBoard.id,
          groupId: n.groupId ? (groupIdMap.get(n.groupId) ?? null) : null,
          createdAt: now,
          updatedAt: now,
          syncStatus: 'dirty',
        };
      });
      const newEdges: EdgeData[] = srcGraph.edges
        .filter((e) => nodeIdMap.has(e.sourceId) && nodeIdMap.has(e.targetId))
        .map((e) => ({
          ...e,
          id: createId('edge'),
          boardId: newBoard.id,
          sourceId: nodeIdMap.get(e.sourceId)!,
          targetId: nodeIdMap.get(e.targetId)!,
          updatedAt: now,
          syncStatus: 'dirty',
        }));

      await upsertBoardLocal(newBoard);
      await upsertGroupsLocal(newGroups);
      await upsertNodesLocal(newNodes);
      await upsertEdgesLocal(newEdges);

      writeStoredActiveBoardId(newBoard.id);
      set((s) => ({
        boards: [...s.boards, newBoard],
        activeBoardId: newBoard.id,
        nodes: newNodes,
        edges: newEdges,
        groups: newGroups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        past: [],
        future: [],
        readOnlyPreview: null,
        fitViewTrigger: s.fitViewTrigger + 1,
      }));
      notifyDirty();
      return newBoard;
    },

    deleteBoard: async (boardId) => {
      const state = get();
      if (state.boards.length <= 1) return;
      const target = state.boards.find((b) => b.id === boardId);
      if (!target) return;

      const now = Date.now();
      const targetGraph = await loadActiveGraph(boardId);
      const deletedBoard: BoardData = { ...target, updatedAt: now, syncStatus: 'deleted' };
      const deletedNodes = targetGraph.nodes.map((n) => ({
        ...n,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));
      const deletedEdges = targetGraph.edges.map((e) => ({
        ...e,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));
      const deletedGroups = targetGraph.groups.map((g) => ({
        ...g,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));

      await Promise.all([
        upsertBoardLocal(deletedBoard),
        upsertNodesLocal(deletedNodes),
        upsertEdgesLocal(deletedEdges),
        upsertGroupsLocal(deletedGroups),
      ]);

      const remainingBoards = state.boards.filter((b) => b.id !== boardId);
      const nextActive =
        state.activeBoardId === boardId ? remainingBoards[0] : state.boards.find((b) => b.id === state.activeBoardId)!;

      writeStoredActiveBoardId(nextActive.id);
      const nextGraph =
        state.activeBoardId === boardId
          ? await loadActiveGraph(nextActive.id)
          : { nodes: state.nodes, edges: state.edges, groups: state.groups };

      set((s) => ({
        boards: remainingBoards,
        activeBoardId: nextActive.id,
        nodes: nextGraph.nodes,
        edges: nextGraph.edges,
        groups: nextGraph.groups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        past: state.activeBoardId === boardId ? [] : s.past,
        future: state.activeBoardId === boardId ? [] : s.future,
        fitViewTrigger: state.activeBoardId === boardId ? s.fitViewTrigger + 1 : s.fitViewTrigger,
      }));
      notifyDirty();
    },

    captureDragSnapshot: () => {
      const state = get();
      if (state.readOnlyPreview || state.dragSnapshot) return;
      set({
        dragSnapshot: cloneSnapshot({
          nodes: state.nodes,
          edges: state.edges,
          groups: state.groups,
        }),
      });
    },

    undo: () => {
      const state = get();
      if (state.readOnlyPreview || state.past.length === 0) return;
      lastCoalesceKey = '';
      const previous = state.past[state.past.length - 1];
      const nextPast = state.past.slice(0, -1);
      const current = cloneSnapshot({
        nodes: state.nodes,
        edges: state.edges,
        groups: state.groups,
      });

      applySnapshotDiffToDb(current, previous);
      set({
        nodes: previous.nodes,
        edges: previous.edges,
        groups: previous.groups,
        past: nextPast,
        future: [current, ...state.future].slice(0, MAX_HISTORY_STEPS),
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
      });
    },

    redo: () => {
      const state = get();
      if (state.readOnlyPreview || state.future.length === 0) return;
      lastCoalesceKey = '';
      const nextSnap = state.future[0];
      const nextFuture = state.future.slice(1);
      const current = cloneSnapshot({
        nodes: state.nodes,
        edges: state.edges,
        groups: state.groups,
      });

      applySnapshotDiffToDb(current, nextSnap);
      set({
        nodes: nextSnap.nodes,
        edges: nextSnap.edges,
        groups: nextSnap.groups,
        past: [...state.past, current].slice(-MAX_HISTORY_STEPS),
        future: nextFuture,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
      });
    },

    copySelectedNodes: () => {
      const state = get();
      if (state.selectedNodeIds.length === 0) return;
      const idSet = new Set(state.selectedNodeIds);
      const copiedNodes = state.nodes
        .filter((n) => idSet.has(n.id))
        .map((n) => ({ ...n, tags: [...n.tags], position2D: { ...n.position2D } }));
      const copiedEdges = state.edges
        .filter((e) => idSet.has(e.sourceId) && idSet.has(e.targetId))
        .map((e) => ({ ...e }));
      set({ clipboard: { nodes: copiedNodes, edges: copiedEdges } });
    },

    pasteClipboard: (offset = { x: 48, y: 48 }) => {
      const state = get();
      if (state.readOnlyPreview || !state.clipboard || state.clipboard.nodes.length === 0) {
        return [];
      }
      pushUndo();

      const now = Date.now();
      const idMap = new Map<string, string>();
      const newNodes: NodeData[] = state.clipboard.nodes.map((n) => {
        const nid = createId('node');
        idMap.set(n.id, nid);
        return {
          ...n,
          id: nid,
          boardId: state.activeBoardId,
          groupId: null,
          position2D: {
            x: Math.round(n.position2D.x + offset.x),
            y: Math.round(n.position2D.y + offset.y),
          },
          createdAt: now,
          updatedAt: now,
          syncStatus: 'dirty',
        };
      });

      const newEdges: EdgeData[] = state.clipboard.edges
        .filter((e) => idMap.has(e.sourceId) && idMap.has(e.targetId))
        .map((e) => ({
          ...e,
          id: createId('edge'),
          boardId: state.activeBoardId,
          sourceId: idMap.get(e.sourceId)!,
          targetId: idMap.get(e.targetId)!,
          updatedAt: now,
          syncStatus: 'dirty',
        }));

      set({
        nodes: [...state.nodes, ...newNodes],
        edges: [...state.edges, ...newEdges],
        selectedNodeIds: newNodes.map((n) => n.id),
        selectedEdgeId: null,
        selectedGroupId: null,
        clipboard: {
          nodes: newNodes.map((n) => ({ ...n, tags: [...n.tags], position2D: { ...n.position2D } })),
          edges: newEdges.map((e) => ({ ...e })),
        },
      });

      persistSafely(upsertNodesLocal(newNodes), 'pasteClipboard-nodes');
      if (newEdges.length > 0) persistSafely(upsertEdgesLocal(newEdges), 'pasteClipboard-edges');
      notifyDirty();
      return newNodes;
    },

    duplicateNodes: (ids) => {
      if (ids.length === 0 || get().readOnlyPreview) return [];
      const state = get();
      const idSet = new Set(ids);
      const copiedNodes = state.nodes.filter((n) => idSet.has(n.id));
      const copiedEdges = state.edges.filter(
        (e) => idSet.has(e.sourceId) && idSet.has(e.targetId),
      );
      set({ clipboard: { nodes: copiedNodes, edges: copiedEdges } });
      return get().pasteClipboard({ x: 48, y: 48 });
    },

    addNode: (position2D, partial = {}) => {
      const state = get();
      if (state.readOnlyPreview) {
        return {
          id: 'readonly',
          title: '',
          color: '#38BDF8',
          tags: [],
          position2D,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
      }
      pushUndo();

      const now = Date.now();
      const colorIdx = state.nodes.length % NODE_COLOR_PALETTE.length;
      const newNode: NodeData = {
        id: createId('node'),
        boardId: partial.boardId ?? state.activeBoardId,
        title: partial.title ?? tStore().defaultNodeTitle,
        description: partial.description ?? '',
        color: partial.color ?? NODE_COLOR_PALETTE[colorIdx],
        tags: partial.tags ?? [],
        groupId: partial.groupId ?? null,
        icon: partial.icon,
        status: partial.status,
        url: partial.url,
        linkedBoardId: partial.linkedBoardId,
        collapsed: partial.collapsed,
        position2D: {
          x: Math.round(position2D.x),
          y: Math.round(position2D.y),
        },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      set((s) => ({
        nodes: [...s.nodes, newNode],
        selectedNodeIds: [newNode.id],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: newNode.id,
        statusAnnouncement: tStore().nodeCreated(newNode.title),
      }));

      persistSafely(upsertNodeLocal(newNode), 'addNode');
      notifyDirty();
      ensureNodeVisible2D(newNode.id);
      return newNode;
    },

    addChildNode: (parentId) => {
      const state = get();
      if (state.readOnlyPreview) return null;
      const parent = state.nodes.find((n) => n.id === parentId);
      if (!parent) return null;

      pushUndo();

      const existingChildEdges = state.edges.filter(
        (e) => e.sourceId === parentId && e.type === 'hierarchy',
      );
      const layoutDir = useSettingsStore.getState().preferredLayoutDirection;
      const altIndex = existingChildEdges.length;
      const spreadStep =
        altIndex === 0 ? 0 : (altIndex % 2 === 1 ? 1 : -1) * Math.ceil(altIndex / 2);

      let targetX = parent.position2D.x + 290;
      let targetY = parent.position2D.y + spreadStep * 115;

      if (layoutDir === 'TB') {
        targetX = parent.position2D.x + spreadStep * 250;
        targetY = parent.position2D.y + 150;
      } else if (layoutDir === 'BALANCED') {
        const parentIncoming = state.edges.find(
          (e) => e.targetId === parentId && e.type === 'hierarchy',
        );
        const grandParent = parentIncoming
          ? state.nodes.find((n) => n.id === parentIncoming.sourceId)
          : undefined;

        let side: 1 | -1 = 1;
        if (!grandParent) {
          side = altIndex % 2 === 0 ? 1 : -1;
          const sideCount = Math.floor(altIndex / 2);
          const sideSpread =
            sideCount === 0
              ? 0
              : (sideCount % 2 === 1 ? 1 : -1) * Math.ceil(sideCount / 2);
          targetX = parent.position2D.x + side * 300;
          targetY = parent.position2D.y + sideSpread * 115;
        } else {
          side = parent.position2D.x < grandParent.position2D.x ? -1 : 1;
          targetX = parent.position2D.x + side * 290;
          targetY = parent.position2D.y + spreadStep * 115;
        }
      }

      for (let attempt = 0; attempt < 8; attempt++) {
        const collides = state.nodes.some(
          (n) =>
            Math.abs(n.position2D.x - targetX) < 180 &&
            Math.abs(n.position2D.y - targetY) < 92,
        );
        if (!collides) break;
        if (layoutDir === 'TB') {
          targetX += 240;
        } else {
          targetY += 108;
        }
      }

      const now = Date.now();
      const isParentRoot = !state.edges.some(
        (e) => e.targetId === parentId && e.type === 'hierarchy',
      );
      const branchPalette = NODE_COLOR_PALETTE.filter(
        (c) => c.toLowerCase() !== parent.color.toLowerCase(),
      );
      const branchColor = isParentRoot
        ? (branchPalette[existingChildEdges.length % branchPalette.length] ?? parent.color)
        : parent.color;

      const newNode: NodeData = {
        id: createId('node'),
        boardId: state.activeBoardId,
        title: tStore().defaultChildTitle,
        description: '',
        color: branchColor,
        tags: [],
        groupId: parent.groupId ?? null,
        position2D: {
          x: Math.round(targetX),
          y: Math.round(targetY),
        },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      const newEdge: EdgeData = {
        id: createId('edge'),
        boardId: state.activeBoardId,
        sourceId: parent.id,
        targetId: newNode.id,
        type: 'hierarchy',
        direction: 'forward',
        color: branchColor,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      const updatedNodes = state.nodes
        .map((n) => (n.id === parentId && n.collapsed ? { ...n, collapsed: false, updatedAt: now, syncStatus: 'dirty' as const } : n))
        .concat(newNode);

      let updatedGroups = state.groups;
      const touchedGroup = parent.groupId
        ? state.groups.find((g) => g.id === parent.groupId)
        : undefined;

      if (touchedGroup) {
        const members = updatedNodes.filter((n) => n.groupId === touchedGroup.id);
        const bounds = computeGroupBounds(touchedGroup, members);
        const patchedGroup: GroupData = {
          ...touchedGroup,
          ...bounds,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        updatedGroups = state.groups.map((g) => (g.id === patchedGroup.id ? patchedGroup : g));
        persistSafely(upsertGroupLocal(patchedGroup), 'addChildNode-group');
      }

      set({
        nodes: updatedNodes,
        edges: [...state.edges, newEdge],
        groups: updatedGroups,
        selectedNodeIds: [newNode.id],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: newNode.id,
        statusAnnouncement: tStore().childAdded(parent.title),
      });

      persistSafely(upsertNodeLocal(newNode), 'addChildNode-node');
      persistSafely(upsertEdgeLocal(newEdge), 'addChildNode-edge');
      notifyDirty();
      ensureNodeVisible2D(newNode.id);
      return newNode;
    },

    addChildNodesBulk: (parentId, items) => {
      const state = get();
      if (state.readOnlyPreview || items.length === 0) return [];
      const parent = state.nodes.find((n) => n.id === parentId);
      if (!parent) return [];

      pushUndo();

      const existingChildEdges = state.edges.filter(
        (e) => e.sourceId === parentId && e.type === 'hierarchy',
      );
      const layoutDir = useSettingsStore.getState().preferredLayoutDirection;
      const isParentRoot = !state.edges.some(
        (e) => e.targetId === parentId && e.type === 'hierarchy',
      );
      const branchPalette = NODE_COLOR_PALETTE.filter(
        (c) => c.toLowerCase() !== parent.color.toLowerCase(),
      );
      const parentIncoming = state.edges.find(
        (e) => e.targetId === parentId && e.type === 'hierarchy',
      );
      const grandParent = parentIncoming
        ? state.nodes.find((n) => n.id === parentIncoming.sourceId)
        : undefined;

      const occupied: Array<{ x: number; y: number }> = state.nodes.map((n) => n.position2D);
      const now = Date.now();
      const createdNodes: NodeData[] = [];
      const createdEdges: EdgeData[] = [];

      items.forEach((item, idx) => {
        const altIndex = existingChildEdges.length + idx;
        const spreadStep =
          altIndex === 0 ? 0 : (altIndex % 2 === 1 ? 1 : -1) * Math.ceil(altIndex / 2);

        let targetX = parent.position2D.x + 290;
        let targetY = parent.position2D.y + spreadStep * 115;

        if (layoutDir === 'TB') {
          targetX = parent.position2D.x + spreadStep * 250;
          targetY = parent.position2D.y + 150;
        } else if (layoutDir === 'BALANCED') {
          if (!grandParent) {
            const side: 1 | -1 = altIndex % 2 === 0 ? 1 : -1;
            const sideCount = Math.floor(altIndex / 2);
            const sideSpread =
              sideCount === 0
                ? 0
                : (sideCount % 2 === 1 ? 1 : -1) * Math.ceil(sideCount / 2);
            targetX = parent.position2D.x + side * 300;
            targetY = parent.position2D.y + sideSpread * 115;
          } else {
            const side: 1 | -1 = parent.position2D.x < grandParent.position2D.x ? -1 : 1;
            const relIdx = idx - (items.length - 1) / 2;
            targetX = parent.position2D.x + side * 290;
            targetY =
              parent.position2D.y +
              (existingChildEdges.length === 0 ? relIdx * 110 : spreadStep * 115);
          }
        } else if (existingChildEdges.length === 0) {
          targetY = parent.position2D.y + (idx - (items.length - 1) / 2) * 110;
        }

        for (let attempt = 0; attempt < 12; attempt++) {
          const collides = occupied.some(
            (pos) => Math.abs(pos.x - targetX) < 180 && Math.abs(pos.y - targetY) < 92,
          );
          if (!collides) break;
          if (layoutDir === 'TB') targetX += 240;
          else targetY += 108;
        }

        const pos = { x: Math.round(targetX), y: Math.round(targetY) };
        occupied.push(pos);

        const branchColor = isParentRoot
          ? (branchPalette[altIndex % branchPalette.length] ?? parent.color)
          : parent.color;

        const newNode: NodeData = {
          id: createId('node'),
          boardId: state.activeBoardId,
          title: item.title,
          description: item.description ?? '',
          color: branchColor,
          tags: item.tags ?? [],
          groupId: parent.groupId ?? null,
          position2D: pos,
          createdAt: now,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        const newEdge: EdgeData = {
          id: createId('edge'),
          boardId: state.activeBoardId,
          sourceId: parent.id,
          targetId: newNode.id,
          type: 'hierarchy',
          direction: 'forward',
          color: branchColor,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        createdNodes.push(newNode);
        createdEdges.push(newEdge);
      });

      const updatedNodes = state.nodes
        .map((n) =>
          n.id === parentId && n.collapsed
            ? { ...n, collapsed: false, updatedAt: now, syncStatus: 'dirty' as const }
            : n,
        )
        .concat(createdNodes);

      let updatedGroups = state.groups;
      const touchedGroup = parent.groupId
        ? state.groups.find((g) => g.id === parent.groupId)
        : undefined;

      if (touchedGroup) {
        const members = updatedNodes.filter((n) => n.groupId === touchedGroup.id);
        const bounds = computeGroupBounds(touchedGroup, members);
        const patchedGroup: GroupData = {
          ...touchedGroup,
          ...bounds,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        updatedGroups = state.groups.map((g) => (g.id === patchedGroup.id ? patchedGroup : g));
        persistSafely(upsertGroupLocal(patchedGroup), 'addChildNodesBulk-group');
      }

      set({
        nodes: updatedNodes,
        edges: [...state.edges, ...createdEdges],
        groups: updatedGroups,
        selectedNodeIds: [createdNodes[0].id],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
        statusAnnouncement: tStore().childAdded(parent.title),
      });

      persistSafely(upsertNodesLocal(createdNodes), 'addChildNodesBulk-nodes');
      persistSafely(upsertEdgesLocal(createdEdges), 'addChildNodesBulk-edges');
      notifyDirty();
      ensureNodeVisible2D(createdNodes[0].id);
      return createdNodes;
    },

    addSiblingNode: (nodeId) => {
      const state = get();
      if (state.readOnlyPreview) return null;
      const current = state.nodes.find((n) => n.id === nodeId);
      if (!current) return null;

      const incomingHierarchy = state.edges.find(
        (e) => e.targetId === nodeId && e.type === 'hierarchy',
      );
      if (incomingHierarchy) {
        return get().addChildNode(incomingHierarchy.sourceId);
      }

      const hasOutgoingHierarchy = state.edges.some(
        (e) => e.sourceId === nodeId && e.type === 'hierarchy',
      );
      if (hasOutgoingHierarchy) {
        return get().addChildNode(nodeId);
      }

      return get().addNode(
        {
          x: current.position2D.x,
          y: current.position2D.y + 115,
        },
        {
          title: tStore().defaultSiblingTitle,
          color: current.color,
          groupId: current.groupId ?? null,
        },
      );
    },

    reparentNode: (childId, newParentId) => {
      const state = get();
      if (state.readOnlyPreview || childId === newParentId) return false;
      const child = state.nodes.find((n) => n.id === childId);
      const newParent = state.nodes.find((n) => n.id === newParentId);
      if (!child || !newParent) return false;

      // Reject if newParent is already the direct hierarchy parent
      if (
        state.edges.some(
          (e) => e.sourceId === newParentId && e.targetId === childId && e.type === 'hierarchy',
        )
      ) {
        return false;
      }

      // Guard against hierarchy cycles (newParentId inside childId's subtree)
      const queue = [childId];
      const visited = new Set<string>([childId]);
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const e of state.edges) {
          if (e.sourceId === cur && e.type === 'hierarchy' && !visited.has(e.targetId)) {
            if (e.targetId === newParentId) return false;
            visited.add(e.targetId);
            queue.push(e.targetId);
          }
        }
      }

      pushUndo();

      const now = Date.now();
      const oldIncoming = state.edges.filter(
        (e) => e.targetId === childId && e.type === 'hierarchy',
      );
      const deletedOldEdges = oldIncoming.map((e) => ({
        ...e,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));
      const oldIds = new Set(oldIncoming.map((e) => e.id));

      const existingChildCount = state.edges.filter(
        (e) => e.sourceId === newParentId && e.type === 'hierarchy' && !oldIds.has(e.id),
      ).length;
      const layoutDir = useSettingsStore.getState().preferredLayoutDirection;

      // If dropped overlapping newParent, snap cleanly beside newParent
      const overlapsParent =
        Math.abs(child.position2D.x - newParent.position2D.x) < 220 &&
        Math.abs(child.position2D.y - newParent.position2D.y) < 110;

      let nextPos = child.position2D;
      if (overlapsParent) {
        const spread =
          existingChildCount === 0
            ? 0
            : (existingChildCount % 2 === 1 ? 1 : -1) * Math.ceil(existingChildCount / 2);
        let tx = newParent.position2D.x + 290;
        let ty = newParent.position2D.y + spread * 115;
        if (layoutDir === 'TB') {
          tx = newParent.position2D.x + spread * 250;
          ty = newParent.position2D.y + 150;
        } else if (layoutDir === 'BALANCED') {
          const pIn = state.edges.find(
            (e) => e.targetId === newParentId && e.type === 'hierarchy' && !oldIds.has(e.id),
          );
          const gp = pIn ? state.nodes.find((n) => n.id === pIn.sourceId) : undefined;
          const side: 1 | -1 = gp
            ? newParent.position2D.x < gp.position2D.x
              ? -1
              : 1
            : existingChildCount % 2 === 0
              ? 1
              : -1;
          tx = newParent.position2D.x + side * 290;
        }
        for (let attempt = 0; attempt < 8; attempt++) {
          const collides = state.nodes.some(
            (n) =>
              n.id !== childId &&
              Math.abs(n.position2D.x - tx) < 180 &&
              Math.abs(n.position2D.y - ty) < 92,
          );
          if (!collides) break;
          if (layoutDir === 'TB') tx += 240;
          else ty += 108;
        }
        nextPos = { x: Math.round(tx), y: Math.round(ty) };
      }

      const newEdge: EdgeData = {
        id: createId('edge'),
        boardId: state.activeBoardId,
        sourceId: newParentId,
        targetId: childId,
        type: 'hierarchy',
        direction: 'forward',
        color: newParent.color,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      const nextNodes = state.nodes.map((n) => {
        if (n.id === childId) {
          return { ...n, position2D: nextPos, updatedAt: now, syncStatus: 'dirty' as const };
        }
        if (n.id === newParentId && n.collapsed) {
          return { ...n, collapsed: false, updatedAt: now, syncStatus: 'dirty' as const };
        }
        return n;
      });

      const nextEdges = state.edges.filter((e) => !oldIds.has(e.id)).concat(newEdge);

      set({
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeIds: [childId],
        selectedEdgeId: null,
        selectedGroupId: null,
        statusAnnouncement: tStore().childAdded(newParent.title),
      });

      const changedNodes = nextNodes.filter((n) => n.id === childId || (n.id === newParentId && newParent.collapsed));
      persistSafely(upsertNodesLocal(changedNodes), 'reparentNode-nodes');
      persistSafely(upsertEdgesLocal([...deletedOldEdges, newEdge]), 'reparentNode-edges');
      notifyDirty();
      return true;
    },

    updateNode: (id, patch) => {
      const state = get();
      if (state.readOnlyPreview) return;
      if (!state.nodes.some((n) => n.id === id)) return;

      const isTextEdit = 'title' in patch || 'description' in patch || 'url' in patch;
      pushUndo(isTextEdit ? `node:${id}` : undefined);

      const now = Date.now();
      let updatedNode: NodeData | null = null;

      const updatedNodes = state.nodes.map((node) => {
        if (node.id !== id) return node;
        updatedNode = {
          ...node,
          ...patch,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        return updatedNode;
      });

      if (!updatedNode) return;

      let updatedGroups = state.groups;
      if ('groupId' in patch) {
        const affectedGroupIds = new Set<string>();
        const prevNode = state.nodes.find((n) => n.id === id);
        if (prevNode?.groupId) affectedGroupIds.add(prevNode.groupId);
        if (patch.groupId) affectedGroupIds.add(patch.groupId);

        const changedGroups: GroupData[] = [];
        updatedGroups = state.groups.map((grp) => {
          if (!affectedGroupIds.has(grp.id)) return grp;
          const members = updatedNodes.filter((n) => n.groupId === grp.id);
          const bounds = computeGroupBounds(grp, members);
          const nextGrp: GroupData = {
            ...grp,
            ...bounds,
            updatedAt: now,
            syncStatus: 'dirty',
          };
          changedGroups.push(nextGrp);
          return nextGrp;
        });
        if (changedGroups.length > 0) {
          persistSafely(upsertGroupsLocal(changedGroups), 'updateNode-groups');
        }
      }

      set({ nodes: updatedNodes, groups: updatedGroups });
      persistSafely(upsertNodeLocal(updatedNode), 'updateNode');
      notifyDirty();
    },

    updateNodesBulk: (ids, patch) => {
      const state = get();
      if (state.readOnlyPreview || ids.length === 0) return;
      const idSet = new Set(ids);
      const hasAny = state.nodes.some((n) => idSet.has(n.id));
      if (!hasAny) return;

      pushUndo();

      const now = Date.now();
      const changedNodes: NodeData[] = [];
      const affectedGroupIds = new Set<string>();

      const updatedNodes = state.nodes.map((node) => {
        if (!idSet.has(node.id)) return node;
        if ('groupId' in patch) {
          if (node.groupId) affectedGroupIds.add(node.groupId);
          if (patch.groupId) affectedGroupIds.add(patch.groupId);
        }
        const next: NodeData = {
          ...node,
          ...patch,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedNodes.push(next);
        return next;
      });

      let updatedGroups = state.groups;
      if ('groupId' in patch && affectedGroupIds.size > 0) {
        const changedGroups: GroupData[] = [];
        updatedGroups = state.groups.map((grp) => {
          if (!affectedGroupIds.has(grp.id)) return grp;
          const members = updatedNodes.filter((n) => n.groupId === grp.id);
          const bounds = computeGroupBounds(grp, members);
          const nextGrp: GroupData = {
            ...grp,
            ...bounds,
            updatedAt: now,
            syncStatus: 'dirty',
          };
          changedGroups.push(nextGrp);
          return nextGrp;
        });
        if (changedGroups.length > 0) {
          persistSafely(upsertGroupsLocal(changedGroups), 'updateNodesBulk-groups');
        }
      }

      set({ nodes: updatedNodes, groups: updatedGroups });
      persistSafely(upsertNodesLocal(changedNodes), 'updateNodesBulk-nodes');
      notifyDirty();
    },

    toggleSubtreeCollapse: (nodeId) => {
      const state = get();
      if (state.readOnlyPreview) return;
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return;
      get().updateNode(nodeId, { collapsed: !target.collapsed });
    },

    moveNodes: (updates, persist = false) => {
      if (updates.length === 0 || get().readOnlyPreview) return;
      const now = Date.now();
      const posMap = new Map(updates.map((u) => [u.id, u.position2D]));
      const state = get();
      const affectedGroupIds = new Set<string>();

      const changedNodes: NodeData[] = [];
      const nextNodes = state.nodes.map((node) => {
        const nextPos = posMap.get(node.id);
        if (!nextPos) return node;
        if (node.groupId) affectedGroupIds.add(node.groupId);
        const updated: NodeData = {
          ...node,
          position2D: {
            x: Math.round(nextPos.x),
            y: Math.round(nextPos.y),
          },
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedNodes.push(updated);
        return updated;
      });

      const changedGroups: GroupData[] = [];
      const nextGroups = state.groups.map((grp) => {
        if (!affectedGroupIds.has(grp.id) || grp.collapsed) return grp;
        const members = nextNodes.filter((n) => n.groupId === grp.id);
        const bounds = computeGroupBounds(grp, members);
        const updatedGrp: GroupData = {
          ...grp,
          ...bounds,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedGroups.push(updatedGrp);
        return updatedGrp;
      });

      set({ nodes: nextNodes, groups: nextGroups });

      if (persist) {
        persistSafely(upsertNodesLocal(changedNodes), 'moveNodes-nodes');
        if (changedGroups.length > 0) {
          persistSafely(upsertGroupsLocal(changedGroups), 'moveNodes-groups');
        }
        notifyDirty();
      }
    },

    commitNodePositions: (ids) => {
      if (ids.length === 0 || get().readOnlyPreview) return;
      const state = get();
      if (state.dragSnapshot) {
        set({
          past: [...state.past, state.dragSnapshot].slice(-MAX_HISTORY_STEPS),
          future: [],
          dragSnapshot: null,
        });
      }
      const idSet = new Set(ids);
      const nodesToSave = state.nodes.filter((n) => idSet.has(n.id));
      const groupIds = new Set(
        nodesToSave.map((n) => n.groupId).filter((gid): gid is string => Boolean(gid)),
      );
      const groupsToSave = state.groups.filter((g) => groupIds.has(g.id));
      persistSafely(upsertNodesLocal(nodesToSave), 'commitNodePositions-nodes');
      if (groupsToSave.length > 0) {
        persistSafely(upsertGroupsLocal(groupsToSave), 'commitNodePositions-groups');
      }
      notifyDirty();
    },

    deleteNodes: (ids) => {
      if (ids.length === 0 || get().readOnlyPreview) return;
      pushUndo();

      const now = Date.now();
      const idSet = new Set(ids);
      const state = get();

      const deletedNodes = state.nodes
        .filter((n) => idSet.has(n.id))
        .map((n) => ({ ...n, updatedAt: now, syncStatus: 'deleted' as const }));
      const remainingNodes = state.nodes.filter((n) => !idSet.has(n.id));

      const deletedEdges = state.edges
        .filter((e) => idSet.has(e.sourceId) || idSet.has(e.targetId))
        .map((e) => ({ ...e, updatedAt: now, syncStatus: 'deleted' as const }));
      const remainingEdges = state.edges.filter(
        (e) => !idSet.has(e.sourceId) && !idSet.has(e.targetId),
      );

      const updatedGroups: GroupData[] = [];
      const deletedGroups: GroupData[] = [];
      const remainingGroups: GroupData[] = [];

      for (const grp of state.groups) {
        const members = remainingNodes.filter((n) => n.groupId === grp.id);
        if (members.length === 0) {
          deletedGroups.push({ ...grp, updatedAt: now, syncStatus: 'deleted' });
        } else {
          const bounds = computeGroupBounds(grp, members);
          const nextGrp: GroupData = {
            ...grp,
            ...bounds,
            updatedAt: now,
            syncStatus: 'dirty',
          };
          updatedGroups.push(nextGrp);
          remainingGroups.push(nextGrp);
        }
      }

      const nextPresOrder = state.presentationMode
        ? state.presentationOrder.filter((pid) => !idSet.has(pid))
        : state.presentationOrder;
      const nextPresActive = state.presentationMode && nextPresOrder.length > 0;
      const nextPresIdx = nextPresActive
        ? Math.min(state.presentationIndex, nextPresOrder.length - 1)
        : 0;

      set({
        nodes: remainingNodes,
        edges: remainingEdges,
        groups: remainingGroups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
        inspectorOpen: false,
        presentationMode: nextPresActive,
        presentationOrder: nextPresActive ? nextPresOrder : [],
        presentationIndex: nextPresIdx,
        statusAnnouncement: tStore().nodesDeleted(deletedNodes.length),
      });

      persistSafely(upsertNodesLocal(deletedNodes), 'deleteNodes-nodes');
      persistSafely(upsertEdgesLocal(deletedEdges), 'deleteNodes-edges');
      persistSafely(upsertGroupsLocal([...updatedGroups, ...deletedGroups]), 'deleteNodes-groups');
      notifyDirty();
    },

    addEdge: (sourceId, targetId, partial = {}) => {
      const state = get();
      if (state.readOnlyPreview) return null;
      if (sourceId === targetId) return null;
      const exists = state.edges.some(
        (e) => e.sourceId === sourceId && e.targetId === targetId,
      );
      if (exists) return null;

      pushUndo();

      const now = Date.now();
      const sourceNode = state.nodes.find((n) => n.id === sourceId);
      const newEdge: EdgeData = {
        id: createId('edge'),
        boardId: state.activeBoardId,
        sourceId,
        targetId,
        label: partial.label ?? '',
        type: partial.type ?? 'relation',
        direction: partial.direction ?? 'forward',
        color: partial.color ?? sourceNode?.color ?? '#38BDF8',
        updatedAt: now,
        syncStatus: 'dirty',
      };

      set({
        edges: [...state.edges, newEdge],
        selectedEdgeId: newEdge.id,
        selectedNodeIds: [],
        selectedGroupId: null,
        statusAnnouncement: tStore().edgeCreated,
      });

      persistSafely(upsertEdgeLocal(newEdge), 'addEdge');
      notifyDirty();
      return newEdge;
    },

    addEdgesBulk: (items) => {
      const state = get();
      if (state.readOnlyPreview || items.length === 0) return [];
      const existingPairs = new Set(state.edges.map((e) => `${e.sourceId}->${e.targetId}`));
      const nodeIds = new Set(state.nodes.map((n) => n.id));
      const now = Date.now();
      const created: EdgeData[] = [];

      for (const item of items) {
        if (
          item.sourceId === item.targetId ||
          !nodeIds.has(item.sourceId) ||
          !nodeIds.has(item.targetId)
        ) {
          continue;
        }
        const key = `${item.sourceId}->${item.targetId}`;
        if (existingPairs.has(key)) continue;
        existingPairs.add(key);
        created.push({
          id: createId('edge'),
          boardId: state.activeBoardId,
          sourceId: item.sourceId,
          targetId: item.targetId,
          label: item.label ?? '',
          type: item.type ?? 'relation',
          direction: item.direction ?? 'forward',
          color: item.color ?? '#A855F7',
          updatedAt: now,
          syncStatus: 'dirty',
        });
      }

      if (created.length === 0) return [];
      pushUndo();
      set({ edges: [...state.edges, ...created] });
      persistSafely(upsertEdgesLocal(created), 'addEdgesBulk');
      notifyDirty();
      return created;
    },

    updateEdge: (id, patch) => {
      const state = get();
      if (state.readOnlyPreview) return;
      if (!state.edges.some((e) => e.id === id)) return;

      pushUndo('label' in patch ? `edge:${id}` : undefined);

      const now = Date.now();
      let updatedEdge: EdgeData | null = null;
      const nextEdges = state.edges.map((edge) => {
        if (edge.id !== id) return edge;
        updatedEdge = {
          ...edge,
          ...patch,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        return updatedEdge;
      });

      if (!updatedEdge) return;
      set({ edges: nextEdges });
      persistSafely(upsertEdgeLocal(updatedEdge), 'updateEdge');
      notifyDirty();
    },

    deleteEdge: (id) => {
      const state = get();
      if (state.readOnlyPreview) return;
      const target = state.edges.find((e) => e.id === id);
      if (!target) return;

      pushUndo();
      const now = Date.now();
      const deleted: EdgeData = {
        ...target,
        updatedAt: now,
        syncStatus: 'deleted',
      };

      set((s) => ({
        edges: s.edges.filter((e) => e.id !== id),
        selectedEdgeId: s.selectedEdgeId === id ? null : s.selectedEdgeId,
        inspectorOpen: s.selectedEdgeId === id ? false : s.inspectorOpen,
        statusAnnouncement: tStore().edgeDeleted,
      }));

      persistSafely(upsertEdgeLocal(deleted), 'deleteEdge');
      notifyDirty();
    },

    createGroupFromSelection: (nodeIds, name) => {
      const state = get();
      if (state.readOnlyPreview) return null;
      const uniqueIds = Array.from(new Set(nodeIds));
      const members = state.nodes.filter((n) => uniqueIds.includes(n.id));
      if (members.length < 2) return null;

      pushUndo();

      const now = Date.now();
      const groupColor =
        members[0]?.color ??
        NODE_COLOR_PALETTE[state.groups.length % NODE_COLOR_PALETTE.length];

      const draftGroup: GroupData = {
        id: createId('grp'),
        boardId: state.activeBoardId,
        name: name ?? tStore().defaultGroupName(state.groups.length + 1),
        color: groupColor,
        collapsed: false,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      const bounds = computeGroupBounds(draftGroup, members);
      const newGroup: GroupData = {
        ...draftGroup,
        ...bounds,
      };

      const previousGroupIds = new Set(
        members.map((m) => m.groupId).filter((gid): gid is string => Boolean(gid)),
      );
      const memberSet = new Set(uniqueIds);
      const changedNodes: NodeData[] = [];
      const nextNodes = state.nodes.map((node) => {
        if (!memberSet.has(node.id)) return node;
        const updated: NodeData = {
          ...node,
          groupId: newGroup.id,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedNodes.push(updated);
        return updated;
      });

      const updatedOldGroups: GroupData[] = [];
      const deletedOldGroups: GroupData[] = [];
      const nextGroups: GroupData[] = [];

      for (const grp of state.groups) {
        if (!previousGroupIds.has(grp.id)) {
          nextGroups.push(grp);
          continue;
        }
        const remainingMembers = nextNodes.filter((n) => n.groupId === grp.id);
        if (remainingMembers.length === 0) {
          deletedOldGroups.push({ ...grp, updatedAt: now, syncStatus: 'deleted' });
        } else {
          const shrunk: GroupData = {
            ...grp,
            ...computeGroupBounds(grp, remainingMembers),
            updatedAt: now,
            syncStatus: 'dirty',
          };
          updatedOldGroups.push(shrunk);
          nextGroups.push(shrunk);
        }
      }
      nextGroups.push(newGroup);

      set({
        nodes: nextNodes,
        groups: nextGroups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: newGroup.id,
        statusAnnouncement: tStore().groupCreated(members.length, newGroup.name),
      });

      persistSafely(
        upsertGroupsLocal([newGroup, ...updatedOldGroups, ...deletedOldGroups]),
        'createGroupFromSelection-groups',
      );
      persistSafely(upsertNodesLocal(changedNodes), 'createGroupFromSelection-nodes');
      notifyDirty();
      return newGroup;
    },

    updateGroup: (id, patch) => {
      const state = get();
      if (state.readOnlyPreview) return;
      if (!state.groups.some((g) => g.id === id)) return;

      pushUndo('name' in patch ? `grp:${id}` : undefined);

      const now = Date.now();
      let updatedGroup: GroupData | null = null;
      const nextGroups = state.groups.map((grp) => {
        if (grp.id !== id) return grp;
        updatedGroup = {
          ...grp,
          ...patch,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        return updatedGroup;
      });

      if (!updatedGroup) return;
      set({ groups: nextGroups });
      persistSafely(upsertGroupLocal(updatedGroup), 'updateGroup');
      notifyDirty();
    },

    moveGroup: (id, dx, dy, persist = false) => {
      if ((dx === 0 && dy === 0) || get().readOnlyPreview) return;
      const now = Date.now();
      const state = get();
      const group = state.groups.find((g) => g.id === id);
      if (!group) return;

      const updatedGroup: GroupData = {
        ...group,
        position2D: {
          x: Math.round((group.position2D?.x ?? 0) + dx),
          y: Math.round((group.position2D?.y ?? 0) + dy),
        },
        updatedAt: now,
        syncStatus: 'dirty',
      };

      const changedNodes: NodeData[] = [];
      const nextNodes = state.nodes.map((node) => {
        if (node.groupId !== id) return node;
        const updated: NodeData = {
          ...node,
          position2D: {
            x: Math.round(node.position2D.x + dx),
            y: Math.round(node.position2D.y + dy),
          },
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedNodes.push(updated);
        return updated;
      });

      set({
        groups: state.groups.map((g) => (g.id === id ? updatedGroup : g)),
        nodes: nextNodes,
      });

      if (persist) {
        persistSafely(upsertGroupLocal(updatedGroup), 'moveGroup-group');
        persistSafely(upsertNodesLocal(changedNodes), 'moveGroup-nodes');
        notifyDirty();
      }
    },

    commitGroupMove: (id) => {
      const state = get();
      if (state.readOnlyPreview) return;
      if (state.dragSnapshot) {
        set({
          past: [...state.past, state.dragSnapshot].slice(-MAX_HISTORY_STEPS),
          future: [],
          dragSnapshot: null,
        });
      }
      const group = state.groups.find((g) => g.id === id);
      if (!group) return;
      const members = state.nodes.filter((n) => n.groupId === id);
      persistSafely(upsertGroupLocal(group), 'commitGroupMove-group');
      if (members.length > 0) persistSafely(upsertNodesLocal(members), 'commitGroupMove-nodes');
      notifyDirty();
    },

    toggleGroupCollapsed: (id) => {
      const state = get();
      if (state.readOnlyPreview) return;
      const group = state.groups.find((g) => g.id === id);
      if (!group) return;

      pushUndo();

      const now = Date.now();
      const nextCollapsed = !group.collapsed;
      const members = state.nodes.filter((n) => n.groupId === id);
      const bounds = !nextCollapsed ? computeGroupBounds(group, members) : {};

      const updated: GroupData = {
        ...group,
        ...bounds,
        collapsed: nextCollapsed,
        updatedAt: now,
        syncStatus: 'dirty',
      };

      set({
        groups: state.groups.map((g) => (g.id === id ? updated : g)),
        statusAnnouncement: nextCollapsed
          ? tStore().groupCollapsed(group.name)
          : tStore().groupExpanded(group.name),
      });

      persistSafely(upsertGroupLocal(updated), 'toggleGroupCollapsed');
      notifyDirty();
    },

    setAllGroupsCollapsed: (collapsed) => {
      const state = get();
      if (state.readOnlyPreview) return;
      const toChange = state.groups.filter((g) => g.collapsed !== collapsed);
      if (toChange.length === 0) return;

      pushUndo();

      const now = Date.now();
      const changedGroups: GroupData[] = [];
      const nextGroups = state.groups.map((grp) => {
        if (grp.collapsed === collapsed) return grp;
        const members = state.nodes.filter((n) => n.groupId === grp.id);
        const bounds = !collapsed ? computeGroupBounds(grp, members) : {};
        const updated: GroupData = {
          ...grp,
          ...bounds,
          collapsed,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedGroups.push(updated);
        return updated;
      });

      set({
        groups: nextGroups,
        statusAnnouncement: collapsed
          ? tStore().groupAllCollapsed
          : tStore().groupAllExpanded,
      });

      persistSafely(upsertGroupsLocal(changedGroups), 'setAllGroupsCollapsed');
      notifyDirty();
    },

    ungroup: (id) => {
      const state = get();
      if (state.readOnlyPreview) return;
      const group = state.groups.find((g) => g.id === id);
      if (!group) return;

      pushUndo();

      const now = Date.now();
      const changedNodes: NodeData[] = [];
      const nextNodes = state.nodes.map((node) => {
        if (node.groupId !== id) return node;
        const updated: NodeData = {
          ...node,
          groupId: null,
          updatedAt: now,
          syncStatus: 'dirty',
        };
        changedNodes.push(updated);
        return updated;
      });

      const deletedGroup: GroupData = {
        ...group,
        updatedAt: now,
        syncStatus: 'deleted',
      };

      set({
        nodes: nextNodes,
        groups: state.groups.filter((g) => g.id !== id),
        selectedGroupId: state.selectedGroupId === id ? null : state.selectedGroupId,
        inspectorOpen: state.selectedGroupId === id ? false : state.inspectorOpen,
        statusAnnouncement: tStore().groupUngrouped(group.name),
      });

      persistSafely(upsertNodesLocal(changedNodes), 'ungroup-nodes');
      persistSafely(upsertGroupLocal(deletedGroup), 'ungroup-group');
      notifyDirty();
    },

    deleteGroupAndMembers: (id) => {
      const state = get();
      if (state.readOnlyPreview) return;
      const group = state.groups.find((g) => g.id === id);
      if (!group) return;

      const memberIds = state.nodes.filter((n) => n.groupId === id).map((n) => n.id);
      if (memberIds.length > 0) {
        get().deleteNodes(memberIds);
      } else {
        pushUndo();
        const deletedGroup: GroupData = {
          ...group,
          updatedAt: Date.now(),
          syncStatus: 'deleted',
        };
        set({
          groups: state.groups.filter((g) => g.id !== id),
          selectedGroupId: null,
          inspectorOpen: false,
        });
        persistSafely(upsertGroupLocal(deletedGroup), 'deleteGroupAndMembers');
        notifyDirty();
      }
    },

    applyAutoLayout: (direction = useSettingsStore.getState().preferredLayoutDirection, nodeSizes) => {
      const state = get();
      if (state.nodes.length === 0 || state.readOnlyPreview) return;

      pushUndo();
      useSettingsStore.getState().setPreferredLayoutDirection(direction);

      const now = Date.now();
      const { nodePositions, groupBounds } = computeDagreLayout(
        state.nodes,
        state.edges,
        state.groups,
        direction,
        nodeSizes,
      );

      const nextNodes = state.nodes.map((node) => ({
        ...node,
        position2D: nodePositions.get(node.id) ?? node.position2D,
        updatedAt: now,
        syncStatus: 'dirty' as const,
      }));

      const nextGroups = state.groups.map((grp) => {
        const bounds = groupBounds.get(grp.id);
        return {
          ...grp,
          ...(bounds ?? {}),
          updatedAt: now,
          syncStatus: 'dirty' as const,
        };
      });

      set({
        nodes: nextNodes,
        groups: nextGroups,
        fitViewTrigger: state.fitViewTrigger + 1,
        statusAnnouncement: tStore().layoutApplied(direction),
      });

      persistSafely(upsertNodesLocal(nextNodes), 'applyAutoLayout-nodes');
      persistSafely(upsertGroupsLocal(nextGroups), 'applyAutoLayout-groups');
      notifyDirty();
    },

    importGraph: async (payload, mode, newBoardName) => {
      const now = Date.now();
      const state = get();

      if (mode === 'new-board') {
        const board = await get().createBoard(
          newBoardName || payload.nodes[0]?.title || `Mindmap ${state.boards.length + 1}`,
          { seedRoot: false },
        );

        const groupIdMap = new Map<string, string>();
        const nodeIdMap = new Map<string, string>();

        const nextGroups: GroupData[] = payload.groups.map((g) => {
          const nid = createId('grp');
          groupIdMap.set(g.id, nid);
          return { ...g, id: nid, boardId: board.id, updatedAt: now, syncStatus: 'dirty' };
        });

        const nextNodes: NodeData[] = payload.nodes.map((n) => {
          const nid = createId('node');
          nodeIdMap.set(n.id, nid);
          return {
            ...n,
            id: nid,
            boardId: board.id,
            groupId: n.groupId ? (groupIdMap.get(n.groupId) ?? null) : null,
            updatedAt: now,
            syncStatus: 'dirty',
          };
        });

        const nextEdges: EdgeData[] = payload.edges
          .filter((e) => nodeIdMap.has(e.sourceId) && nodeIdMap.has(e.targetId))
          .map((e) => ({
            ...e,
            id: createId('edge'),
            boardId: board.id,
            sourceId: nodeIdMap.get(e.sourceId)!,
            targetId: nodeIdMap.get(e.targetId)!,
            updatedAt: now,
            syncStatus: 'dirty',
          }));

        await upsertGroupsLocal(nextGroups);
        await upsertNodesLocal(nextNodes);
        await upsertEdgesLocal(nextEdges);

        set((s) => ({
          nodes: nextNodes,
          edges: nextEdges,
          groups: nextGroups,
          selectedNodeIds: [],
          selectedEdgeId: null,
          selectedGroupId: null,
          editingNodeId: null,
          readOnlyPreview: null,
          fitViewTrigger: s.fitViewTrigger + 1,
          statusAnnouncement: tStore().importedReplace(nextNodes.length),
        }));
        notifyDirty();
        return;
      }

      if (state.readOnlyPreview) {
        set({ readOnlyPreview: null });
      }

      pushUndo();

      if (mode === 'replace') {
        const boardId = state.activeBoardId;
        const deletedNodes = state.nodes.map((n) => ({
          ...n,
          boardId: n.boardId ?? boardId,
          updatedAt: now,
          syncStatus: 'deleted' as const,
        }));
        const deletedEdges = state.edges.map((e) => ({
          ...e,
          boardId: e.boardId ?? boardId,
          updatedAt: now,
          syncStatus: 'deleted' as const,
        }));
        const deletedGroups = state.groups.map((g) => ({
          ...g,
          boardId: g.boardId ?? boardId,
          updatedAt: now,
          syncStatus: 'deleted' as const,
        }));

        const nextNodes = payload.nodes.map((n) => ({
          ...n,
          boardId,
          syncStatus: 'dirty' as const,
        }));
        const nextEdges = payload.edges.map((e) => ({
          ...e,
          boardId,
          syncStatus: 'dirty' as const,
        }));
        const nextGroups = payload.groups.map((g) => ({
          ...g,
          boardId,
          syncStatus: 'dirty' as const,
        }));

        await replaceBoardLocal(
          boardId,
          [...deletedNodes.filter((d) => !nextNodes.some((n) => n.id === d.id)), ...nextNodes],
          [...deletedEdges.filter((d) => !nextEdges.some((e) => e.id === d.id)), ...nextEdges],
          [...deletedGroups.filter((d) => !nextGroups.some((g) => g.id === d.id)), ...nextGroups],
        );

        set({
          nodes: nextNodes,
          edges: nextEdges,
          groups: nextGroups,
          selectedNodeIds: [],
          selectedEdgeId: null,
          selectedGroupId: null,
          editingNodeId: null,
          fitViewTrigger: state.fitViewTrigger + 1,
          statusAnnouncement: tStore().importedReplace(nextNodes.length),
        });
        notifyDirty();
        return;
      }

      // Merge mode: remap IDs to avoid collisions
      const boardId = state.activeBoardId;
      const idMap = new Map<string, string>();
      const groupIdMap = new Map<string, string>();

      const mergedGroups: GroupData[] = payload.groups.map((g) => {
        const newId = createId('grp');
        groupIdMap.set(g.id, newId);
        return { ...g, id: newId, boardId, updatedAt: now, syncStatus: 'dirty' };
      });

      const mergedNodes: NodeData[] = payload.nodes.map((n) => {
        const newId = createId('node');
        idMap.set(n.id, newId);
        return {
          ...n,
          id: newId,
          boardId,
          groupId: n.groupId ? (groupIdMap.get(n.groupId) ?? null) : null,
          position2D: {
            x: n.position2D.x + 80,
            y: n.position2D.y + 80,
          },
          updatedAt: now,
          syncStatus: 'dirty',
        };
      });

      const mergedEdges: EdgeData[] = payload.edges
        .filter((e) => idMap.has(e.sourceId) && idMap.has(e.targetId))
        .map((e) => ({
          ...e,
          id: createId('edge'),
          boardId,
          sourceId: idMap.get(e.sourceId)!,
          targetId: idMap.get(e.targetId)!,
          updatedAt: now,
          syncStatus: 'dirty',
        }));

      await upsertGroupsLocal(mergedGroups);
      await upsertNodesLocal(mergedNodes);
      await upsertEdgesLocal(mergedEdges);

      set({
        nodes: [...state.nodes, ...mergedNodes],
        edges: [...state.edges, ...mergedEdges],
        groups: [...state.groups, ...mergedGroups],
        fitViewTrigger: state.fitViewTrigger + 1,
        statusAnnouncement: tStore().importedMerge(mergedNodes.length),
      });
      notifyDirty();
    },

    applyRemoteChanges: (remote) => {
      const mergeList = <T extends { id: string; updatedAt: number; syncStatus?: string }>(
        localActive: T[],
        remoteList: T[],
      ): T[] => {
        const map = new Map<string, T>(localActive.map((item) => [item.id, item]));
        for (const r of remoteList) {
          const existing = map.get(r.id);
          if (!existing || r.updatedAt >= existing.updatedAt) {
            if (r.syncStatus === 'deleted') {
              map.delete(r.id);
            } else {
              map.set(r.id, { ...r, syncStatus: 'synced' });
            }
          }
        }
        return Array.from(map.values()).filter((item) => item.syncStatus !== 'deleted');
      };

      set((state) => {
        if (state.readOnlyPreview) return state;
        const boardId = state.activeBoardId;
        const matchesBoard = (itemBoardId?: string) =>
          (itemBoardId ?? DEFAULT_BOARD_ID) === boardId;

        const nextBoards = remote.boards
          ? mergeList(state.boards, remote.boards)
          : state.boards;

        return {
          boards: nextBoards,
          nodes: mergeList(
            state.nodes,
            remote.nodes.filter((n) => matchesBoard(n.boardId)),
          ),
          edges: mergeList(
            state.edges,
            remote.edges.filter((e) => matchesBoard(e.boardId)),
          ),
          groups: mergeList(
            state.groups,
            remote.groups.filter((g) => matchesBoard(g.boardId)),
          ),
        };
      });
    },

    enterReadOnlyPreview: (preview) => {
      set((state) => ({
        readOnlyPreview: preview,
        nodes: preview.snapshot.nodes,
        edges: preview.snapshot.edges,
        groups: preview.snapshot.groups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
        lassoMode: false,
        fitViewTrigger: state.fitViewTrigger + 1,
      }));
    },

    exitReadOnlyPreview: async () => {
      const state = get();
      if (!state.readOnlyPreview) return;
      const { nodes, edges, groups } = await loadActiveGraph(state.activeBoardId);
      set((s) => ({
        readOnlyPreview: null,
        nodes,
        edges,
        groups,
        selectedNodeIds: [],
        selectedEdgeId: null,
        selectedGroupId: null,
        fitViewTrigger: s.fitViewTrigger + 1,
      }));
    },

    cloneReadOnlyPreviewToNewBoard: async () => {
      const preview = get().readOnlyPreview;
      if (!preview) return;
      await get().importGraph(preview.snapshot, 'new-board', preview.title);
    },

    startPresentation: (startNodeId) => {
      const state = get();
      const order = computePresentationOrder(state.nodes, state.edges, startNodeId);
      if (order.length === 0) return;
      set({
        presentationMode: true,
        presentationOrder: order,
        presentationIndex: 0,
        studyMode: false,
        selectedNodeIds: [order[0]],
        selectedEdgeId: null,
        selectedGroupId: null,
        editingNodeId: null,
        lassoMode: false,
      });
    },

    stopPresentation: () => {
      set({ presentationMode: false, presentationOrder: [], presentationIndex: 0 });
    },

    stepPresentation: (delta) => {
      const state = get();
      if (!state.presentationMode || state.presentationOrder.length === 0) return;
      const nextIdx = Math.max(
        0,
        Math.min(state.presentationOrder.length - 1, state.presentationIndex + delta),
      );
      const nodeId = state.presentationOrder[nextIdx];
      set({
        presentationIndex: nextIdx,
        selectedNodeIds: [nodeId],
        selectedEdgeId: null,
        selectedGroupId: null,
      });
    },

    goToPresentationIndex: (index) => {
      const state = get();
      if (!state.presentationMode || state.presentationOrder.length === 0) return;
      const clamped = Math.max(0, Math.min(state.presentationOrder.length - 1, index));
      const nodeId = state.presentationOrder[clamped];
      set({
        presentationIndex: clamped,
        selectedNodeIds: [nodeId],
        selectedEdgeId: null,
        selectedGroupId: null,
      });
    },

    toggleStudyMode: () => {
      set((state) => {
        const nextStudy = !state.studyMode;
        return {
          studyMode: nextStudy,
          revealedStudyNodeIds: [],
          presentationMode: nextStudy ? false : state.presentationMode,
          presentationOrder: nextStudy ? [] : state.presentationOrder,
          presentationIndex: nextStudy ? 0 : state.presentationIndex,
        };
      });
    },

    toggleRevealStudyNode: (nodeId) => {
      set((state) => {
        const exists = state.revealedStudyNodeIds.includes(nodeId);
        return {
          revealedStudyNodeIds: exists
            ? state.revealedStudyNodeIds.filter((id) => id !== nodeId)
            : [...state.revealedStudyNodeIds, nodeId],
        };
      });
    },

    revealAllStudyNodes: () => {
      set((state) => ({
        revealedStudyNodeIds: state.nodes.map((n) => n.id),
      }));
    },

    resetStudyReveal: () => {
      set({ revealedStudyNodeIds: [] });
    },
  };
});

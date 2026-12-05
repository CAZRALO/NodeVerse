import { create } from 'zustand';
import {
  loadActiveGraph,
  replaceAllLocal,
  seedStarterGraphIfNeeded,
  upsertEdgeLocal,
  upsertEdgesLocal,
  upsertGroupLocal,
  upsertGroupsLocal,
  upsertNodeLocal,
  upsertNodesLocal,
} from '../db/localDb';
import {
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GroupData,
  type LayoutDirection,
  type NodeData,
  type ViewMode,
} from '../types/graph';
import { computeDagreLayout, computeGroupBounds } from '../utils/autoLayout';

let dirtyNotifier: (() => void) | null = null;
export function registerGraphDirtyListener(cb: () => void): void {
  dirtyNotifier = cb;
}

function notifyDirty(): void {
  if (dirtyNotifier) dirtyNotifier();
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface GraphState {
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
  viewMode: ViewMode;
  selectedNodeIds: string[];
  selectedEdgeId: string | null;
  selectedGroupId: string | null;
  editingNodeId: string | null;
  lassoMode: boolean;
  searchQuery: string;
  inspectorOpen: boolean;
  initialized: boolean;
  fitViewTrigger: number;
  focusNode3DTrigger: { nodeId: string; ts: number } | null;
  statusAnnouncement: string;

  initFromDb: () => Promise<void>;
  setViewMode: (mode: ViewMode) => void;
  setSelectedNodes: (ids: string[]) => void;
  selectSingleNode: (id: string | null, openInspector?: boolean) => void;
  selectEdge: (id: string | null, openInspector?: boolean) => void;
  selectGroup: (id: string | null, openInspector?: boolean) => void;
  clearSelection: () => void;
  setEditingNodeId: (id: string | null) => void;
  setLassoMode: (active: boolean) => void;
  setSearchQuery: (query: string) => void;
  setInspectorOpen: (open: boolean) => void;
  triggerFitView: () => void;
  focusNodeIn3D: (nodeId: string) => void;
  announce: (msg: string) => void;

  addNode: (position2D: { x: number; y: number }, partial?: Partial<NodeData>) => NodeData;
  addChildNode: (parentId: string) => NodeData | null;
  addSiblingNode: (nodeId: string) => NodeData | null;
  updateNode: (id: string, patch: Partial<NodeData>) => void;
  moveNodes: (updates: Array<{ id: string; position2D: { x: number; y: number } }>, persist?: boolean) => void;
  commitNodePositions: (ids: string[]) => void;
  deleteNodes: (ids: string[]) => void;

  addEdge: (sourceId: string, targetId: string, partial?: Partial<EdgeData>) => EdgeData | null;
  updateEdge: (id: string, patch: Partial<EdgeData>) => void;
  deleteEdge: (id: string) => void;

  createGroupFromSelection: (nodeIds: string[], name?: string) => GroupData | null;
  updateGroup: (id: string, patch: Partial<GroupData>) => void;
  moveGroup: (id: string, dx: number, dy: number, persist?: boolean) => void;
  commitGroupMove: (id: string) => void;
  toggleGroupCollapsed: (id: string) => void;
  ungroup: (id: string) => void;
  deleteGroupAndMembers: (id: string) => void;

  applyAutoLayout: (direction?: LayoutDirection) => void;
  importGraph: (
    payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] },
    mode: 'replace' | 'merge',
  ) => Promise<void>;
  applyRemoteChanges: (remote: {
    nodes: NodeData[];
    edges: EdgeData[];
    groups: GroupData[];
  }) => void;
}

export const useGraphStore = create<GraphState>((set, get) => ({
  nodes: [],
  edges: [],
  groups: [],
  viewMode: '2d',
  selectedNodeIds: [],
  selectedEdgeId: null,
  selectedGroupId: null,
  editingNodeId: null,
  lassoMode: false,
  searchQuery: '',
  inspectorOpen: false,
  initialized: false,
  fitViewTrigger: 0,
  focusNode3DTrigger: null,
  statusAnnouncement: '',

  initFromDb: async () => {
    await seedStarterGraphIfNeeded();
    const { nodes, edges, groups } = await loadActiveGraph();
    set({
      nodes,
      edges,
      groups,
      initialized: true,
      fitViewTrigger: get().fitViewTrigger + 1,
    });
  },

  setViewMode: (mode) =>
    set({
      viewMode: mode,
      lassoMode: false,
      editingNodeId: null,
      statusAnnouncement: mode === '3d' ? 'Đã chuyển sang chế độ đồ thị 3D' : 'Đã chuyển sang chế độ Mindmap 2D',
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

  setEditingNodeId: (id) => set({ editingNodeId: id }),

  setLassoMode: (active) =>
    set({
      lassoMode: active,
      statusAnnouncement: active ? 'Đã bật chế độ khoanh vùng Lasso' : 'Đã tắt chế độ khoanh vùng Lasso',
    }),

  setSearchQuery: (query) => set({ searchQuery: query }),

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

  addNode: (position2D, partial = {}) => {
    const now = Date.now();
    const colorIdx = get().nodes.length % NODE_COLOR_PALETTE.length;
    const newNode: NodeData = {
      id: createId('node'),
      title: partial.title ?? 'Ý tưởng mới',
      description: partial.description ?? '',
      color: partial.color ?? NODE_COLOR_PALETTE[colorIdx],
      tags: partial.tags ?? [],
      groupId: partial.groupId ?? null,
      position2D: {
        x: Math.round(position2D.x),
        y: Math.round(position2D.y),
      },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    };

    set((state) => ({
      nodes: [...state.nodes, newNode],
      selectedNodeIds: [newNode.id],
      selectedEdgeId: null,
      selectedGroupId: null,
      editingNodeId: newNode.id,
      statusAnnouncement: `Đã tạo node "${newNode.title}"`,
    }));

    void upsertNodeLocal(newNode);
    notifyDirty();
    return newNode;
  },

  addChildNode: (parentId) => {
    const state = get();
    const parent = state.nodes.find((n) => n.id === parentId);
    if (!parent) return null;

    const existingChildEdges = state.edges.filter(
      (e) => e.sourceId === parentId && e.type === 'hierarchy',
    );
    const childOffsetY =
      existingChildEdges.length === 0
        ? 0
        : (existingChildEdges.length % 2 === 1 ? 1 : -1) *
          Math.ceil(existingChildEdges.length / 2) *
          115;

    const now = Date.now();
    const newNode: NodeData = {
      id: createId('node'),
      title: 'Nhánh con mới',
      description: '',
      color: parent.color,
      tags: [],
      groupId: parent.groupId ?? null,
      position2D: {
        x: Math.round(parent.position2D.x + 290),
        y: Math.round(parent.position2D.y + childOffsetY),
      },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    };

    const newEdge: EdgeData = {
      id: createId('edge'),
      sourceId: parent.id,
      targetId: newNode.id,
      type: 'hierarchy',
      direction: 'forward',
      color: parent.color,
      updatedAt: now,
      syncStatus: 'dirty',
    };

    const updatedNodes = [...state.nodes, newNode];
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
      void upsertGroupLocal(patchedGroup);
    }

    set({
      nodes: updatedNodes,
      edges: [...state.edges, newEdge],
      groups: updatedGroups,
      selectedNodeIds: [newNode.id],
      selectedEdgeId: null,
      selectedGroupId: null,
      editingNodeId: newNode.id,
      statusAnnouncement: `Đã thêm nhánh con cho "${parent.title}"`,
    });

    void upsertNodeLocal(newNode);
    void upsertEdgeLocal(newEdge);
    notifyDirty();
    return newNode;
  },

  addSiblingNode: (nodeId) => {
    const state = get();
    const current = state.nodes.find((n) => n.id === nodeId);
    if (!current) return null;

    const incomingHierarchy = state.edges.find(
      (e) => e.targetId === nodeId && e.type === 'hierarchy',
    );
    if (incomingHierarchy) {
      return get().addChildNode(incomingHierarchy.sourceId);
    }

    return get().addNode(
      {
        x: current.position2D.x,
        y: current.position2D.y + 115,
      },
      {
        title: 'Ý tưởng ngang cấp',
        color: current.color,
        groupId: current.groupId ?? null,
      },
    );
  },

  updateNode: (id, patch) => {
    const now = Date.now();
    let updatedNode: NodeData | null = null;
    const state = get();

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
      if (changedGroups.length > 0) void upsertGroupsLocal(changedGroups);
    }

    set({ nodes: updatedNodes, groups: updatedGroups });
    void upsertNodeLocal(updatedNode);
    notifyDirty();
  },

  moveNodes: (updates, persist = false) => {
    if (updates.length === 0) return;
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
      void upsertNodesLocal(changedNodes);
      if (changedGroups.length > 0) void upsertGroupsLocal(changedGroups);
      notifyDirty();
    }
  },

  commitNodePositions: (ids) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const state = get();
    const nodesToSave = state.nodes.filter((n) => idSet.has(n.id));
    const groupIds = new Set(
      nodesToSave.map((n) => n.groupId).filter((gid): gid is string => Boolean(gid)),
    );
    const groupsToSave = state.groups.filter((g) => groupIds.has(g.id));
    void upsertNodesLocal(nodesToSave);
    if (groupsToSave.length > 0) void upsertGroupsLocal(groupsToSave);
    notifyDirty();
  },

  deleteNodes: (ids) => {
    if (ids.length === 0) return;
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

    set({
      nodes: remainingNodes,
      edges: remainingEdges,
      groups: remainingGroups,
      selectedNodeIds: [],
      selectedEdgeId: null,
      selectedGroupId: null,
      editingNodeId: null,
      inspectorOpen: false,
      statusAnnouncement: `Đã xóa ${deletedNodes.length} node`,
    });

    void upsertNodesLocal(deletedNodes);
    void upsertEdgesLocal(deletedEdges);
    void upsertGroupsLocal([...updatedGroups, ...deletedGroups]);
    notifyDirty();
  },

  addEdge: (sourceId, targetId, partial = {}) => {
    if (sourceId === targetId) return null;
    const state = get();
    const exists = state.edges.some(
      (e) => e.sourceId === sourceId && e.targetId === targetId,
    );
    if (exists) return null;

    const now = Date.now();
    const sourceNode = state.nodes.find((n) => n.id === sourceId);
    const newEdge: EdgeData = {
      id: createId('edge'),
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
      statusAnnouncement: 'Đã tạo liên kết mới giữa hai node',
    });

    void upsertEdgeLocal(newEdge);
    notifyDirty();
    return newEdge;
  },

  updateEdge: (id, patch) => {
    const now = Date.now();
    let updatedEdge: EdgeData | null = null;
    const nextEdges = get().edges.map((edge) => {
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
    void upsertEdgeLocal(updatedEdge);
    notifyDirty();
  },

  deleteEdge: (id) => {
    const now = Date.now();
    const target = get().edges.find((e) => e.id === id);
    if (!target) return;

    const deleted: EdgeData = {
      ...target,
      updatedAt: now,
      syncStatus: 'deleted',
    };

    set((state) => ({
      edges: state.edges.filter((e) => e.id !== id),
      selectedEdgeId: state.selectedEdgeId === id ? null : state.selectedEdgeId,
      inspectorOpen: state.selectedEdgeId === id ? false : state.inspectorOpen,
      statusAnnouncement: 'Đã cắt liên kết',
    }));

    void upsertEdgeLocal(deleted);
    notifyDirty();
  },

  createGroupFromSelection: (nodeIds, name) => {
    const uniqueIds = Array.from(new Set(nodeIds));
    const state = get();
    const members = state.nodes.filter((n) => uniqueIds.includes(n.id));
    if (members.length < 2) return null;

    const now = Date.now();
    const groupColor =
      members[0]?.color ??
      NODE_COLOR_PALETTE[state.groups.length % NODE_COLOR_PALETTE.length];

    const draftGroup: GroupData = {
      id: createId('grp'),
      name: name ?? `Nhóm ${state.groups.length + 1}`,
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

    set({
      nodes: nextNodes,
      groups: [...state.groups, newGroup],
      selectedNodeIds: [],
      selectedEdgeId: null,
      selectedGroupId: newGroup.id,
      statusAnnouncement: `Đã gom ${members.length} node vào "${newGroup.name}"`,
    });

    void upsertGroupLocal(newGroup);
    void upsertNodesLocal(changedNodes);
    notifyDirty();
    return newGroup;
  },

  updateGroup: (id, patch) => {
    const now = Date.now();
    let updatedGroup: GroupData | null = null;
    const nextGroups = get().groups.map((grp) => {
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
    void upsertGroupLocal(updatedGroup);
    notifyDirty();
  },

  moveGroup: (id, dx, dy, persist = false) => {
    if (dx === 0 && dy === 0) return;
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
      void upsertGroupLocal(updatedGroup);
      void upsertNodesLocal(changedNodes);
      notifyDirty();
    }
  },

  commitGroupMove: (id) => {
    const state = get();
    const group = state.groups.find((g) => g.id === id);
    if (!group) return;
    const members = state.nodes.filter((n) => n.groupId === id);
    void upsertGroupLocal(group);
    if (members.length > 0) void upsertNodesLocal(members);
    notifyDirty();
  },

  toggleGroupCollapsed: (id) => {
    const now = Date.now();
    const state = get();
    const group = state.groups.find((g) => g.id === id);
    if (!group) return;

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
        ? `Đã thu gọn nhóm "${group.name}"`
        : `Đã mở rộng nhóm "${group.name}"`,
    });

    void upsertGroupLocal(updated);
    notifyDirty();
  },

  ungroup: (id) => {
    const now = Date.now();
    const state = get();
    const group = state.groups.find((g) => g.id === id);
    if (!group) return;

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
      statusAnnouncement: `Đã bỏ nhóm "${group.name}"`,
    });

    void upsertNodesLocal(changedNodes);
    void upsertGroupLocal(deletedGroup);
    notifyDirty();
  },

  deleteGroupAndMembers: (id) => {
    const state = get();
    const group = state.groups.find((g) => g.id === id);
    if (!group) return;

    const memberIds = state.nodes.filter((n) => n.groupId === id).map((n) => n.id);
    if (memberIds.length > 0) {
      get().deleteNodes(memberIds);
    } else {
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
      void upsertGroupLocal(deletedGroup);
      notifyDirty();
    }
  },

  applyAutoLayout: (direction = 'LR') => {
    const state = get();
    if (state.nodes.length === 0) return;

    const now = Date.now();
    const { nodePositions, groupBounds } = computeDagreLayout(
      state.nodes,
      state.edges,
      state.groups,
      direction,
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
      statusAnnouncement: `Đã tự động sắp xếp sơ đồ (${direction === 'LR' ? 'Trái → Phải' : 'Trên → Dưới'})`,
    });

    void upsertNodesLocal(nextNodes);
    void upsertGroupsLocal(nextGroups);
    notifyDirty();
  },

  importGraph: async (payload, mode) => {
    const now = Date.now();
    const state = get();

    if (mode === 'replace') {
      const deletedNodes = state.nodes.map((n) => ({
        ...n,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));
      const deletedEdges = state.edges.map((e) => ({
        ...e,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));
      const deletedGroups = state.groups.map((g) => ({
        ...g,
        updatedAt: now,
        syncStatus: 'deleted' as const,
      }));

      const nextNodes = payload.nodes.map((n) => ({ ...n, syncStatus: 'dirty' as const }));
      const nextEdges = payload.edges.map((e) => ({ ...e, syncStatus: 'dirty' as const }));
      const nextGroups = payload.groups.map((g) => ({ ...g, syncStatus: 'dirty' as const }));

      await replaceAllLocal(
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
        statusAnnouncement: `Đã nhập ${nextNodes.length} node và thay thế sơ đồ hiện tại`,
      });
      notifyDirty();
      return;
    }

    // Merge mode: remap IDs to avoid collisions
    const idMap = new Map<string, string>();
    const groupIdMap = new Map<string, string>();

    const mergedGroups: GroupData[] = payload.groups.map((g) => {
      const newId = state.groups.some((existing) => existing.id === g.id)
        ? createId('grp')
        : g.id;
      groupIdMap.set(g.id, newId);
      return { ...g, id: newId, updatedAt: now, syncStatus: 'dirty' };
    });

    const mergedNodes: NodeData[] = payload.nodes.map((n) => {
      const newId = state.nodes.some((existing) => existing.id === n.id)
        ? createId('node')
        : n.id;
      idMap.set(n.id, newId);
      return {
        ...n,
        id: newId,
        groupId: n.groupId ? (groupIdMap.get(n.groupId) ?? n.groupId) : null,
        position2D: {
          x: n.position2D.x + 80,
          y: n.position2D.y + 80,
        },
        updatedAt: now,
        syncStatus: 'dirty',
      };
    });

    const mergedEdges: EdgeData[] = payload.edges.map((e) => {
      const newId = state.edges.some((existing) => existing.id === e.id)
        ? createId('edge')
        : e.id;
      return {
        ...e,
        id: newId,
        sourceId: idMap.get(e.sourceId) ?? e.sourceId,
        targetId: idMap.get(e.targetId) ?? e.targetId,
        updatedAt: now,
        syncStatus: 'dirty',
      };
    });

    await upsertGroupsLocal(mergedGroups);
    await upsertNodesLocal(mergedNodes);
    await upsertEdgesLocal(mergedEdges);

    set({
      nodes: [...state.nodes, ...mergedNodes],
      edges: [...state.edges, ...mergedEdges],
      groups: [...state.groups, ...mergedGroups],
      fitViewTrigger: state.fitViewTrigger + 1,
      statusAnnouncement: `Đã gộp thêm ${mergedNodes.length} node vào sơ đồ`,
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

    set((state) => ({
      nodes: mergeList(state.nodes, remote.nodes),
      edges: mergeList(state.edges, remote.edges),
      groups: mergeList(state.groups, remote.groups),
    }));
  },
}));

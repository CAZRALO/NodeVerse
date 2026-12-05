import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { localDb } from '../../db/localDb';
import { DEFAULT_BOARD_ID } from '../../types/graph';
import { useGraphStore } from '../useGraphStore';

describe('useGraphStore (IndexedDB local-first integration)', () => {
  beforeEach(async () => {
    await localDb.transaction(
      'rw',
      [localDb.boards, localDb.nodes, localDb.edges, localDb.groups, localDb.meta],
      async () => {
        await Promise.all([
          localDb.boards.clear(),
          localDb.nodes.clear(),
          localDb.edges.clear(),
          localDb.groups.clear(),
          localDb.meta.clear(),
        ]);
      },
    );
    await localDb.meta.put({ key: 'starter_seeded', value: 'true' });
    const now = Date.now();
    await localDb.boards.put({
      id: DEFAULT_BOARD_ID,
      name: 'Default Workspace',
      color: '#38BDF8',
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    });

    useGraphStore.setState({
      boards: [
        {
          id: DEFAULT_BOARD_ID,
          name: 'Default Workspace',
          color: '#38BDF8',
          createdAt: now,
          updatedAt: now,
          syncStatus: 'dirty',
        },
      ],
      activeBoardId: DEFAULT_BOARD_ID,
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
      activeTagFilter: null,
      inspectorOpen: false,
      initialized: true,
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
    });
  });

  it('creates nodes, child nodes, sibling nodes, and cascades deletions to edges', async () => {
    const store = useGraphStore.getState();
    const root = store.addNode({ x: 100, y: 100 }, { title: 'Root' });
    const child = store.addChildNode(root.id);
    expect(child).not.toBeNull();
    const sibling = store.addSiblingNode(child!.id);
    expect(sibling).not.toBeNull();

    let state = useGraphStore.getState();
    expect(state.nodes).toHaveLength(3);
    expect(state.edges).toHaveLength(2);
    expect(state.edges.every((e) => e.type === 'hierarchy')).toBe(true);

    store.deleteNodes([root.id]);
    state = useGraphStore.getState();
    expect(state.nodes).toHaveLength(2);
    expect(state.edges).toHaveLength(0);
  });

  it('cleans up emptied previous groups when moving members into a new group', () => {
    const store = useGraphStore.getState();
    const n1 = store.addNode({ x: 50, y: 50 }, { title: 'A' });
    const n2 = store.addNode({ x: 250, y: 50 }, { title: 'B' });

    const g1 = store.createGroupFromSelection([n1.id, n2.id], 'Old Group');
    expect(g1).not.toBeNull();
    expect(useGraphStore.getState().groups).toHaveLength(1);

    // Re-group both nodes into a new group; Old Group has 0 remaining members and must be removed
    const g2 = store.createGroupFromSelection([n1.id, n2.id], 'New Group');
    expect(g2).not.toBeNull();

    const state = useGraphStore.getState();
    expect(state.groups).toHaveLength(1);
    expect(state.groups[0].id).toBe(g2!.id);
    expect(state.nodes.every((n) => n.groupId === g2!.id)).toBe(true);
  });

  it('moves groups together with member nodes and supports collapse/ungroup', () => {
    const store = useGraphStore.getState();
    const n1 = store.addNode({ x: 100, y: 100 }, { title: 'A' });
    const n2 = store.addNode({ x: 300, y: 100 }, { title: 'B' });
    const grp = store.createGroupFromSelection([n1.id, n2.id], 'Cluster')!;

    store.moveGroup(grp.id, 40, 25, true);
    let state = useGraphStore.getState();
    expect(state.nodes.find((n) => n.id === n1.id)?.position2D).toEqual({ x: 140, y: 125 });
    expect(state.nodes.find((n) => n.id === n2.id)?.position2D).toEqual({ x: 340, y: 125 });

    store.toggleGroupCollapsed(grp.id);
    expect(useGraphStore.getState().groups[0].collapsed).toBe(true);

    store.setAllGroupsCollapsed(false);
    expect(useGraphStore.getState().groups[0].collapsed).toBe(false);

    store.setAllGroupsCollapsed(true);
    expect(useGraphStore.getState().groups[0].collapsed).toBe(true);

    store.ungroup(grp.id);
    state = useGraphStore.getState();
    expect(state.groups).toHaveLength(0);
    expect(state.nodes.every((n) => n.groupId === null)).toBe(true);
  });

  it('resolves remote updates using Last-Write-Wins without losing newer local changes', () => {
    const store = useGraphStore.getState();
    const localNewer = store.addNode({ x: 10, y: 10 }, { title: 'Local Newer' });
    const newerTs = localNewer.updatedAt + 5000;
    store.updateNode(localNewer.id, { title: 'Updated Locally' });

    store.applyRemoteChanges({
      nodes: [
        {
          ...localNewer,
          title: 'Stale Remote',
          updatedAt: localNewer.updatedAt - 1000,
          syncStatus: 'synced',
        },
        {
          id: 'remote-new',
          title: 'From Cloud',
          color: '#22C55E',
          tags: [],
          groupId: null,
          position2D: { x: 500, y: 200 },
          createdAt: newerTs,
          updatedAt: newerTs,
          syncStatus: 'synced',
        },
      ],
      edges: [],
      groups: [],
    });

    const nodes = useGraphStore.getState().nodes;
    expect(nodes.find((n) => n.id === localNewer.id)?.title).toBe('Updated Locally');
    expect(nodes.find((n) => n.id === 'remote-new')?.title).toBe('From Cloud');
  });

  it('supports multi-board create, switch, duplicate, delete, and new-board import isolation', async () => {
    const store = useGraphStore.getState();
    store.addNode({ x: 10, y: 10 }, { title: 'Board 1 Root' });

    const board2 = await store.createBoard('Project Alpha');
    expect(useGraphStore.getState().boards).toHaveLength(2);
    expect(useGraphStore.getState().activeBoardId).toBe(board2.id);
    expect(useGraphStore.getState().nodes).toHaveLength(1);
    expect(useGraphStore.getState().nodes[0].title).toBe('Project Alpha');

    await store.switchBoard(DEFAULT_BOARD_ID);
    expect(useGraphStore.getState().activeBoardId).toBe(DEFAULT_BOARD_ID);
    expect(useGraphStore.getState().nodes[0].title).toBe('Board 1 Root');

    const dup = await store.duplicateBoard(board2.id);
    expect(dup).not.toBeNull();
    expect(useGraphStore.getState().boards).toHaveLength(3);

    await store.deleteBoard(dup!.id);
    expect(useGraphStore.getState().boards).toHaveLength(2);
  });

  it('supports undo, redo, copy/paste, duplicate, and subtree collapse', () => {
    const store = useGraphStore.getState();
    const n1 = store.addNode({ x: 0, y: 0 }, { title: 'Parent' });
    const n2 = store.addChildNode(n1.id)!;
    expect(useGraphStore.getState().nodes).toHaveLength(2);

    store.undo();
    expect(useGraphStore.getState().nodes).toHaveLength(1);
    store.redo();
    expect(useGraphStore.getState().nodes).toHaveLength(2);

    store.setSelectedNodes([n1.id, n2.id]);
    store.copySelectedNodes();
    const pasted = store.pasteClipboard();
    expect(pasted).toHaveLength(2);
    expect(useGraphStore.getState().nodes).toHaveLength(4);

    store.toggleSubtreeCollapse(n1.id);
    expect(useGraphStore.getState().nodes.find((n) => n.id === n1.id)?.collapsed).toBe(true);
  });

  it('enforces read-only preview and supports presentation & study modes', async () => {
    const store = useGraphStore.getState();
    const n1 = store.addNode({ x: 10, y: 10 }, { title: 'Own Node' });
    store.addChildNode(n1.id);

    store.enterReadOnlyPreview({
      title: 'Shared Map',
      authorName: 'Alice',
      authorHandle: 'alice',
      snapshot: {
        nodes: [
          {
            id: 'ro-1',
            title: 'Read Only Node',
            color: '#38BDF8',
            tags: [],
            position2D: { x: 0, y: 0 },
            createdAt: 100,
            updatedAt: 100,
          },
        ],
        edges: [],
        groups: [],
      },
    });

    expect(useGraphStore.getState().nodes[0].title).toBe('Read Only Node');
    // Mutations must be blocked while in read-only preview
    store.deleteNodes(['ro-1']);
    expect(useGraphStore.getState().nodes).toHaveLength(1);

    await store.exitReadOnlyPreview();
    expect(useGraphStore.getState().readOnlyPreview).toBeNull();
    expect(useGraphStore.getState().nodes).toHaveLength(2);

    // Presentation & Study modes
    store.startPresentation();
    expect(useGraphStore.getState().presentationMode).toBe(true);
    expect(useGraphStore.getState().presentationOrder).toHaveLength(2);
    store.stepPresentation(1);
    expect(useGraphStore.getState().presentationIndex).toBe(1);
    store.stopPresentation();
    expect(useGraphStore.getState().presentationMode).toBe(false);

    store.toggleStudyMode();
    expect(useGraphStore.getState().studyMode).toBe(true);
    store.toggleRevealStudyNode(n1.id);
    expect(useGraphStore.getState().revealedStudyNodeIds).toContain(n1.id);
    store.revealAllStudyNodes();
    expect(useGraphStore.getState().revealedStudyNodeIds).toHaveLength(2);
  });

  it('preserves linkedBoardId, opens Universe 3D, positions TB/BALANCED children, and keeps presentation/study mutually exclusive', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');
    const store = useGraphStore.getState();

    // linkedBoardId preserved in addNode
    const portal = store.addNode({ x: 50, y: 50 }, { title: 'Portal', linkedBoardId: 'board-target' });
    expect(portal.linkedBoardId).toBe('board-target');

    // openUniverse3D updates viewMode and canvas3dScope atomically
    store.openUniverse3D();
    expect(useGraphStore.getState().viewMode).toBe('3d');
    expect(useGraphStore.getState().canvas3dScope).toBe('universe');
    store.setCanvas3dScope('board');
    expect(useGraphStore.getState().canvas3dScope).toBe('board');
    store.setViewMode('2d');
    expect(useGraphStore.getState().viewMode).toBe('2d');

    // TB child placement (below parent)
    useSettingsStore.setState({ preferredLayoutDirection: 'TB' });
    const tbRoot = store.addNode({ x: 300, y: 100 }, { title: 'TB Root' });
    const tbChild = store.addChildNode(tbRoot.id)!;
    expect(tbChild.position2D.y).toBeGreaterThan(tbRoot.position2D.y);

    // BALANCED child placement (first child right, second child left)
    useSettingsStore.setState({ preferredLayoutDirection: 'BALANCED' });
    const balRoot = store.addNode({ x: 600, y: 300 }, { title: 'Balanced Root' });
    const c1 = store.addChildNode(balRoot.id)!;
    const c2 = store.addChildNode(balRoot.id)!;
    expect(c1.position2D.x).toBeGreaterThan(balRoot.position2D.x);
    expect(c2.position2D.x).toBeLessThan(balRoot.position2D.x);

    // Reset preferredLayoutDirection back to LR
    useSettingsStore.setState({ preferredLayoutDirection: 'LR' });

    // Study & Presentation mutual exclusion + cleanup when deleting presented node
    store.toggleStudyMode();
    expect(useGraphStore.getState().studyMode).toBe(true);
    store.startPresentation(portal.id);
    expect(useGraphStore.getState().presentationMode).toBe(true);
    expect(useGraphStore.getState().studyMode).toBe(false);

    store.toggleStudyMode();
    expect(useGraphStore.getState().studyMode).toBe(true);
    expect(useGraphStore.getState().presentationMode).toBe(false);

    // Delete all presented nodes stops presentation cleanly
    store.startPresentation();
    expect(useGraphStore.getState().presentationMode).toBe(true);
    const allIds = useGraphStore.getState().nodes.map((n) => n.id);
    store.deleteNodes(allIds);
    expect(useGraphStore.getState().presentationMode).toBe(false);
    expect(useGraphStore.getState().presentationOrder).toHaveLength(0);
  });

  it('assigns rainbow colors to root branches, turns Enter on root into child, supports reparentNode with cycle guard, and batches bulk undo', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');
    useSettingsStore.setState({ preferredLayoutDirection: 'BALANCED' });

    const store = useGraphStore.getState();
    const root = store.addNode({ x: 600, y: 300 }, { title: 'Central Topic', color: '#22C55E' });

    // Level-1 children from root rotate distinct colors; Level-2 inherits parent branch color
    const b1 = store.addChildNode(root.id)!;
    const b2 = store.addChildNode(root.id)!;
    expect(b1.color).not.toBe(root.color);
    expect(b2.color).not.toBe(root.color);
    expect(b2.color).not.toBe(b1.color);

    const leaf = store.addChildNode(b1.id)!;
    expect(leaf.color).toBe(b1.color);

    // addSiblingNode on active Root creates a new child branch instead of an orphan node
    const countBeforeRootSibling = useGraphStore.getState().nodes.length;
    const b3 = store.addSiblingNode(root.id)!;
    expect(useGraphStore.getState().nodes).toHaveLength(countBeforeRootSibling + 1);
    expect(
      useGraphStore
        .getState()
        .edges.some((e) => e.sourceId === root.id && e.targetId === b3.id && e.type === 'hierarchy'),
    ).toBe(true);

    // reparentNode blocks cycle (moving root under its descendant leaf)
    expect(store.reparentNode(root.id, leaf.id)).toBe(false);

    // reparentNode moves leaf under b2 cleanly and undoes in 1 step
    expect(store.reparentNode(leaf.id, b2.id)).toBe(true);
    expect(
      useGraphStore
        .getState()
        .edges.some((e) => e.sourceId === b2.id && e.targetId === leaf.id && e.type === 'hierarchy'),
    ).toBe(true);
    expect(
      useGraphStore
        .getState()
        .edges.some((e) => e.sourceId === b1.id && e.targetId === leaf.id && e.type === 'hierarchy'),
    ).toBe(false);

    store.undo();
    expect(
      useGraphStore
        .getState()
        .edges.some((e) => e.sourceId === b1.id && e.targetId === leaf.id && e.type === 'hierarchy'),
    ).toBe(true);

    // updateNodesBulk changes multiple nodes in 1 undo step
    store.updateNodesBulk([b1.id, b2.id], { color: '#EC4899' });
    expect(useGraphStore.getState().nodes.find((n) => n.id === b1.id)?.color).toBe('#EC4899');
    expect(useGraphStore.getState().nodes.find((n) => n.id === b2.id)?.color).toBe('#EC4899');
    store.undo();
    expect(useGraphStore.getState().nodes.find((n) => n.id === b1.id)?.color).toBe(b1.color);

    // addChildNodesBulk places children on left side when parent is on left of BALANCED root & undoes in 1 step
    const leftBranch = b2.position2D.x < root.position2D.x ? b2 : b1;
    const beforeBulkCount = useGraphStore.getState().nodes.length;
    const bulkCreated = store.addChildNodesBulk(leftBranch.id, [
      { title: 'Idea 1' },
      { title: 'Idea 2' },
    ]);
    expect(bulkCreated).toHaveLength(2);
    expect(bulkCreated.every((n) => n.position2D.x < leftBranch.position2D.x)).toBe(true);
    expect(useGraphStore.getState().nodes).toHaveLength(beforeBulkCount + 2);
    store.undo();
    expect(useGraphStore.getState().nodes).toHaveLength(beforeBulkCount);
  });
});

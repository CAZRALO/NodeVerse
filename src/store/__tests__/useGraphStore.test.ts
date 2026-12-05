import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { localDb } from '../../db/localDb';
import { useGraphStore } from '../useGraphStore';

describe('useGraphStore (IndexedDB local-first integration)', () => {
  beforeEach(async () => {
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
    await localDb.meta.put({ key: 'starter_seeded', value: 'true' });

    useGraphStore.setState({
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
      initialized: true,
      dbError: null,
      fitViewTrigger: 0,
      focusNode3DTrigger: null,
      statusAnnouncement: '',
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
});

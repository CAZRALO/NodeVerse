import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { localDb } from '../../db/localDb';
import { useAuthStore } from '../useAuthStore';
import { useCommunityStore } from '../useCommunityStore';
import { useGraphStore } from '../useGraphStore';

describe('useAuthStore & useCommunityStore (Auth, Forum, Mindmap Sharing)', () => {
  beforeEach(async () => {
    await localDb.transaction(
      'rw',
      [
        localDb.nodes,
        localDb.edges,
        localDb.groups,
        localDb.meta,
        localDb.users,
        localDb.forumPosts,
        localDb.forumComments,
        localDb.sharedMindmaps,
      ],
      async () => {
        await Promise.all([
          localDb.nodes.clear(),
          localDb.edges.clear(),
          localDb.groups.clear(),
          localDb.meta.clear(),
          localDb.users.clear(),
          localDb.forumPosts.clear(),
          localDb.forumComments.clear(),
          localDb.sharedMindmaps.clear(),
        ]);
      },
    );
    await localDb.meta.put({ key: 'starter_seeded', value: 'true' });

    useAuthStore.setState({
      user: null,
      initialized: true,
      loading: false,
      error: null,
      directory: [],
    });

    useCommunityStore.setState({
      posts: [],
      commentsByPost: {},
      sentShares: [],
      receivedShares: [],
      loading: false,
      error: null,
      selectedCategory: 'all',
      sortBy: 'latest',
      forumSearch: '',
      incomingShare: null,
    });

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

  it('registers, logs out, logs in by email or @handle, updates profile, and never leaks password hash', async () => {
    const auth = useAuthStore.getState();
    const res = await auth.register({
      email: 'alice@nodeverse.app',
      password: 'password123',
      displayName: 'Alice Nguyen',
      handle: 'alice_nv',
      avatarColor: '#22C55E',
    });

    expect(res.confirmationRequired).toBe(false);
    expect(res.account).not.toBeNull();
    expect(res.account?.handle).toBe('alice_nv');
    expect('passwordHash' in (res.account as unknown as Record<string, unknown>)).toBe(false);

    // Duplicate email rejected
    await expect(
      auth.register({
        email: 'alice@nodeverse.app',
        password: 'password123',
        displayName: 'Duplicate',
        handle: 'other_handle',
      }),
    ).rejects.toThrow('EMAIL_EXISTS');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().user).toBeNull();

    // Wrong password rejected
    await expect(
      useAuthStore.getState().login('@alice_nv', 'wrongpass'),
    ).rejects.toThrow('INVALID_CREDENTIALS');

    // Sign in by @handle works
    const loggedIn = await useAuthStore.getState().login('@alice_nv', 'password123');
    expect(loggedIn.email).toBe('alice@nodeverse.app');

    const updated = await useAuthStore.getState().updateProfile({
      displayName: 'Alice Pro',
      bio: 'System Design & AI',
    });
    expect(updated.displayName).toBe('Alice Pro');
    expect(updated.bio).toBe('System Design & AI');
  });

  it('seeds forum posts, publishes current graph, likes, comments, and enforces author-only delete', async () => {
    const alice = (
      await useAuthStore.getState().register({
        email: 'alice@nodeverse.app',
        password: 'password123',
        displayName: 'Alice',
        handle: 'alice_forum',
      })
    ).account!;

    useGraphStore.getState().addNode({ x: 50, y: 50 }, { title: 'Graph Architecture' });

    await useCommunityStore.getState().initCommunity(alice);
    expect(useCommunityStore.getState().posts.length).toBeGreaterThanOrEqual(3);

    const published = await useCommunityStore.getState().publishCurrentGraph(
      {
        title: 'Architecture Blueprint',
        summary: 'Clean modular architecture.',
        category: 'tech',
        tags: ['arch', 'modular'],
      },
      alice,
    );
    expect(published.nodeCount).toBe(1);

    await useCommunityStore.getState().toggleLike(published.id, alice);
    expect(
      useCommunityStore.getState().posts.find((p) => p.id === published.id)?.likes,
    ).toEqual([alice.id]);

    await useCommunityStore.getState().addComment(published.id, 'Very helpful!', alice);
    const comments = useCommunityStore.getState().commentsByPost[published.id];
    expect(comments).toHaveLength(1);
    expect(comments[0].content).toBe('Very helpful!');

    // Another user cannot delete Alice's post
    const bob = (
      await useAuthStore.getState().register({
        email: 'bob@nodeverse.app',
        password: 'password123',
        displayName: 'Bob',
        handle: 'bob_forum',
      })
    ).account!;
    await expect(
      useCommunityStore.getState().deletePost(published.id, bob),
    ).rejects.toThrow('UNAUTHORIZED_DELETE');

    // Alice deletes her own post cleanly
    await useCommunityStore.getState().deletePost(published.id, alice);
    expect(
      useCommunityStore.getState().posts.some((p) => p.id === published.id),
    ).toBe(false);
  });

  it('shares mindmap directly to another user and resolves share codes / portable URLs', async () => {
    const alice = (
      await useAuthStore.getState().register({
        email: 'alice@nodeverse.app',
        password: 'password123',
        displayName: 'Alice',
        handle: 'alice_share',
      })
    ).account!;

    const bob = (
      await useAuthStore.getState().register({
        email: 'bob@nodeverse.app',
        password: 'password123',
        displayName: 'Bob',
        handle: 'bob_share',
      })
    ).account!;

    const root = useGraphStore.getState().addNode({ x: 100, y: 120 }, { title: 'Shared Topic' });
    useGraphStore.getState().addChildNode(root.id);

    const { record, portableUrl } = await useCommunityStore.getState().shareCurrentGraph(
      {
        title: 'Sprint Plan Q4',
        message: 'Review branch B',
        recipient: '@bob_share',
        permission: 'edit',
      },
      alice,
    );

    expect(record.shareCode).toMatch(/^NV-[A-Z2-9]{6}$/);
    expect(useCommunityStore.getState().sentShares).toHaveLength(1);

    // Bob sees the incoming direct share in his Received list
    await useCommunityStore.getState().refreshShares(bob);
    expect(useCommunityStore.getState().receivedShares).toHaveLength(1);
    expect(useCommunityStore.getState().receivedShares[0].title).toBe('Sprint Plan Q4');

    // Resolving either portableUrl or shareCode loads IncomingSharePreview and imports into workspace
    useGraphStore.setState({ nodes: [], edges: [], groups: [] });
    const preview = await useCommunityStore.getState().resolveShareInput(portableUrl);
    expect(preview.title).toBe('Sprint Plan Q4');
    await useCommunityStore.getState().acceptIncomingShare('replace', '3d');

    expect(useGraphStore.getState().nodes).toHaveLength(2);
    expect(useGraphStore.getState().viewMode).toBe('3d');

    // Alice revokes share
    await useCommunityStore.getState().revokeShare(record.id, alice);
    await expect(
      useCommunityStore.getState().resolveShareInput(record.shareCode),
    ).rejects.toThrow('SHARE_NOT_FOUND');
  });
});

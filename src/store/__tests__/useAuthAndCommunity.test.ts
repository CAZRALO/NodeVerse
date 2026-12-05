import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_HANDLE,
  DEFAULT_ADMIN_ID,
  DEFAULT_ADMIN_PASSWORD,
} from '../../db/authService';
import { localDb } from '../../db/localDb';
import { useAuthStore } from '../useAuthStore';
import { useCommunityStore } from '../useCommunityStore';
import { useGraphStore } from '../useGraphStore';

describe('useAuthStore & useCommunityStore (Roles, Admin Seed, Forum, Sharing)', () => {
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
      role: 'guest',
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

  it('classifies guest/user/admin roles, provisions default admin account, and enforces role management', async () => {
    // Initially unauthenticated => guest
    await useAuthStore.getState().initAuth();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().role).toBe('guest');

    // Default Admin account is provisioned and sign-in works
    const admin = await useAuthStore
      .getState()
      .login(`@${DEFAULT_ADMIN_HANDLE}`, DEFAULT_ADMIN_PASSWORD);
    expect(admin.id).toBe(DEFAULT_ADMIN_ID);
    expect(admin.email).toBe(DEFAULT_ADMIN_EMAIL);
    expect(admin.role).toBe('admin');
    expect(useAuthStore.getState().role).toBe('admin');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().role).toBe('guest');

    // Newly registered accounts always start as 'user'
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
    expect(res.account?.role).toBe('user');
    expect(useAuthStore.getState().role).toBe('user');
    expect('passwordHash' in (res.account as unknown as Record<string, unknown>)).toBe(false);

    // Duplicate email or reserved @admin handle rejected
    await expect(
      auth.register({
        email: 'alice@nodeverse.app',
        password: 'password123',
        displayName: 'Duplicate',
        handle: 'other_handle',
      }),
    ).rejects.toThrow('EMAIL_EXISTS');

    await expect(
      auth.register({
        email: 'fakeadmin@nodeverse.app',
        password: 'password123',
        displayName: 'Fake Admin',
        handle: 'admin',
      }),
    ).rejects.toThrow('HANDLE_EXISTS');

    // Non-admin user cannot change roles
    await expect(
      useAuthStore.getState().setUserRole(res.account!.id, 'admin'),
    ).rejects.toThrow('UNAUTHORIZED_ROLE_CHANGE');

    await useAuthStore.getState().logout();
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().role).toBe('guest');

    // Wrong password rejected
    await expect(
      useAuthStore.getState().login('@alice_nv', 'wrongpass'),
    ).rejects.toThrow('INVALID_CREDENTIALS');

    // Sign in by @handle works
    const loggedIn = await useAuthStore.getState().login('@alice_nv', 'password123');
    expect(loggedIn.email).toBe('alice@nodeverse.app');
    expect(loggedIn.role).toBe('user');

    const updated = await useAuthStore.getState().updateProfile({
      displayName: 'Alice Pro',
      bio: 'System Design & AI',
    });
    expect(updated.displayName).toBe('Alice Pro');
    expect(updated.bio).toBe('System Design & AI');

    // Admin can promote/demote other users, but cannot demote primary admin
    await useAuthStore.getState().login(DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD);
    const promoted = await useAuthStore.getState().setUserRole(res.account!.id, 'admin');
    expect(promoted.role).toBe('admin');

    const demoted = await useAuthStore.getState().setUserRole(res.account!.id, 'user');
    expect(demoted.role).toBe('user');

    await expect(
      useAuthStore.getState().setUserRole(DEFAULT_ADMIN_ID, 'user'),
    ).rejects.toThrow('CANNOT_DEMOTE_PRIMARY_ADMIN');
  });

  it('purges legacy fake forum posts/comments, seeds 4 Admin mindmaps, and enforces moderation rules', async () => {
    // Insert legacy fake post & fake comment to simulate pre-existing IndexedDB state
    await localDb.meta.put({ key: 'forum_seeded_v1', value: 'true' });
    await localDb.forumPosts.put({
      id: 'post-seed-ai-2026',
      authorId: 'seed-minhanh',
      authorName: 'Minh Anh Nguyen',
      authorHandle: 'minhanh_ai',
      authorAvatarColor: '#38BDF8',
      title: 'Fake Legacy Post',
      summary: 'Should be removed',
      category: 'tech',
      tags: ['legacy'],
      snapshot: { nodes: [], edges: [], groups: [] },
      nodeCount: 0,
      edgeCount: 0,
      groupCount: 0,
      likes: ['seed-quocbao'],
      cloneCount: 99,
      commentCount: 1,
      createdAt: 1000,
      updatedAt: 1000,
    });
    await localDb.forumComments.put({
      id: 'cmt-seed-1',
      postId: 'post-seed-ai-2026',
      authorId: 'seed-quocbao',
      authorName: 'Quốc Bảo Trần',
      authorHandle: 'quocbao_pm',
      authorAvatarColor: '#22C55E',
      content: 'Fake comment',
      createdAt: 1001,
    });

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

    const postsAfterInit = useCommunityStore.getState().posts;
    // Legacy fake post & comment must be purged
    expect(postsAfterInit.some((p) => p.id === 'post-seed-ai-2026')).toBe(false);
    expect(postsAfterInit.some((p) => p.authorId.startsWith('seed-'))).toBe(false);
    expect(await localDb.forumComments.count()).toBe(0);

    // 4 official Admin mindmaps seeded with zero fake metrics
    expect(postsAfterInit).toHaveLength(4);
    for (const p of postsAfterInit) {
      expect(p.authorId).toBe(DEFAULT_ADMIN_ID);
      expect(p.authorHandle).toBe(DEFAULT_ADMIN_HANDLE);
      expect(p.authorRole).toBe('admin');
      expect(p.likes).toEqual([]);
      expect(p.cloneCount).toBe(0);
      expect(p.commentCount).toBe(0);
      expect(p.nodeCount).toBeGreaterThanOrEqual(7);
      expect(p.edgeCount).toBeGreaterThanOrEqual(8);
    }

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
    expect(published.authorRole).toBe('user');

    await useCommunityStore.getState().toggleLike(published.id, alice);
    expect(
      useCommunityStore.getState().posts.find((p) => p.id === published.id)?.likes,
    ).toEqual([alice.id]);

    await useCommunityStore.getState().addComment(published.id, 'Very helpful!', alice);
    const comments = useCommunityStore.getState().commentsByPost[published.id];
    expect(comments).toHaveLength(1);
    expect(comments[0].content).toBe('Very helpful!');

    // Another regular user cannot delete Alice's post or comment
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
    await expect(
      useCommunityStore.getState().deleteComment(comments[0].id, published.id, bob),
    ).rejects.toThrow('UNAUTHORIZED_DELETE');

    // Admin can moderate and delete any user's comment & post
    const admin = await useAuthStore
      .getState()
      .login(DEFAULT_ADMIN_EMAIL, DEFAULT_ADMIN_PASSWORD);
    await useCommunityStore.getState().deleteComment(comments[0].id, published.id, admin);
    expect(useCommunityStore.getState().commentsByPost[published.id]).toHaveLength(0);
    expect(
      useCommunityStore.getState().posts.find((p) => p.id === published.id)?.commentCount,
    ).toBe(0);

    await useCommunityStore.getState().deletePost(published.id, admin);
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

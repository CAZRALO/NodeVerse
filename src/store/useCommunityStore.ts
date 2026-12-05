import { create } from 'zustand';
import { seedForumIfNeeded } from '../db/communitySeed';
import {
  addForumComment,
  createShareRecord,
  deleteForumComment,
  deleteForumPost,
  incrementPostCloneCount,
  listForumComments,
  listForumPosts,
  listUserShares,
  lookupShareByCode,
  publishForumPost,
  revokeShareRecord,
  toggleLikeForumPost,
} from '../db/communityService';
import { getTranslations } from '../i18n/translations';
import type {
  ForumCategory,
  ForumComment,
  ForumPost,
  IncomingSharePreview,
  SharePermission,
  SharedMindmapRecord,
  UserAccount,
} from '../types/community';
import type { ViewMode } from '../types/graph';
import {
  buildShareUrl,
  decodeSharePayload,
  encodeSharePayload,
  extractIncomingShareFromLocation,
} from '../utils/shareCodec';
import { useGraphStore } from './useGraphStore';
import { useSettingsStore } from './useSettingsStore';

export type ForumSortMode = 'latest' | 'popular' | 'mostCloned';

function tStore() {
  return getTranslations(useSettingsStore.getState().locale).store;
}

interface CommunityState {
  posts: ForumPost[];
  commentsByPost: Record<string, ForumComment[]>;
  sentShares: SharedMindmapRecord[];
  receivedShares: SharedMindmapRecord[];
  loading: boolean;
  error: string | null;
  selectedCategory: ForumCategory;
  sortBy: ForumSortMode;
  forumSearch: string;
  incomingShare: IncomingSharePreview | null;

  initCommunity: (user: UserAccount | null) => Promise<void>;
  refreshPosts: () => Promise<void>;
  refreshShares: (user: UserAccount | null) => Promise<void>;
  setSelectedCategory: (cat: ForumCategory) => void;
  setSortBy: (sort: ForumSortMode) => void;
  setForumSearch: (q: string) => void;

  publishCurrentGraph: (
    input: {
      title: string;
      summary: string;
      category: Exclude<ForumCategory, 'all'>;
      tags: string[];
    },
    author: UserAccount,
  ) => Promise<ForumPost>;
  toggleLike: (postId: string, user: UserAccount) => Promise<void>;
  loadComments: (postId: string) => Promise<ForumComment[]>;
  addComment: (postId: string, content: string, author: UserAccount) => Promise<void>;
  deleteComment: (commentId: string, postId: string, user: UserAccount) => Promise<void>;
  deletePost: (postId: string, user: UserAccount) => Promise<void>;
  clonePostToWorkspace: (
    postId: string,
    mode: 'replace' | 'merge' | 'new-board',
    targetView?: Exclude<ViewMode, 'forum'>,
  ) => Promise<void>;

  shareCurrentGraph: (
    input: {
      title: string;
      message?: string;
      recipient?: string;
      permission: SharePermission;
    },
    owner: UserAccount,
  ) => Promise<{
    record: SharedMindmapRecord;
    portableUrl: string;
    codeUrl: string;
  }>;
  resolveShareInput: (rawCodeOrLink: string) => Promise<IncomingSharePreview>;
  checkUrlForIncomingShare: () => Promise<void>;
  acceptIncomingShare: (
    mode: 'replace' | 'merge' | 'new-board',
    targetView?: Exclude<ViewMode, 'forum'>,
  ) => Promise<void>;
  viewIncomingShareReadOnly: (targetView?: Exclude<ViewMode, 'forum'>) => void;
  openShareRecord: (
    rec: SharedMindmapRecord,
    mode: 'replace' | 'merge' | 'new-board',
    targetView?: Exclude<ViewMode, 'forum'>,
  ) => Promise<void>;
  revokeShare: (shareId: string, user: UserAccount) => Promise<void>;
  dismissIncomingShare: () => void;
}

export const useCommunityStore = create<CommunityState>((set, get) => ({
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

  initCommunity: async (user) => {
    set({ loading: true, error: null });
    try {
      await seedForumIfNeeded();
      const [posts, shares] = await Promise.all([
        listForumPosts(),
        listUserShares(user),
      ]);
      set({
        posts,
        sentShares: shares.sent,
        receivedShares: shares.received,
        loading: false,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to load community',
      });
    }
  },

  refreshPosts: async () => {
    const posts = await listForumPosts();
    set({ posts });
  },

  refreshShares: async (user) => {
    const shares = await listUserShares(user);
    set({ sentShares: shares.sent, receivedShares: shares.received });
  },

  setSelectedCategory: (cat) => set({ selectedCategory: cat }),
  setSortBy: (sort) => set({ sortBy: sort }),
  setForumSearch: (q) => set({ forumSearch: q }),

  publishCurrentGraph: async (input, author) => {
    const graphState = useGraphStore.getState();
    const post = await publishForumPost(
      {
        ...input,
        snapshot: {
          nodes: graphState.nodes,
          edges: graphState.edges,
          groups: graphState.groups,
        },
      },
      author,
    );
    set((s) => ({
      posts: [post, ...s.posts.filter((p) => p.id !== post.id)],
    }));
    useGraphStore.getState().announce(tStore().postPublished(post.title));
    return post;
  },

  toggleLike: async (postId, user) => {
    const updated = await toggleLikeForumPost(postId, user.id);
    if (!updated) return;
    set((s) => ({
      posts: s.posts.map((p) => (p.id === postId ? updated : p)),
    }));
  },

  loadComments: async (postId) => {
    const comments = await listForumComments(postId);
    set((s) => ({
      commentsByPost: { ...s.commentsByPost, [postId]: comments },
    }));
    return comments;
  },

  addComment: async (postId, content, author) => {
    const { comment, updatedPost } = await addForumComment(postId, content, author);
    set((s) => ({
      commentsByPost: {
        ...s.commentsByPost,
        [postId]: [...(s.commentsByPost[postId] ?? []), comment],
      },
      posts: updatedPost
        ? s.posts.map((p) => (p.id === postId ? updatedPost : p))
        : s.posts,
    }));
  },

  deleteComment: async (commentId, postId, user) => {
    const { updatedPost } = await deleteForumComment(commentId, user);
    set((s) => ({
      commentsByPost: {
        ...s.commentsByPost,
        [postId]: (s.commentsByPost[postId] ?? []).filter((c) => c.id !== commentId),
      },
      posts: updatedPost
        ? s.posts.map((p) => (p.id === postId ? updatedPost : p))
        : s.posts,
    }));
  },

  deletePost: async (postId, user) => {
    await deleteForumPost(postId, user);
    set((s) => {
      const nextComments = { ...s.commentsByPost };
      delete nextComments[postId];
      return {
        posts: s.posts.filter((p) => p.id !== postId),
        commentsByPost: nextComments,
      };
    });
  },

  clonePostToWorkspace: async (postId, mode, targetView = '2d') => {
    const post = get().posts.find((p) => p.id === postId);
    if (!post) return;

    await useGraphStore.getState().importGraph(post.snapshot, mode, post.title);
    useGraphStore.getState().setViewMode(targetView);
    useGraphStore.getState().triggerFitView();
    useGraphStore.getState().announce(tStore().postCloned(post.title));

    const updated = await incrementPostCloneCount(postId);
    if (updated) {
      set((s) => ({
        posts: s.posts.map((p) => (p.id === postId ? updated : p)),
      }));
    }
  },

  shareCurrentGraph: async (input, owner) => {
    const graphState = useGraphStore.getState();
    const snapshot = {
      nodes: graphState.nodes.filter((n) => n.syncStatus !== 'deleted'),
      edges: graphState.edges.filter((e) => e.syncStatus !== 'deleted'),
      groups: graphState.groups.filter((g) => g.syncStatus !== 'deleted'),
    };

    const record = await createShareRecord(
      {
        title: input.title,
        message: input.message,
        recipient: input.recipient,
        permission: input.permission,
        snapshot,
      },
      owner,
    );

    const encoded = await encodeSharePayload({
      v: 1,
      code: record.shareCode,
      title: record.title,
      authorName: owner.displayName,
      authorHandle: owner.handle,
      message: record.message,
      permission: record.permission,
      createdAt: record.createdAt,
      snapshot,
    });

    const portableUrl = buildShareUrl(encoded, 'inline');
    const codeUrl = buildShareUrl(record.shareCode, 'code');

    const shares = await listUserShares(owner);
    set({ sentShares: shares.sent, receivedShares: shares.received });

    return { record, portableUrl, codeUrl };
  },

  resolveShareInput: async (rawCodeOrLink) => {
    const trimmed = rawCodeOrLink.trim();
    if (!trimmed) {
      throw new Error('SHARE_NOT_FOUND');
    }

    let inlineToken: string | null = null;
    let codeToken: string | null = null;

    const hashIdx = trimmed.indexOf('nv-share=');
    if (hashIdx !== -1) {
      inlineToken = decodeURIComponent(
        trimmed.slice(hashIdx + 'nv-share='.length).split('&')[0],
      );
    } else if (trimmed.includes('?share=')) {
      const after = trimmed.split('?share=')[1] ?? '';
      codeToken = decodeURIComponent(after.split(/[&#]/)[0]);
    } else if (trimmed.startsWith('z.') || trimmed.startsWith('r.')) {
      inlineToken = trimmed;
    } else {
      codeToken = trimmed.toUpperCase();
    }

    if (inlineToken) {
      const decoded = await decodeSharePayload(inlineToken);
      if (!decoded.ok) {
        throw new Error(decoded.error);
      }
      const preview: IncomingSharePreview = {
        title: decoded.envelope.title,
        authorName: decoded.envelope.authorName,
        authorHandle: decoded.envelope.authorHandle,
        message: decoded.envelope.message,
        permission: decoded.envelope.permission,
        code: decoded.envelope.code,
        snapshot: decoded.envelope.snapshot,
        createdAt: decoded.envelope.createdAt,
      };
      set({ incomingShare: preview });
      return preview;
    }

    if (codeToken) {
      const found = await lookupShareByCode(codeToken);
      if (!found) {
        throw new Error('SHARE_NOT_FOUND');
      }
      const preview: IncomingSharePreview = {
        title: found.title,
        authorName: found.ownerName,
        authorHandle: found.ownerHandle,
        message: found.message,
        permission: found.permission,
        code: found.shareCode,
        snapshot: found.snapshot,
        createdAt: found.createdAt,
      };
      set({ incomingShare: preview });
      return preview;
    }

    throw new Error('SHARE_NOT_FOUND');
  },

  checkUrlForIncomingShare: async () => {
    if (typeof window === 'undefined') return;
    const hit = extractIncomingShareFromLocation({
      search: window.location.search,
      hash: window.location.hash,
    });
    if (!hit) return;

    try {
      if (hit.kind === 'inline') {
        await get().resolveShareInput(`nv-share=${hit.value}`);
      } else {
        await get().resolveShareInput(hit.value);
      }
    } catch (err) {
      const msg =
        useSettingsStore.getState().locale === 'vi'
          ? 'Liên kết hoặc mã chia sẻ không hợp lệ hoặc chỉ tồn tại ở thiết bị nguồn.'
          : 'Share link or code is invalid or only exists on the sender browser.';
      set({ error: err instanceof Error ? `${msg} (${err.message})` : msg });
      useGraphStore.getState().announce(msg);
    } finally {
      try {
        const cleanUrl = `${window.location.pathname}`;
        window.history.replaceState(null, '', cleanUrl);
      } catch {
        // ignore history error
      }
    }
  },

  acceptIncomingShare: async (mode, targetView = '2d') => {
    const preview = get().incomingShare;
    if (!preview) return;
    await useGraphStore.getState().importGraph(preview.snapshot, mode, preview.title);
    useGraphStore.getState().setViewMode(targetView);
    useGraphStore.getState().triggerFitView();
    useGraphStore.getState().announce(tStore().shareImported(preview.title));
    set({ incomingShare: null });
  },

  viewIncomingShareReadOnly: (targetView = '2d') => {
    const preview = get().incomingShare;
    if (!preview) return;
    useGraphStore.getState().enterReadOnlyPreview({
      title: preview.title,
      authorName: preview.authorName,
      authorHandle: preview.authorHandle,
      snapshot: preview.snapshot,
    });
    useGraphStore.getState().setViewMode(targetView);
    useGraphStore.getState().triggerFitView();
    set({ incomingShare: null });
  },

  openShareRecord: async (rec, mode, targetView = '2d') => {
    await useGraphStore.getState().importGraph(rec.snapshot, mode, rec.title);
    useGraphStore.getState().setViewMode(targetView);
    useGraphStore.getState().triggerFitView();
    useGraphStore.getState().announce(tStore().shareImported(rec.title));
  },

  revokeShare: async (shareId, user) => {
    await revokeShareRecord(shareId, user.id);
    set((s) => ({
      sentShares: s.sentShares.filter((item) => item.id !== shareId),
    }));
  },

  dismissIncomingShare: () => set({ incomingShare: null }),
}));

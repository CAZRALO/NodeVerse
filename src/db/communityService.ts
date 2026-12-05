import type {
  AccountRole,
  ForumCategory,
  ForumComment,
  ForumPost,
  MindmapSnapshot,
  SharePermission,
  SharedMindmapRecord,
  UserAccount,
} from '../types/community';
import { generateShareCode } from '../utils/shareCodec';
import { sanitizeHexColor } from '../utils/validation';
import { normalizeHandle } from './authService';
import { localDb } from './localDb';
import { getSupabaseClient } from './syncService';

function createEntityId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

interface RemotePostRow {
  id: string;
  author_id: string;
  author_name: string;
  author_handle: string;
  author_avatar_color: string;
  author_role?: AccountRole | null;
  title: string;
  summary: string;
  category: Exclude<ForumCategory, 'all'>;
  tags: string[];
  snapshot: MindmapSnapshot;
  node_count: number;
  edge_count: number;
  group_count: number;
  likes: string[];
  clone_count: number;
  comment_count: number;
  created_at: number;
  updated_at: number;
}

interface RemoteCommentRow {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  author_handle: string;
  author_avatar_color: string;
  author_role?: AccountRole | null;
  content: string;
  created_at: number;
}

interface RemoteShareRow {
  id: string;
  share_code: string;
  owner_id: string;
  owner_name: string;
  owner_handle: string;
  owner_avatar_color: string;
  recipient_email: string | null;
  recipient_handle: string | null;
  permission: SharePermission;
  title: string;
  message: string | null;
  snapshot: MindmapSnapshot;
  created_at: number;
  expires_at: number | null;
}

function fromRemotePost(row: RemotePostRow): ForumPost {
  return {
    id: row.id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorHandle: row.author_handle,
    authorAvatarColor: sanitizeHexColor(row.author_avatar_color, '#38BDF8'),
    authorRole: row.author_role === 'admin' ? 'admin' : 'user',
    title: row.title,
    summary: row.summary ?? '',
    category: row.category ?? 'tech',
    tags: Array.isArray(row.tags) ? row.tags : [],
    snapshot: row.snapshot ?? { nodes: [], edges: [], groups: [] },
    nodeCount: Number(row.node_count) || 0,
    edgeCount: Number(row.edge_count) || 0,
    groupCount: Number(row.group_count) || 0,
    likes: Array.isArray(row.likes) ? row.likes : [],
    cloneCount: Number(row.clone_count) || 0,
    commentCount: Number(row.comment_count) || 0,
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
  };
}

function toRemotePost(post: ForumPost): RemotePostRow {
  return {
    id: post.id,
    author_id: post.authorId,
    author_name: post.authorName,
    author_handle: post.authorHandle,
    author_avatar_color: post.authorAvatarColor,
    author_role: post.authorRole ?? 'user',
    title: post.title,
    summary: post.summary,
    category: post.category,
    tags: post.tags,
    snapshot: post.snapshot,
    node_count: post.nodeCount,
    edge_count: post.edgeCount,
    group_count: post.groupCount,
    likes: post.likes,
    clone_count: post.cloneCount,
    comment_count: post.commentCount,
    created_at: post.createdAt,
    updated_at: post.updatedAt,
  };
}

function fromRemoteComment(row: RemoteCommentRow): ForumComment {
  return {
    id: row.id,
    postId: row.post_id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorHandle: row.author_handle,
    authorAvatarColor: sanitizeHexColor(row.author_avatar_color, '#38BDF8'),
    authorRole: row.author_role === 'admin' ? 'admin' : 'user',
    content: row.content,
    createdAt: Number(row.created_at) || Date.now(),
  };
}

function fromRemoteShare(row: RemoteShareRow): SharedMindmapRecord {
  return {
    id: row.id,
    shareCode: row.share_code,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerHandle: row.owner_handle,
    ownerAvatarColor: sanitizeHexColor(row.owner_avatar_color, '#38BDF8'),
    recipientEmail: row.recipient_email ?? undefined,
    recipientHandle: row.recipient_handle ?? undefined,
    permission: row.permission === 'edit' ? 'edit' : 'view',
    title: row.title,
    message: row.message ?? undefined,
    snapshot: row.snapshot ?? { nodes: [], edges: [], groups: [] },
    createdAt: Number(row.created_at) || Date.now(),
    expiresAt: row.expires_at ?? undefined,
  };
}

function toRemoteShare(rec: SharedMindmapRecord): RemoteShareRow {
  return {
    id: rec.id,
    share_code: rec.shareCode,
    owner_id: rec.ownerId,
    owner_name: rec.ownerName,
    owner_handle: rec.ownerHandle,
    owner_avatar_color: rec.ownerAvatarColor,
    recipient_email: rec.recipientEmail ?? null,
    recipient_handle: rec.recipientHandle ?? null,
    permission: rec.permission,
    title: rec.title,
    message: rec.message ?? null,
    snapshot: rec.snapshot,
    created_at: rec.createdAt,
    expires_at: rec.expiresAt ?? null,
  };
}

export async function listForumPosts(): Promise<ForumPost[]> {
  const localPosts = await localDb.forumPosts.toArray();
  const byId = new Map<string, ForumPost>(localPosts.map((p) => [p.id, p]));

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data } = await client
        .from('nv_forum_posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(80);
      if (Array.isArray(data)) {
        const remote = (data as RemotePostRow[]).map(fromRemotePost);
        for (const p of remote) {
          const existing = byId.get(p.id);
          if (!existing || p.updatedAt >= existing.updatedAt) {
            byId.set(p.id, p);
          }
        }
        await localDb.forumPosts.bulkPut(remote);
      }
    } catch {
      // keep local posts when offline or table not provisioned yet
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.createdAt - a.createdAt);
}

export async function publishForumPost(
  input: {
    title: string;
    summary: string;
    category: Exclude<ForumCategory, 'all'>;
    tags: string[];
    snapshot: MindmapSnapshot;
  },
  author: UserAccount,
): Promise<ForumPost> {
  const now = Date.now();
  const cleanSnapshot: MindmapSnapshot = {
    nodes: input.snapshot.nodes.filter((n) => n.syncStatus !== 'deleted'),
    edges: input.snapshot.edges.filter((e) => e.syncStatus !== 'deleted'),
    groups: input.snapshot.groups.filter((g) => g.syncStatus !== 'deleted'),
  };

  const post: ForumPost = {
    id: createEntityId('post'),
    authorId: author.id,
    authorName: author.displayName,
    authorHandle: author.handle,
    authorAvatarColor: author.avatarColor,
    authorRole: author.role,
    title: input.title.trim().slice(0, 140),
    summary: input.summary.trim().slice(0, 600),
    category: input.category,
    tags: Array.from(new Set(input.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))).slice(
      0,
      8,
    ),
    snapshot: cleanSnapshot,
    nodeCount: cleanSnapshot.nodes.length,
    edgeCount: cleanSnapshot.edges.length,
    groupCount: cleanSnapshot.groups.length,
    likes: [],
    cloneCount: 0,
    commentCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await localDb.forumPosts.put(post);

  const client = getSupabaseClient();
  if (client && author.provider === 'supabase') {
    try {
      const { error } = await client.from('nv_forum_posts').insert(toRemotePost(post));
      if (error) {
        console.warn('[NodeVerse communityService] Remote post publish error:', error.message);
      }
    } catch {
      // ignore if remote forum table is unavailable
    }
  }

  return post;
}

export async function deleteForumPost(postId: string, actor: UserAccount): Promise<void> {
  const existing = await localDb.forumPosts.get(postId);
  if (!existing || (existing.authorId !== actor.id && actor.role !== 'admin')) {
    throw new Error('UNAUTHORIZED_DELETE');
  }

  await localDb.transaction('rw', localDb.forumPosts, localDb.forumComments, async () => {
    await localDb.forumPosts.delete(postId);
    await localDb.forumComments.where('postId').equals(postId).delete();
  });

  const client = getSupabaseClient();
  if (client) {
    try {
      const query = client.from('nv_forum_posts').delete().eq('id', postId);
      if (actor.role !== 'admin') {
        await query.eq('author_id', actor.id);
      } else {
        await query;
      }
    } catch {
      // ignore remote error
    }
  }
}

export async function deleteForumComment(
  commentId: string,
  actor: UserAccount,
): Promise<{ postId: string; updatedPost: ForumPost | null }> {
  const existing = await localDb.forumComments.get(commentId);
  if (!existing || (existing.authorId !== actor.id && actor.role !== 'admin')) {
    throw new Error('UNAUTHORIZED_DELETE');
  }

  const postId = existing.postId;
  let updatedPost: ForumPost | null = null;

  await localDb.transaction('rw', localDb.forumComments, localDb.forumPosts, async () => {
    await localDb.forumComments.delete(commentId);
    const post = await localDb.forumPosts.get(postId);
    if (post) {
      const count = await localDb.forumComments.where('postId').equals(postId).count();
      updatedPost = {
        ...post,
        commentCount: count,
        updatedAt: Date.now(),
      };
      await localDb.forumPosts.put(updatedPost);
    }
  });

  const client = getSupabaseClient();
  if (client) {
    try {
      const query = client.from('nv_forum_comments').delete().eq('id', commentId);
      if (actor.role !== 'admin') {
        await query.eq('author_id', actor.id);
      } else {
        await query;
      }
    } catch {
      // ignore remote error
    }
  }

  return { postId, updatedPost };
}

export async function toggleLikeForumPost(
  postId: string,
  userId: string,
): Promise<ForumPost | null> {
  const existing = await localDb.forumPosts.get(postId);
  if (!existing) return null;

  const hasLiked = existing.likes.includes(userId);
  const nextLikes = hasLiked
    ? existing.likes.filter((id) => id !== userId)
    : [...existing.likes, userId];

  const updated: ForumPost = {
    ...existing,
    likes: nextLikes,
    updatedAt: Date.now(),
  };

  await localDb.forumPosts.put(updated);

  const client = getSupabaseClient();
  if (client) {
    try {
      const rpcRes = await client.rpc('nv_toggle_post_like', { p_post_id: postId });
      if (rpcRes.error) {
        await client
          .from('nv_forum_posts')
          .update({ likes: nextLikes, updated_at: updated.updatedAt })
          .eq('id', postId);
      }
    } catch {
      // ignore remote error
    }
  }

  return updated;
}

export async function incrementPostCloneCount(postId: string): Promise<ForumPost | null> {
  const existing = await localDb.forumPosts.get(postId);
  if (!existing) return null;

  const updated: ForumPost = {
    ...existing,
    cloneCount: existing.cloneCount + 1,
    updatedAt: Date.now(),
  };
  await localDb.forumPosts.put(updated);

  const client = getSupabaseClient();
  if (client) {
    try {
      const rpcRes = await client.rpc('nv_increment_post_clone', { p_post_id: postId });
      if (rpcRes.error) {
        await client
          .from('nv_forum_posts')
          .update({ clone_count: updated.cloneCount, updated_at: updated.updatedAt })
          .eq('id', postId);
      }
    } catch {
      // ignore remote error
    }
  }
  return updated;
}

export async function listForumComments(postId: string): Promise<ForumComment[]> {
  const localComments = await localDb.forumComments.where('postId').equals(postId).toArray();
  const byId = new Map<string, ForumComment>(localComments.map((c) => [c.id, c]));

  const client = getSupabaseClient();
  if (client) {
    try {
      const { data } = await client
        .from('nv_forum_comments')
        .select('*')
        .eq('post_id', postId)
        .order('created_at', { ascending: true });
      if (Array.isArray(data)) {
        const remote = (data as RemoteCommentRow[]).map(fromRemoteComment);
        for (const c of remote) byId.set(c.id, c);
        await localDb.forumComments.bulkPut(remote);
      }
    } catch {
      // ignore remote error
    }
  }

  return Array.from(byId.values()).sort((a, b) => a.createdAt - b.createdAt);
}

export async function addForumComment(
  postId: string,
  content: string,
  author: UserAccount,
): Promise<{ comment: ForumComment; updatedPost: ForumPost | null }> {
  const clean = content.trim().slice(0, 600);
  if (!clean) {
    throw new Error('EMPTY_COMMENT');
  }

  const comment: ForumComment = {
    id: createEntityId('cmt'),
    postId,
    authorId: author.id,
    authorName: author.displayName,
    authorHandle: author.handle,
    authorAvatarColor: author.avatarColor,
    authorRole: author.role,
    content: clean,
    createdAt: Date.now(),
  };

  await localDb.forumComments.put(comment);

  const post = await localDb.forumPosts.get(postId);
  let updatedPost: ForumPost | null = null;
  if (post) {
    const count = await localDb.forumComments.where('postId').equals(postId).count();
    updatedPost = {
      ...post,
      commentCount: count,
      updatedAt: Date.now(),
    };
    await localDb.forumPosts.put(updatedPost);
  }

  const client = getSupabaseClient();
  if (client && author.provider === 'supabase') {
    try {
      const { error: commentErr } = await client.from('nv_forum_comments').insert({
        id: comment.id,
        post_id: comment.postId,
        author_id: comment.authorId,
        author_name: comment.authorName,
        author_handle: comment.authorHandle,
        author_avatar_color: comment.authorAvatarColor,
        author_role: comment.authorRole ?? 'user',
        content: comment.content,
        created_at: comment.createdAt,
      });
      if (commentErr) {
        console.warn('[NodeVerse communityService] Remote comment insert error:', commentErr.message);
      }
    } catch {
      // ignore remote error (DB trigger trg_nv_sync_post_comment_count maintains comment_count)
    }
  }

  return { comment, updatedPost };
}

export async function createShareRecord(
  input: {
    title: string;
    message?: string;
    recipient?: string;
    permission: SharePermission;
    snapshot: MindmapSnapshot;
  },
  owner: UserAccount,
): Promise<SharedMindmapRecord> {
  const rawRecipient = input.recipient?.trim() ?? '';
  let recipientEmail: string | undefined;
  let recipientHandle: string | undefined;

  if (rawRecipient) {
    if (rawRecipient.includes('@') && !rawRecipient.startsWith('@')) {
      recipientEmail = rawRecipient.toLowerCase();
    } else {
      const normalized = normalizeHandle(rawRecipient);
      if (normalized) recipientHandle = normalized;
    }
  }

  let shareCode = generateShareCode();
  for (let i = 0; i < 5; i++) {
    const clash = await localDb.sharedMindmaps.where('shareCode').equals(shareCode).first();
    if (!clash) break;
    shareCode = generateShareCode();
  }

  const record: SharedMindmapRecord = {
    id: createEntityId('shr'),
    shareCode,
    ownerId: owner.id,
    ownerName: owner.displayName,
    ownerHandle: owner.handle,
    ownerAvatarColor: owner.avatarColor,
    recipientEmail,
    recipientHandle,
    permission: input.permission,
    title: input.title.trim().slice(0, 140) || 'Shared Mindmap',
    message: input.message?.trim() ? input.message.trim().slice(0, 400) : undefined,
    snapshot: {
      nodes: input.snapshot.nodes.filter((n) => n.syncStatus !== 'deleted'),
      edges: input.snapshot.edges.filter((e) => e.syncStatus !== 'deleted'),
      groups: input.snapshot.groups.filter((g) => g.syncStatus !== 'deleted'),
    },
    createdAt: Date.now(),
  };

  await localDb.sharedMindmaps.put(record);

  const client = getSupabaseClient();
  if (client && owner.provider === 'supabase') {
    try {
      const { error } = await client.from('nv_shared_mindmaps').insert(toRemoteShare(record));
      if (error) {
        console.warn('[NodeVerse communityService] Remote share insert error:', error.message);
      }
    } catch {
      // ignore remote error
    }
  }

  return record;
}

export async function listUserShares(user: UserAccount | null): Promise<{
  sent: SharedMindmapRecord[];
  received: SharedMindmapRecord[];
}> {
  if (!user) return { sent: [], received: [] };

  const localAll = await localDb.sharedMindmaps.toArray();
  const byId = new Map<string, SharedMindmapRecord>(localAll.map((s) => [s.id, s]));

  const client = getSupabaseClient();
  if (client && user.provider === 'supabase') {
    try {
      const { data } = await client
        .from('nv_shared_mindmaps')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (Array.isArray(data)) {
        const remote = (data as RemoteShareRow[]).map(fromRemoteShare);
        for (const r of remote) byId.set(r.id, r);
        await localDb.sharedMindmaps.bulkPut(remote);
      }
    } catch {
      // keep local cache
    }
  }

  const userEmail = user.email.toLowerCase();
  const userHandle = user.handle.toLowerCase();
  const sent: SharedMindmapRecord[] = [];
  const received: SharedMindmapRecord[] = [];

  for (const item of byId.values()) {
    if (item.ownerId === user.id) {
      sent.push(item);
    }
    const matchesEmail = item.recipientEmail && item.recipientEmail.toLowerCase() === userEmail;
    const matchesHandle = item.recipientHandle && item.recipientHandle.toLowerCase() === userHandle;
    if ((matchesEmail || matchesHandle) && item.ownerId !== user.id) {
      received.push(item);
    }
  }

  sent.sort((a, b) => b.createdAt - a.createdAt);
  received.sort((a, b) => b.createdAt - a.createdAt);

  return { sent, received };
}

export async function lookupShareByCode(code: string): Promise<SharedMindmapRecord | null> {
  const cleanCode = code.trim().toUpperCase();
  if (!cleanCode) return null;

  const local = await localDb.sharedMindmaps.where('shareCode').equals(cleanCode).first();
  if (local) return local;

  const client = getSupabaseClient();
  if (client) {
    try {
      const rpcRes = await client.rpc('nv_lookup_share_by_code', { p_code: cleanCode });
      if (!rpcRes.error && Array.isArray(rpcRes.data) && rpcRes.data[0]) {
        const mapped = fromRemoteShare(rpcRes.data[0] as RemoteShareRow);
        await localDb.sharedMindmaps.put(mapped);
        return mapped;
      }

      const { data } = await client
        .from('nv_shared_mindmaps')
        .select('*')
        .eq('share_code', cleanCode)
        .maybeSingle();
      if (data) {
        const mapped = fromRemoteShare(data as RemoteShareRow);
        await localDb.sharedMindmaps.put(mapped);
        return mapped;
      }
    } catch {
      // ignore error
    }
  }

  return null;
}

export async function revokeShareRecord(shareId: string, ownerId: string): Promise<void> {
  const existing = await localDb.sharedMindmaps.get(shareId);
  if (!existing || existing.ownerId !== ownerId) {
    throw new Error('UNAUTHORIZED_REVOKE');
  }

  await localDb.sharedMindmaps.delete(shareId);

  const client = getSupabaseClient();
  if (client) {
    try {
      await client
        .from('nv_shared_mindmaps')
        .delete()
        .eq('id', shareId)
        .eq('owner_id', ownerId);
    } catch {
      // ignore remote error
    }
  }
}

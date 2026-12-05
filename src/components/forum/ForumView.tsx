import React, { useEffect, useMemo, useState } from 'react';
import {
  Box,
  CopyPlus,
  GitMerge,
  Heart,
  MessageSquare,
  Network,
  PlusCircle,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useAuthStore } from '../../store/useAuthStore';
import { useCommunityStore, type ForumSortMode } from '../../store/useCommunityStore';
import { useGraphStore } from '../../store/useGraphStore';
import {
  canDeleteForumComment,
  canDeleteForumPost,
  type ForumCategory,
  type ForumPost,
} from '../../types/community';
import { MiniGraphPreview } from '../ui/MiniGraphPreview';
import { NativeModal } from '../ui/NativeModal';

interface ForumViewProps {
  onOpenAuth: () => void;
  publishPromptTick?: number;
}

const CATEGORIES: readonly ForumCategory[] = [
  'all',
  'tech',
  'business',
  'study',
  'creative',
  'personal',
] as const;

export function ForumView({
  onOpenAuth,
  publishPromptTick = 0,
}: ForumViewProps): React.ReactElement {
  const t = useI18n();
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);

  const posts = useCommunityStore((s) => s.posts);
  const commentsByPost = useCommunityStore((s) => s.commentsByPost);
  const selectedCategory = useCommunityStore((s) => s.selectedCategory);
  const sortBy = useCommunityStore((s) => s.sortBy);
  const forumSearch = useCommunityStore((s) => s.forumSearch);

  const setSelectedCategory = useCommunityStore((s) => s.setSelectedCategory);
  const setSortBy = useCommunityStore((s) => s.setSortBy);
  const setForumSearch = useCommunityStore((s) => s.setForumSearch);
  const publishCurrentGraph = useCommunityStore((s) => s.publishCurrentGraph);
  const toggleLike = useCommunityStore((s) => s.toggleLike);
  const loadComments = useCommunityStore((s) => s.loadComments);
  const addComment = useCommunityStore((s) => s.addComment);
  const deleteComment = useCommunityStore((s) => s.deleteComment);
  const deletePost = useCommunityStore((s) => s.deletePost);
  const clonePostToWorkspace = useCommunityStore((s) => s.clonePostToWorkspace);

  const [detailPostId, setDetailPostId] = useState<string | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);

  // Publish form state
  const [postTitle, setPostTitle] = useState('');
  const [postSummary, setPostSummary] = useState('');
  const [postCategory, setPostCategory] =
    useState<Exclude<ForumCategory, 'all'>>('tech');
  const [postTags, setPostTags] = useState('');
  const [publishing, setPublishing] = useState(false);

  // Comment state
  const [commentText, setCommentText] = useState('');

  useEffect(() => {
    if (publishPromptTick > 0) {
      if (user) {
        setPostTitle(nodes[0]?.title || '');
        setPublishOpen(true);
      } else {
        onOpenAuth();
      }
    }
  }, [publishPromptTick, user, nodes, onOpenAuth]);

  const activeDetailPost: ForumPost | null = useMemo(
    () => (detailPostId ? posts.find((p) => p.id === detailPostId) ?? null : null),
    [detailPostId, posts],
  );

  useEffect(() => {
    if (detailPostId) {
      void loadComments(detailPostId);
    }
  }, [detailPostId, loadComments]);

  const filteredPosts = useMemo(() => {
    const q = forumSearch.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q) ||
        p.authorHandle.toLowerCase().includes(q) ||
        p.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'popular') {
        return b.likes.length - a.likes.length || b.createdAt - a.createdAt;
      }
      if (sortBy === 'mostCloned') {
        return b.cloneCount - a.cloneCount || b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt;
    });
  }, [posts, selectedCategory, forumSearch, sortBy]);

  const handleOpenPublish = () => {
    if (!user) {
      onOpenAuth();
      return;
    }
    setPostTitle(nodes[0]?.title || '');
    setPostSummary('');
    setPostTags('');
    setPublishOpen(true);
  };

  const handlePublishSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPublishing(true);
    try {
      const tags = postTags
        .split(',')
        .map((s) => s.trim().replace(/^#/, ''))
        .filter(Boolean);
      await publishCurrentGraph(
        {
          title: postTitle.trim() || nodes[0]?.title || 'Mindmap',
          summary: postSummary.trim(),
          category: postCategory,
          tags,
        },
        user,
      );
      setPublishOpen(false);
    } finally {
      setPublishing(false);
    }
  };

  const handleLikeClick = (post: ForumPost) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    void toggleLike(post.id, user);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (!activeDetailPost || !commentText.trim()) return;
    await addComment(activeDetailPost.id, commentText, user);
    setCommentText('');
  };

  const detailComments = activeDetailPost
    ? commentsByPost[activeDetailPost.id] ?? []
    : [];

  return (
    <section className="nexus-scroll nv-canvas-ambient h-full w-full overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] p-5 shadow-md backdrop-blur-xl sm:flex-row sm:items-center">
          <div>
            <h1 className="font-mono-heading text-lg font-bold text-[var(--nv-text)] sm:text-xl">
              {t.forum.title}
            </h1>
            <p className="mt-1 max-w-2xl text-xs text-[var(--nv-text-muted)] sm:text-sm">
              {t.forum.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleOpenPublish}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600"
          >
            <PlusCircle className="h-4 w-4" aria-hidden="true" />
            {user ? t.forum.publishBtn : t.forum.loginToPublish}
          </button>
        </div>

        {/* Role status strip (Guest / Admin) */}
        {role === 'guest' && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-4 py-2.5 text-xs text-[var(--nv-text-muted)]">
            <span>{t.forum.guestBanner}</span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="font-semibold text-[var(--nv-accent)] hover:underline"
            >
              {t.topBar.signInButton}
            </button>
          </div>
        )}
        {role === 'admin' && (
          <div className="flex items-center gap-2 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2 text-xs text-indigo-500">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t.forum.adminModerationBanner}</span>
          </div>
        )}

        {/* Search, Sort & Category Filter Bar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                      : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
                  }`}
                >
                  {t.forum.categories[cat]}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--nv-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={forumSearch}
                onChange={(e) => setForumSearch(e.target.value)}
                placeholder={t.forum.searchPlaceholder}
                className="h-9 w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] pl-8 pr-3 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ForumSortMode)}
              aria-label="Sort forum posts"
              className="h-9 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 text-xs font-medium text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
            >
              <option value="latest">{t.forum.sortLatest}</option>
              <option value="popular">{t.forum.sortPopular}</option>
              <option value="mostCloned">{t.forum.sortMostCloned}</option>
            </select>
          </div>
        </div>

        {/* Forum Cards Grid */}
        {filteredPosts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[var(--nv-border)] bg-[var(--nv-surface)] p-10 text-center text-sm text-[var(--nv-text-muted)]">
            {t.forum.emptyState}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filteredPosts.map((post) => {
              const liked = Boolean(user && post.likes.includes(user.id));
              return (
                <article
                  key={post.id}
                  className="flex flex-col justify-between rounded-3xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-4 shadow-sm transition hover:border-[var(--nv-border-strong)] hover:shadow-md"
                >
                  <div>
                    <div
                      onClick={() => setDetailPostId(post.id)}
                      className="cursor-pointer"
                    >
                      <MiniGraphPreview
                        snapshot={post.snapshot}
                        height={132}
                        label={post.title}
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="rounded-full border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2.5 py-0.5 text-[10px] font-semibold text-[var(--nv-accent)]">
                        {t.forum.categories[post.category]}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--nv-text-subtle)]">
                        {t.forum.nodesStat(post.nodeCount)} · {t.forum.edgesStat(post.edgeCount)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setDetailPostId(post.id)}
                      className="mt-2 block text-left text-sm font-bold text-[var(--nv-text)] transition hover:text-[var(--nv-accent)]"
                    >
                      {post.title}
                    </button>

                    {post.summary && (
                      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--nv-text-muted)]">
                        {post.summary}
                      </p>
                    )}

                    {post.tags.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1">
                        {post.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md border border-[var(--nv-border)] bg-[var(--nv-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--nv-text-muted)]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 space-y-3 border-t border-[var(--nv-border)] pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          style={{ backgroundColor: post.authorAvatarColor }}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                        >
                          {post.authorName.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="truncate text-[11px] font-medium text-[var(--nv-text-muted)]">
                          {post.authorName}
                        </span>
                        {(post.authorRole === 'admin' || post.authorHandle === 'admin') && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500">
                            <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                            {t.forum.adminBadge}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 text-[11px] text-[var(--nv-text-muted)]">
                        <button
                          type="button"
                          onClick={() => handleLikeClick(post)}
                          aria-pressed={liked}
                          className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 transition ${
                            liked
                              ? 'bg-rose-500/15 font-semibold text-rose-500'
                              : 'hover:bg-[var(--nv-hover)]'
                          }`}
                        >
                          <Heart
                            className={`h-3.5 w-3.5 ${liked ? 'fill-rose-500' : ''}`}
                            aria-hidden="true"
                          />
                          <span>{post.likes.length}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setDetailPostId(post.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-1.5 py-0.5 hover:bg-[var(--nv-hover)]"
                        >
                          <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{post.commentCount}</span>
                        </button>

                        <span className="inline-flex items-center gap-1">
                          <CopyPlus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{post.cloneCount}</span>
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDetailPostId(post.id)}
                        className="rounded-xl border border-[var(--nv-border)] py-1.5 text-[11px] font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
                      >
                        {t.forum.viewDetails}
                      </button>
                      <button
                        type="button"
                        onClick={() => void clonePostToWorkspace(post.id, 'new-board', '2d')}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-sky-500/15 py-1.5 text-[11px] font-semibold text-[var(--nv-accent)] transition hover:bg-sky-500/25"
                      >
                        <Network className="h-3 w-3" aria-hidden="true" />
                        {t.forum.open2d}
                      </button>
                      <button
                        type="button"
                        onClick={() => void clonePostToWorkspace(post.id, 'new-board', '3d')}
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-emerald-500/15 py-1.5 text-[11px] font-semibold text-[var(--nv-emerald)] transition hover:bg-emerald-500/25"
                      >
                        <Box className="h-3 w-3" aria-hidden="true" />
                        {t.forum.open3d}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Post Detail & Comments Modal */}
      <NativeModal
        open={Boolean(activeDetailPost)}
        onClose={() => setDetailPostId(null)}
        title={activeDetailPost?.title ?? ''}
        maxWidthClass="nv-modal-xl"
      >
        {activeDetailPost && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
            <div className="space-y-4 lg:col-span-3">
              <MiniGraphPreview snapshot={activeDetailPost.snapshot} height={220} />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    style={{ backgroundColor: activeDetailPost.authorAvatarColor }}
                    className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white"
                  >
                    {activeDetailPost.authorName.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-xs font-medium text-[var(--nv-text)]">
                    {t.forum.byAuthor(
                      activeDetailPost.authorName,
                      activeDetailPost.authorHandle,
                    )}
                  </span>
                  {(activeDetailPost.authorRole === 'admin' ||
                    activeDetailPost.authorHandle === 'admin') && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-500">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      {t.forum.adminBadge}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-[var(--nv-text-muted)]">
                  <span>{t.forum.likesCount(activeDetailPost.likes.length)}</span>
                  <span>·</span>
                  <span>{t.forum.clonesCount(activeDetailPost.cloneCount)}</span>
                </div>
              </div>

              {activeDetailPost.summary && (
                <p className="text-xs leading-relaxed text-[var(--nv-text-muted)] sm:text-sm">
                  {activeDetailPost.summary}
                </p>
              )}

              {/* Key nodes outline */}
              <div>
                <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--nv-text-muted)]">
                  {t.forum.outlineHeading}
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {activeDetailPost.snapshot.nodes.slice(0, 12).map((n) => (
                    <span
                      key={n.id}
                      style={{ borderColor: `${n.color}55` }}
                      className="inline-flex items-center gap-1.5 rounded-lg border bg-[var(--nv-muted)] px-2 py-1 text-[11px] text-[var(--nv-text)]"
                    >
                      <span
                        style={{ backgroundColor: n.color }}
                        className="h-2 w-2 rounded-full"
                      />
                      {n.title}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--nv-border)] pt-3">
                <button
                  type="button"
                  onClick={() => handleLikeClick(activeDetailPost)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    user && activeDetailPost.likes.includes(user.id)
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-500'
                      : 'border-[var(--nv-border)] text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.forum.likesCount(activeDetailPost.likes.length)}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void clonePostToWorkspace(activeDetailPost.id, 'new-board', '2d');
                    setDetailPostId(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-600"
                >
                  <Network className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.forum.open2d}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void clonePostToWorkspace(activeDetailPost.id, 'new-board', '3d');
                    setDetailPostId(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.forum.open3d}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    void clonePostToWorkspace(activeDetailPost.id, 'merge', '2d');
                    setDetailPostId(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] px-3 py-2 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                >
                  <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.forum.mergeToCanvas}
                </button>

                {canDeleteForumPost(user, activeDetailPost) && user && (
                  <button
                    type="button"
                    onClick={() => {
                      void deletePost(activeDetailPost.id, user);
                      setDetailPostId(null);
                    }}
                    className="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {t.forum.deletePost}
                  </button>
                )}
              </div>
            </div>

            {/* Discussion column */}
            <div className="flex flex-col rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5 lg:col-span-2">
              <h3 className="text-xs font-bold text-[var(--nv-text)]">
                {t.forum.commentsTitle(detailComments.length)}
              </h3>

              <div className="nexus-scroll my-3 max-h-72 flex-1 space-y-2.5 overflow-y-auto pr-1">
                {detailComments.length === 0 ? (
                  <p className="text-xs text-[var(--nv-text-muted)]">{t.forum.noComments}</p>
                ) : (
                  detailComments.map((cmt) => (
                    <div
                      key={cmt.id}
                      className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          style={{ backgroundColor: cmt.authorAvatarColor }}
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
                        >
                          {cmt.authorName.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="truncate text-xs font-semibold text-[var(--nv-text)]">
                          {cmt.authorName}
                        </span>
                        {(cmt.authorRole === 'admin' || cmt.authorHandle === 'admin') && (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-indigo-500/15 px-1.5 py-0.5 text-[9px] font-bold text-indigo-500">
                            <ShieldCheck className="h-2.5 w-2.5" aria-hidden="true" />
                            {t.forum.adminBadge}
                          </span>
                        )}
                        <span className="font-mono text-[10px] text-[var(--nv-text-subtle)]">
                          @{cmt.authorHandle}
                        </span>
                        {canDeleteForumComment(user, cmt) && user && (
                          <button
                            type="button"
                            onClick={() =>
                              void deleteComment(cmt.id, activeDetailPost.id, user)
                            }
                            aria-label={t.forum.deleteComment}
                            title={t.forum.deleteComment}
                            className="ml-auto rounded p-1 text-[var(--nv-text-subtle)] transition hover:bg-rose-500/10 hover:text-rose-500"
                          >
                            <Trash2 className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--nv-text)]">
                        {cmt.content}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {user ? (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder={t.forum.commentPlaceholder}
                    className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!commentText.trim()}
                    aria-label={t.forum.sendComment}
                    className="inline-flex shrink-0 items-center justify-center rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-45"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setDetailPostId(null);
                    onOpenAuth();
                  }}
                  className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 text-xs font-medium text-[var(--nv-accent)] hover:bg-[var(--nv-hover)]"
                >
                  {t.forum.loginToComment}
                </button>
              )}
            </div>
          </div>
        )}
      </NativeModal>

      {/* Publish Current Mindmap Modal */}
      <NativeModal
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={t.forum.publishModalTitle}
        maxWidthClass="nv-modal-lg"
      >
        <form onSubmit={handlePublishSubmit} className="space-y-4">
          <MiniGraphPreview snapshot={{ nodes, edges, groups }} height={124} />

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
              {t.forum.postTitleLabel}
            </label>
            <input
              type="text"
              required
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder={t.forum.postTitlePlaceholder}
              className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                {t.forum.categoryLabel}
              </label>
              <select
                value={postCategory}
                onChange={(e) =>
                  setPostCategory(e.target.value as Exclude<ForumCategory, 'all'>)
                }
                className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              >
                {CATEGORIES.filter((c): c is Exclude<ForumCategory, 'all'> => c !== 'all').map(
                  (c) => (
                    <option key={c} value={c}>
                      {t.forum.categories[c]}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                {t.forum.tagsLabel}
              </label>
              <input
                type="text"
                value={postTags}
                onChange={(e) => setPostTags(e.target.value)}
                placeholder={t.forum.tagsPlaceholder}
                className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 font-mono text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
              {t.forum.postSummaryLabel}
            </label>
            <textarea
              rows={3}
              value={postSummary}
              onChange={(e) => setPostSummary(e.target.value)}
              placeholder={t.forum.postSummaryPlaceholder}
              className="w-full resize-none rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setPublishOpen(false)}
              className="rounded-xl border border-[var(--nv-border)] px-3.5 py-2 text-xs font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)]"
            >
              {t.incomingShare.cancel}
            </button>
            <button
              type="submit"
              disabled={publishing || !postTitle.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {t.forum.publishSubmit}
            </button>
          </div>
        </form>
      </NativeModal>
    </section>
  );
}

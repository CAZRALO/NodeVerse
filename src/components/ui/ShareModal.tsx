import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Globe2,
  Inbox,
  KeyRound,
  Link2,
  Send,
  Share2,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { DEFAULT_ADMIN_ID } from '../../db/authService';
import { useI18n } from '../../i18n/translations';
import { useAuthStore } from '../../store/useAuthStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { SharePermission, SharedMindmapRecord } from '../../types/community';
import { buildShareUrl, encodeSharePayload, generateShareCode } from '../../utils/shareCodec';
import { MiniGraphPreview } from './MiniGraphPreview';
import { NativeModal } from './NativeModal';

interface ShareModalProps {
  open: boolean;
  onClose: () => void;
  onOpenAuth: () => void;
  onPublishToForum: () => void;
}

export function ShareModal({
  open,
  onClose,
  onOpenAuth,
  onPublishToForum,
}: ShareModalProps): React.ReactElement {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const user = useAuthStore((s) => s.user);
  const directory = useAuthStore((s) => s.directory);

  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const activeBoard = boards.find((b) => b.id === activeBoardId);

  const sentShares = useCommunityStore((s) => s.sentShares);
  const receivedShares = useCommunityStore((s) => s.receivedShares);
  const shareCurrentGraph = useCommunityStore((s) => s.shareCurrentGraph);
  const resolveShareInput = useCommunityStore((s) => s.resolveShareInput);
  const openShareRecord = useCommunityStore((s) => s.openShareRecord);
  const revokeShare = useCommunityStore((s) => s.revokeShare);
  const enterReadOnlyPreview = useGraphStore((s) => s.enterReadOnlyPreview);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);

  const [tab, setTab] = useState<'share' | 'received' | 'sent'>('share');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [recipient, setRecipient] = useState('');
  const [permission, setPermission] = useState<SharePermission>('view');
  const [codeInput, setCodeInput] = useState('');

  const [generated, setGenerated] = useState<{
    code: string;
    portableUrl: string;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<'link' | 'code' | string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentSnapshot = useMemo(
    () => ({ nodes, edges, groups }),
    [nodes, edges, groups],
  );

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setErrMsg(null);
    setStatusMsg(null);
    if (!title) {
      setTitle(activeBoard?.name || nodes[0]?.title || 'NodeVerse Mindmap');
    }
  }, [open, activeBoard?.name, nodes, title]);

  const otherUsers = useMemo(
    () =>
      user
        ? directory.filter((u) => u.id !== user.id && u.id !== DEFAULT_ADMIN_ID).slice(0, 8)
        : [],
    [directory, user],
  );

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setErrMsg(t.exportModal.clipboardError);
    }
  };

  const handleCopyRecordLink = async (item: SharedMindmapRecord) => {
    try {
      const encoded = await encodeSharePayload({
        v: 1,
        code: item.shareCode,
        title: item.title,
        authorName: item.ownerName,
        authorHandle: item.ownerHandle,
        message: item.message,
        permission: item.permission,
        createdAt: item.createdAt,
        snapshot: item.snapshot,
      });
      await copyText(buildShareUrl(encoded, 'inline'), `link-${item.id}`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.exportModal.clipboardError);
    }
  };

  const handleCreateShare = async (isDirect: boolean) => {
    if (isDirect && !user) {
      onClose();
      onOpenAuth();
      return;
    }
    setSubmitting(true);
    setErrMsg(null);
    setStatusMsg(null);
    try {
      const shareTitle =
        title.trim() || activeBoard?.name || nodes[0]?.title || 'NodeVerse Mindmap';
      if (!user) {
        const code = generateShareCode();
        const encoded = await encodeSharePayload({
          v: 1,
          code,
          title: shareTitle,
          authorName: isVi ? 'Người dùng NodeVerse' : 'NodeVerse User',
          authorHandle: 'guest',
          message: message.trim() || undefined,
          permission,
          createdAt: Date.now(),
          snapshot: currentSnapshot,
        });
        const portableUrl = buildShareUrl(encoded, 'inline');
        setGenerated({ code, portableUrl });
        setStatusMsg(
          isVi
            ? 'Đã tạo liên kết chia sẻ — có thể mở trực tiếp trên mọi thiết bị!'
            : 'Share link created — opens directly on any device!',
        );
        return;
      }

      const res = await shareCurrentGraph(
        {
          title: shareTitle,
          message: message.trim() || undefined,
          recipient: isDirect ? recipient.trim() : undefined,
          permission,
        },
        user,
      );
      setGenerated({ code: res.record.shareCode, portableUrl: res.portableUrl });
      setStatusMsg(t.shareModal.shareSuccessMsg(res.record.shareCode));
      if (isDirect) setRecipient('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : t.shareModal.shareNotFoundErr);
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenCodeOrLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    try {
      await resolveShareInput(codeInput);
      setCodeInput('');
      onClose();
    } catch {
      setErrMsg(t.shareModal.shareNotFoundErr);
    }
  };

  const handleRevoke = async (id: string) => {
    if (!user) return;
    setErrMsg(null);
    await revokeShare(id, user);
    setStatusMsg(t.shareModal.shareRevokedMsg);
  };

  return (
    <NativeModal
      open={open}
      onClose={onClose}
      title={t.shareModal.title}
      maxWidthClass="nv-modal-lg"
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-1">
          <button
            type="button"
            aria-pressed={tab === 'share'}
            onClick={() => setTab('share')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'share'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.shareModal.tabShare}</span>
          </button>

          <button
            type="button"
            aria-pressed={tab === 'received'}
            onClick={() => setTab('received')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'received'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-emerald)] shadow-sm'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.shareModal.tabReceived}</span>
            {receivedShares.length > 0 && (
              <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 font-mono text-[10px] text-white">
                {receivedShares.length}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-pressed={tab === 'sent'}
            onClick={() => setTab('sent')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              tab === 'sent'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {t.shareModal.tabSent} ({sentShares.length})
            </span>
          </button>
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
          >
            {errMsg}
          </div>
        )}

        {tab === 'share' && (
          <div className="space-y-4">
            {!user && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
                <span>{t.shareModal.loginRequiredHint}</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuth();
                  }}
                  className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  {t.shareModal.signInNowBtn}
                </button>
              </div>
            )}

            <MiniGraphPreview snapshot={currentSnapshot} height={116} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                  {t.shareModal.mindmapTitleLabel}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.shareModal.mindmapTitlePlaceholder}
                  className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                  {t.shareModal.permissionLabel}
                </span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-1">
                  <button
                    type="button"
                    aria-pressed={permission === 'view'}
                    onClick={() => setPermission('view')}
                    className={`rounded-lg py-1 text-[11px] font-medium transition ${
                      permission === 'view'
                        ? 'bg-[var(--nv-surface)] text-[var(--nv-text)] shadow-sm'
                        : 'text-[var(--nv-text-muted)]'
                    }`}
                  >
                    {t.shareModal.permView}
                  </button>
                  <button
                    type="button"
                    aria-pressed={permission === 'edit'}
                    onClick={() => setPermission('edit')}
                    className={`rounded-lg py-1 text-[11px] font-medium transition ${
                      permission === 'edit'
                        ? 'bg-[var(--nv-surface)] text-[var(--nv-emerald)] shadow-sm'
                        : 'text-[var(--nv-text-muted)]'
                    }`}
                  >
                    {t.shareModal.permEdit}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                {t.shareModal.messageLabel}
              </label>
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t.shareModal.messagePlaceholder}
                className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
            </div>

            {/* Direct Share to User */}
            <div className="space-y-2.5 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nv-text)]">
                <UserCheck className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
                {t.shareModal.directShareHeading}
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder={t.shareModal.recipientPlaceholder}
                  className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={submitting || !recipient.trim()}
                  onClick={() => void handleCreateShare(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-45"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.shareModal.sendDirectBtn}
                </button>
              </div>

              {otherUsers.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] text-[var(--nv-text-muted)]">
                    {t.shareModal.quickPickUsers}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {otherUsers.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setRecipient(`@${u.handle}`)}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-0.5 text-[11px] text-[var(--nv-text)] transition hover:border-[var(--nv-accent)]"
                      >
                        <span
                          style={{ backgroundColor: u.avatarColor }}
                          className="h-2 w-2 rounded-full"
                        />
                        <span>@{u.handle}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Instant Link & Code Share */}
            <div className="space-y-2.5 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nv-text)]">
                  <Link2 className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
                  {t.shareModal.linkShareHeading}
                </div>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleCreateShare(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.shareModal.createLinkBtn}
                </button>
              </div>

              <p className="text-[11px] text-[var(--nv-text-muted)]">
                {t.shareModal.portableLinkNote}
              </p>

              {generated && (
                <div className="space-y-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-heading text-xs font-bold text-[var(--nv-accent)]">
                      {generated.code}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(generated.code, 'code')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        {copiedKey === 'code' ? t.shareModal.copiedCode : t.shareModal.copyCode}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(generated.portableUrl, 'link')}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-[var(--nv-accent)] hover:bg-sky-500/25"
                      >
                        <Link2 className="h-3 w-3" aria-hidden="true" />
                        {copiedKey === 'link' ? t.shareModal.copiedLink : t.shareModal.copyLink}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onPublishToForum();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] py-2 text-xs font-medium text-[var(--nv-accent)] transition hover:bg-[var(--nv-hover)]"
            >
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              {t.shareModal.publishToForumCta}
            </button>
          </div>
        )}

        {tab === 'received' && (
          <div className="space-y-4">
            <form
              onSubmit={handleOpenCodeOrLink}
              className="space-y-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5"
            >
              <label className="block text-xs font-semibold text-[var(--nv-text)]">
                {t.shareModal.openByCodeHeading}
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder={t.shareModal.codeOrLinkPlaceholder}
                  className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 font-mono text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!codeInput.trim()}
                  className="shrink-0 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-45"
                >
                  {t.shareModal.openBtn}
                </button>
              </div>
            </form>

            {receivedShares.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--nv-border)] p-6 text-center text-xs text-[var(--nv-text-muted)]">
                {t.shareModal.noReceived}
              </div>
            ) : (
              <ul className="space-y-2.5">
                {receivedShares.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--nv-text)]">
                          {item.title}
                        </div>
                        <div className="text-[11px] text-[var(--nv-text-muted)]">
                          {t.incomingShare.fromAuthor(item.ownerName, item.ownerHandle)} ·{' '}
                          <span className="font-mono">{item.shareCode}</span>
                        </div>
                        {item.message && (
                          <p className="mt-1 text-xs italic text-[var(--nv-text-muted)]">
                            “{item.message}”
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        {item.permission === 'view' && (
                          <button
                            type="button"
                            onClick={() => {
                              enterReadOnlyPreview({
                                title: item.title,
                                authorName: item.ownerName,
                                authorHandle: item.ownerHandle,
                                snapshot: item.snapshot,
                              });
                              setViewMode('2d');
                              triggerFitView();
                              onClose();
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-500 hover:bg-amber-500/25"
                          >
                            <Eye className="h-3 w-3" aria-hidden="true" />
                            {isVi ? 'Chỉ xem' : 'Read-Only'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            void openShareRecord(item, 'merge', '2d');
                            onClose();
                          }}
                          className="rounded-xl border border-[var(--nv-border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                        >
                          {t.shareModal.openMergeBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void openShareRecord(item, 'new-board', '2d');
                            onClose();
                          }}
                          className="rounded-xl bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-600"
                        >
                          {isVi ? 'Mở bảng mới' : 'New Board'}
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {tab === 'sent' && (
          <div className="space-y-2.5">
            {sentShares.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--nv-border)] p-6 text-center text-xs text-[var(--nv-text-muted)]">
                {t.shareModal.noSent}
              </div>
            ) : (
              sentShares.map((item) => {
                const target = item.recipientHandle
                  ? `@${item.recipientHandle}`
                  : item.recipientEmail;
                return (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-[var(--nv-text)]">
                        {item.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--nv-text-muted)]">
                        <span className="font-mono font-semibold text-[var(--nv-accent)]">
                          {item.shareCode}
                        </span>
                        <span>·</span>
                        <span>
                          {target
                            ? t.shareModal.toRecipient(target)
                            : t.shareModal.publicLinkLabel}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopyRecordLink(item)}
                        className="inline-flex items-center gap-1 rounded-xl bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-[var(--nv-accent)] hover:bg-sky-500/25"
                      >
                        {copiedKey === `link-${item.id}` ? (
                          <Check className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Link2 className="h-3 w-3" aria-hidden="true" />
                        )}
                        {copiedKey === `link-${item.id}` ? t.shareModal.copiedLink : t.shareModal.copyLink}
                      </button>
                      <button
                        type="button"
                        onClick={() => void copyText(item.shareCode, item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[var(--nv-border)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        {copiedKey === item.id ? t.shareModal.copiedCode : t.shareModal.copyCode}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRevoke(item.id)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-medium text-rose-500 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                        {t.shareModal.revokeBtn}
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </NativeModal>
  );
}

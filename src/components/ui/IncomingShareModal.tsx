import React from 'react';
import { Box, Eye, GitMerge, Network, PlusSquare, Shield } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { MiniGraphPreview } from './MiniGraphPreview';
import { NativeModal } from './NativeModal';

export function IncomingShareModal(): React.ReactElement | null {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const incomingShare = useCommunityStore((s) => s.incomingShare);
  const acceptIncomingShare = useCommunityStore((s) => s.acceptIncomingShare);
  const viewIncomingShareReadOnly = useCommunityStore((s) => s.viewIncomingShareReadOnly);
  const dismissIncomingShare = useCommunityStore((s) => s.dismissIncomingShare);

  if (!incomingShare) return null;

  return (
    <NativeModal
      open={Boolean(incomingShare)}
      onClose={dismissIncomingShare}
      title={t.incomingShare.title}
      maxWidthClass="nv-modal-lg"
    >
      <div className="space-y-4">
        <MiniGraphPreview snapshot={incomingShare.snapshot} height={156} />

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[var(--nv-text)]">{incomingShare.title}</h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--nv-text-muted)]">
              <Shield className="h-3 w-3 text-[var(--nv-accent)]" aria-hidden="true" />
              {incomingShare.permission === 'edit'
                ? t.incomingShare.permissionEdit
                : t.incomingShare.permissionView}
            </span>
          </div>

          <p className="text-xs text-[var(--nv-text-muted)]">
            {t.incomingShare.fromAuthor(incomingShare.authorName, incomingShare.authorHandle)}
            {incomingShare.code ? ` · ${incomingShare.code}` : ''}
          </p>

          {incomingShare.message && (
            <p className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] px-3 py-2 text-xs italic text-[var(--nv-text)]">
              “{incomingShare.message}”
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-1 font-mono text-[11px] text-[var(--nv-text-muted)]">
            <span>{t.forum.nodesStat(incomingShare.snapshot.nodes.length)}</span>
            <span>·</span>
            <span>{t.forum.edgesStat(incomingShare.snapshot.edges.length)}</span>
            <span>·</span>
            <span>{t.forum.groupsStat(incomingShare.snapshot.groups.length)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--nv-border)] pt-3">
          <button
            type="button"
            onClick={dismissIncomingShare}
            className="rounded-xl border border-[var(--nv-border)] px-3 py-2 text-xs font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)]"
          >
            {t.incomingShare.cancel}
          </button>

          {incomingShare.permission === 'view' ? (
            <>
              <button
                type="button"
                onClick={() => void acceptIncomingShare('new-board', '2d')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-semibold text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
              >
                <PlusSquare className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
                {isVi ? 'Lưu bản sao (Bảng mới)' : 'Save Copy as New Board'}
              </button>

              <button
                type="button"
                onClick={() => viewIncomingShareReadOnly('2d')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                {isVi ? 'Xem ngay (Chỉ xem)' : 'Open Read-Only'}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void acceptIncomingShare('merge', '2d')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs font-semibold text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
              >
                <GitMerge className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
                {t.incomingShare.mergeCurrent}
              </button>

              <button
                type="button"
                onClick={() => void acceptIncomingShare('new-board', '3d')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-600"
              >
                <Box className="h-3.5 w-3.5" aria-hidden="true" />
                {isVi ? 'Mở bảng mới (3D)' : 'New Board (3D)'}
              </button>

              <button
                type="button"
                onClick={() => void acceptIncomingShare('new-board', '2d')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
              >
                <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <Network className="sr-only" aria-hidden="true" />
                {isVi ? 'Mở thành Bảng mới' : 'Open as New Board'}
              </button>
            </>
          )}
        </div>
      </div>
    </NativeModal>
  );
}

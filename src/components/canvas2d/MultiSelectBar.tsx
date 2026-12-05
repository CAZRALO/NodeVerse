import React from 'react';
import { FolderPlus, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE } from '../../types/graph';

export function MultiSelectBar(): React.ReactElement | null {
  const t = useI18n();
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const updateNodesBulk = useGraphStore((s) => s.updateNodesBulk);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const clearSelection = useGraphStore((s) => s.clearSelection);

  if (selectedNodeIds.length < 2) return null;

  return (
    <div
      role="region"
      aria-label={t.canvas2d.multiSelectAria}
      className="nv-slide-up pointer-events-auto absolute bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] px-3 py-2 shadow-xl backdrop-blur-xl lg:bottom-4"
    >
      <span className="font-mono-heading whitespace-nowrap text-xs font-semibold text-[var(--nv-accent)]">
        {t.canvas2d.selectedCount(selectedNodeIds.length)}
      </span>

      <span className="h-4 w-px bg-[var(--nv-border)]" aria-hidden="true" />

      <button
        type="button"
        onClick={() => createGroupFromSelection(selectedNodeIds)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600"
      >
        <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
        {t.canvas2d.batchGroup}
      </button>

      <div className="hidden items-center gap-1 sm:flex">
        {NODE_COLOR_PALETTE.slice(0, 5).map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => updateNodesBulk(selectedNodeIds, { color })}
            title={t.canvas2d.batchColorTitle(color)}
            aria-label={t.canvas2d.batchColorAria(color)}
            style={{ backgroundColor: color }}
            className="h-4 w-4 rounded-full ring-1 ring-black/15 transition hover:scale-110 dark:ring-white/25"
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => deleteNodes(selectedNodeIds)}
        title={t.canvas2d.deleteSelected}
        aria-label={t.canvas2d.deleteSelected}
        className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{t.canvas2d.deleteSelected}</span>
      </button>

      <button
        type="button"
        onClick={clearSelection}
        title={t.canvas2d.clearSelection}
        aria-label={t.canvas2d.clearSelection}
        className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

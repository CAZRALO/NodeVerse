import React, { useRef } from 'react';
import {
  AlignHorizontalSpaceAround,
  FolderPlus,
  Lasso,
  Plus,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useAddNodeAtCenter } from '../../utils/useAddNodeAtCenter';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

export function MobileBottomBar(): React.ReactElement {
  const t = useI18n();
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const canUndo = useGraphStore((s) => s.past.length > 0);

  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);
  const undo = useGraphStore((s) => s.undo);
  const handleQuickAdd = useAddNodeAtCenter();

  const canGroup = selectedNodeIds.length >= 2;
  const is2D = viewMode === '2d';

  return (
    <nav
      aria-label={t.toolbar.mobileNavAria}
      className="pb-safe z-30 shrink-0 border-t border-[var(--nv-border)] bg-[var(--nv-chrome)] px-2 pt-1.5 backdrop-blur-xl md:hidden"
    >
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label={t.toolbar.mobileToolbarAria}
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        className="grid grid-cols-6 gap-1"
      >
        <button
          type="button"
          onClick={handleQuickAdd}
          aria-label={t.toolbar.addNode}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-emerald)] active:bg-[var(--nv-hover)]"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>{t.toolbar.addNodeMobileShort}</span>
        </button>

        <button
          type="button"
          aria-pressed={lassoMode}
          aria-disabled={!is2D}
          onClick={() => {
            if (!is2D) return;
            setLassoMode(!lassoMode);
          }}
          aria-label={t.toolbar.lasso}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)]"
        >
          <Lasso className="h-5 w-5" aria-hidden="true" />
          <span>{t.toolbar.lassoShort}</span>
        </button>

        <button
          type="button"
          aria-disabled={!canGroup}
          onClick={() => {
            if (!canGroup) return;
            createGroupFromSelection(selectedNodeIds);
          }}
          aria-label={t.toolbar.groupSelected}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)]"
        >
          <FolderPlus className="h-5 w-5" aria-hidden="true" />
          <span>{t.toolbar.groupShort}</span>
        </button>

        <button
          type="button"
          onClick={() => applyAutoLayout('LR')}
          aria-label={t.toolbar.layoutLr}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)]"
        >
          <AlignHorizontalSpaceAround className="h-5 w-5" aria-hidden="true" />
          <span>{t.toolbar.layoutShort}</span>
        </button>

        <button
          type="button"
          aria-disabled={!canUndo}
          onClick={() => {
            if (canUndo) undo();
          }}
          aria-label="Undo"
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)] disabled:opacity-40"
        >
          <Undo2 className="h-5 w-5" aria-hidden="true" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          aria-pressed={inspectorOpen}
          onClick={() => setInspectorOpen(!inspectorOpen)}
          aria-label={t.toolbar.openDetailsAria}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)]"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          <span>{t.toolbar.details}</span>
        </button>
      </div>
    </nav>
  );
}

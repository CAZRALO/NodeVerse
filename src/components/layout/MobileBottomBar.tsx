import React, { useCallback, useRef } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
  FolderPlus,
  GitFork,
  Lasso,
  Network,
  Plus,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { LayoutDirection } from '../../types/graph';
import { useAddNodeAtCenter } from '../../utils/useAddNodeAtCenter';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

export function MobileBottomBar(): React.ReactElement {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const preferredLayoutDirection = useSettingsStore((s) => s.preferredLayoutDirection);
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);
  const { getNodes } = useReactFlow();

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const canUndo = useGraphStore((s) => s.past.length > 0 && !s.readOnlyPreview);

  const addChildNode = useGraphStore((s) => s.addChildNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);
  const undo = useGraphStore((s) => s.undo);
  const handleQuickAdd = useAddNodeAtCenter();

  const isReadOnly = Boolean(readOnlyPreview);
  const canAddChild = selectedNodeIds.length === 1 && !isReadOnly;
  const canGroup = selectedNodeIds.length >= 2 && !isReadOnly;
  const is2D = viewMode === '2d';
  const canLayout = is2D && !isReadOnly;

  const handleMobileCycleLayout = useCallback(() => {
    if (!canLayout) return;
    const order: LayoutDirection[] = ['BALANCED', 'LR', 'TB'];
    const idx = order.indexOf(preferredLayoutDirection);
    const nextDir = order[(idx + 1) % order.length] ?? 'BALANCED';
    const measuredMap = new Map<string, { width: number; height: number }>();
    for (const fn of getNodes()) {
      const w = fn.measured?.width;
      const h = fn.measured?.height;
      if (typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0) {
        measuredMap.set(fn.id, { width: w, height: h });
      }
    }
    applyAutoLayout(nextDir, measuredMap.size > 0 ? measuredMap : undefined);
  }, [canLayout, preferredLayoutDirection, getNodes, applyAutoLayout]);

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
          aria-disabled={isReadOnly}
          onClick={() => {
            if (!isReadOnly) handleQuickAdd();
          }}
          aria-label={t.toolbar.addNode}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-emerald)] active:bg-[var(--nv-hover)] aria-disabled:opacity-40"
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

        {canGroup ? (
          <button
            type="button"
            onClick={() => createGroupFromSelection(selectedNodeIds)}
            aria-label={t.toolbar.groupSelected}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-emerald)] active:bg-[var(--nv-hover)]"
          >
            <FolderPlus className="h-5 w-5" aria-hidden="true" />
            <span>{t.toolbar.groupShort}</span>
          </button>
        ) : (
          <button
            type="button"
            aria-disabled={!canAddChild}
            onClick={() => {
              if (!canAddChild) return;
              addChildNode(selectedNodeIds[0]);
            }}
            aria-label={t.toolbar.addChild}
            title={t.toolbar.addChildTooltip}
            className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)]"
          >
            <GitFork className="h-5 w-5" aria-hidden="true" />
            <span>{isVi ? 'Nhánh con' : 'Child'}</span>
          </button>
        )}

        <button
          type="button"
          aria-disabled={!canLayout}
          onClick={handleMobileCycleLayout}
          aria-label={t.toolbar.layoutLr}
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-[var(--nv-text-muted)] active:bg-[var(--nv-hover)] aria-disabled:opacity-40"
        >
          <Network className="h-5 w-5" aria-hidden="true" />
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

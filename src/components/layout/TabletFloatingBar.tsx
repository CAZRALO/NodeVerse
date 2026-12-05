import React, { useRef } from 'react';
import {
  AlignHorizontalSpaceAround,
  FolderPlus,
  GitFork,
  Lasso,
  Maximize2,
  Plus,
  SlidersHorizontal,
  Undo2,
  Wand2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useAddNodeAtCenter } from '../../utils/useAddNodeAtCenter';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

export function TabletFloatingBar({
  onOpenAi,
}: {
  onOpenAi?: () => void;
} = {}): React.ReactElement {
  const t = useI18n();
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const canUndo = useGraphStore((s) => s.past.length > 0);

  const addChildNode = useGraphStore((s) => s.addChildNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);
  const undo = useGraphStore((s) => s.undo);
  const handleAddNode = useAddNodeAtCenter();

  const canAddChild = selectedNodeIds.length === 1;
  const canGroup = selectedNodeIds.length >= 2;
  const is2D = viewMode === '2d';

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-30 hidden -translate-x-1/2 md:flex lg:hidden">
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label={t.toolbar.tabletAria}
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] p-1.5 shadow-xl backdrop-blur-xl"
      >
        <div role="group" aria-label={t.toolbar.groupQuickActions} className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleAddNode}
            title={t.toolbar.addNode}
            aria-label={t.toolbar.addNode}
            className="toolbar-btn-hover flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-[var(--nv-emerald)]"
          >
            <Plus className="h-4.5 w-4.5" aria-hidden="true" />
            <span>{t.toolbar.addNodeShort}</span>
          </button>

          <button
            type="button"
            aria-disabled={!canAddChild}
            onClick={() => {
              if (!canAddChild) return;
              addChildNode(selectedNodeIds[0]);
            }}
            title={t.toolbar.addChildTooltip}
            aria-label={t.toolbar.addChild}
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-[var(--nv-text)]"
          >
            <GitFork className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-pressed={lassoMode}
            aria-disabled={!is2D}
            onClick={() => {
              if (!is2D) return;
              setLassoMode(!lassoMode);
            }}
            title={t.toolbar.lassoTabletTooltip}
            aria-label={t.toolbar.lasso}
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text)]"
          >
            <Lasso className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={!canGroup}
            onClick={() => {
              if (!canGroup) return;
              createGroupFromSelection(selectedNodeIds);
            }}
            title={t.toolbar.groupSelectedTooltip}
            aria-label={t.toolbar.groupSelected}
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-[var(--nv-text)]"
          >
            <FolderPlus className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="mx-1 h-7 border-l" />

        <div role="group" aria-label={t.toolbar.groupLayoutDetails} className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => applyAutoLayout('LR')}
            title={t.toolbar.layoutLrTooltip}
            aria-label={t.toolbar.layoutLr}
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-[var(--nv-text)]"
          >
            <AlignHorizontalSpaceAround className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={!is2D}
            onClick={() => {
              if (!is2D) return;
              triggerFitView();
            }}
            title={t.toolbar.fitView}
            aria-label={t.toolbar.fitView}
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-[var(--nv-text)]"
          >
            <Maximize2 className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={!canUndo}
            onClick={() => {
              if (canUndo) undo();
            }}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-[var(--nv-text)]"
          >
            <Undo2 className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          {onOpenAi && (
            <button
              type="button"
              onClick={onOpenAi}
              title="AI Assistant"
              aria-label="AI Assistant"
              className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-purple-400"
            >
              <Wand2 className="h-4.5 w-4.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            aria-pressed={inspectorOpen}
            onClick={() => setInspectorOpen(!inspectorOpen)}
            title={t.toolbar.details}
            aria-label={t.toolbar.openDetailsAria}
            className="toolbar-btn-hover flex h-11 items-center gap-1.5 rounded-xl border border-transparent px-3 text-xs font-medium text-[var(--nv-text)]"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{t.toolbar.details}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

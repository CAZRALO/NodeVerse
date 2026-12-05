import React, { useRef } from 'react';
import {
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  Cloud,
  Download,
  FolderPlus,
  GitFork,
  Lasso,
  Maximize2,
  Plus,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useAddNodeAtCenter } from '../../utils/useAddNodeAtCenter';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

interface DesktopSidebarProps {
  onOpenExport: () => void;
  onOpenSync: () => void;
}

export function DesktopSidebar({
  onOpenExport,
  onOpenSync,
}: DesktopSidebarProps): React.ReactElement {
  const t = useI18n();
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);

  const addChildNode = useGraphStore((s) => s.addChildNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);
  const handleAddCenterNode = useAddNodeAtCenter();

  const canAddChild = selectedNodeIds.length === 1;
  const canGroup = selectedNodeIds.length >= 2;
  const is2D = viewMode === '2d';

  return (
    <aside className="hidden h-full w-14 shrink-0 flex-col items-center justify-between border-r border-[var(--nv-border)] bg-[var(--nv-chrome)] py-3 backdrop-blur-xl lg:flex">
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-orientation="vertical"
        aria-label={t.toolbar.desktopAria}
        {...({ focusgroup: 'toolbar wrap block' } as Record<string, string>)}
        className="flex flex-col items-center gap-1.5"
      >
        <div role="group" aria-label={t.toolbar.groupCreateSelect} className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddCenterNode}
            title={t.toolbar.addNode}
            aria-label={t.toolbar.addNode}
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-emerald)] transition"
          >
            <Plus className="h-5 w-5" aria-hidden="true" />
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
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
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
            title={t.toolbar.lassoTooltip}
            aria-label={t.toolbar.lasso}
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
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
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <FolderPlus className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-1 w-7 border-t" />

        <div role="group" aria-label={t.toolbar.groupLayout} className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyAutoLayout('LR')}
            title={t.toolbar.layoutLrTooltip}
            aria-label={t.toolbar.layoutLr}
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <AlignHorizontalSpaceAround className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => applyAutoLayout('TB')}
            title={t.toolbar.layoutTbTooltip}
            aria-label={t.toolbar.layoutTb}
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <AlignVerticalSpaceAround className="h-4.5 w-4.5" aria-hidden="true" />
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
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <Maximize2 className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-1 w-7 border-t" />

        <div role="group" aria-label={t.toolbar.groupBackupSync} className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenExport}
            title={t.toolbar.exportImport}
            aria-label={t.toolbar.exportImport}
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <Download className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenSync}
            title={t.toolbar.cloudSync}
            aria-label={t.toolbar.cloudSync}
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-[var(--nv-accent)] transition"
          >
            <Cloud className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}

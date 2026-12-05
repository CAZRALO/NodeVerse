import React, { useCallback, useRef } from 'react';
import { useReactFlow } from '@xyflow/react';
import {
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  FolderPlus,
  GitFork,
  GraduationCap,
  Lasso,
  Maximize2,
  Network,
  PanelLeft,
  Play,
  Plus,
  Redo2,
  Undo2,
  Wand2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { LayoutDirection } from '../../types/graph';
import { useAddNodeAtCenter } from '../../utils/useAddNodeAtCenter';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

interface DesktopSidebarProps {
  onOpenExport?: () => void;
  onOpenSync?: () => void;
  onOpenAi: () => void;
}

export function DesktopSidebar({
  onOpenAi,
}: DesktopSidebarProps): React.ReactElement {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const canUndo = useGraphStore((s) => s.past.length > 0);
  const canRedo = useGraphStore((s) => s.future.length > 0);
  const presentationMode = useGraphStore((s) => s.presentationMode);
  const studyMode = useGraphStore((s) => s.studyMode);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const vaultDrawerOpen = useSettingsStore((s) => s.vaultDrawerOpen);
  const toggleVaultDrawer = useSettingsStore((s) => s.toggleVaultDrawer);
  const { getNodes } = useReactFlow();

  const addChildNode = useGraphStore((s) => s.addChildNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);
  const undo = useGraphStore((s) => s.undo);
  const redo = useGraphStore((s) => s.redo);
  const startPresentation = useGraphStore((s) => s.startPresentation);
  const stopPresentation = useGraphStore((s) => s.stopPresentation);
  const toggleStudyMode = useGraphStore((s) => s.toggleStudyMode);
  const handleAddCenterNode = useAddNodeAtCenter();

  const isReadOnly = Boolean(readOnlyPreview);
  const canAddChild = selectedNodeIds.length === 1 && !isReadOnly;
  const canGroup = selectedNodeIds.length >= 2 && !isReadOnly;
  const is2D = viewMode === '2d';
  const canLayout = is2D && !isReadOnly;

  const handleLayout = useCallback(
    (dir: LayoutDirection) => {
      if (!canLayout) return;
      const measuredMap = new Map<string, { width: number; height: number }>();
      for (const fn of getNodes()) {
        const w = fn.measured?.width;
        const h = fn.measured?.height;
        if (typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0) {
          measuredMap.set(fn.id, { width: w, height: h });
        }
      }
      applyAutoLayout(dir, measuredMap.size > 0 ? measuredMap : undefined);
    },
    [canLayout, getNodes, applyAutoLayout],
  );

  return (
    <aside className="nexus-scroll nv-studio-panel hidden h-full w-12 shrink-0 flex-col items-center justify-between overflow-y-auto border-r border-[var(--nv-chrome-border)] py-2.5 lg:flex">
      <div className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          aria-pressed={vaultDrawerOpen}
          onClick={toggleVaultDrawer}
          title={t.topBar.toggleVaultDrawer}
          aria-label={t.topBar.toggleVaultDrawer}
          className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
            vaultDrawerOpen
              ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
              : 'nv-ghost-btn'
          }`}
        >
          <PanelLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <span role="separator" aria-orientation="horizontal" className="my-0.5 w-6 border-t border-[var(--nv-border)]" />

        <div
          ref={toolbarRef}
          role="toolbar"
          aria-orientation="vertical"
          aria-label={t.toolbar.desktopAria}
          {...({ focusgroup: 'toolbar wrap block' } as Record<string, string>)}
          className="flex flex-col items-center gap-1.5"
        >
        <div role="group" aria-label={t.toolbar.groupCreateSelect} className="flex flex-col items-center gap-1">
          <button
            type="button"
            aria-disabled={isReadOnly}
            onClick={() => {
              if (!isReadOnly) handleAddCenterNode();
            }}
            title={t.toolbar.addNode}
            aria-label={t.toolbar.addNode}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-emerald)] transition"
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
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <GitFork className="h-4 w-4" aria-hidden="true" />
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
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <Lasso className="h-4 w-4" aria-hidden="true" />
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
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-1 w-6 border-t" />

        <div role="group" aria-label={t.toolbar.groupLayout} className="flex flex-col items-center gap-1">
          <button
            type="button"
            aria-disabled={!canLayout}
            onClick={() => handleLayout('BALANCED')}
            title={isVi ? 'Dàn Mindmap cân đối 2 bên' : 'Balanced Two-Sided Mindmap'}
            aria-label={isVi ? 'Mindmap cân đối 2 bên' : 'Balanced Mindmap Layout'}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-accent)] transition"
          >
            <Network className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={!canLayout}
            onClick={() => handleLayout('LR')}
            title={t.toolbar.layoutLrTooltip}
            aria-label={t.toolbar.layoutLr}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <AlignHorizontalSpaceAround className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={!canLayout}
            onClick={() => handleLayout('TB')}
            title={t.toolbar.layoutTbTooltip}
            aria-label={t.toolbar.layoutTb}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <AlignVerticalSpaceAround className="h-4 w-4" aria-hidden="true" />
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
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-1 w-6 border-t" />

        <div role="group" aria-label="History & Modes" className="flex flex-col items-center gap-1">
          <button
            type="button"
            aria-disabled={!canUndo}
            onClick={() => {
              if (canUndo) undo();
            }}
            title={isVi ? 'Hoàn tác (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
            aria-label={isVi ? 'Hoàn tác' : 'Undo'}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <Undo2 className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-disabled={!canRedo}
            onClick={() => {
              if (canRedo) redo();
            }}
            title={isVi ? 'Làm lại (Ctrl+Shift+Z)' : 'Redo (Ctrl+Shift+Z)'}
            aria-label={isVi ? 'Làm lại' : 'Redo'}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition"
          >
            <Redo2 className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-pressed={presentationMode}
            onClick={() => (presentationMode ? stopPresentation() : startPresentation())}
            title={isVi ? 'Trình chiếu (Presentation)' : 'Presentation Mode'}
            aria-label={isVi ? 'Trình chiếu' : 'Presentation Mode'}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-emerald)] transition"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-pressed={studyMode}
            aria-disabled={!is2D}
            onClick={() => {
              if (is2D) toggleStudyMode();
            }}
            title={isVi ? 'Chế độ Ôn tập (Active Recall)' : 'Study Mode (Active Recall)'}
            aria-label={isVi ? 'Chế độ Ôn tập' : 'Study Mode'}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-amber-500 transition"
          >
            <GraduationCap className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenAi}
            title={t.topBar.aiStudioTooltip}
            aria-label={t.topBar.aiStudio}
            className="toolbar-btn-hover flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-[var(--nv-studio)] transition"
          >
            <Wand2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        </div>
      </div>
    </aside>
  );
}

import React, { useRef } from 'react';
import {
  AlignHorizontalSpaceAround,
  FolderPlus,
  GitFork,
  Lasso,
  Maximize2,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

export function TabletFloatingBar(): React.ReactElement {
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);

  const addNode = useGraphStore((s) => s.addNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);

  const canAddChild = selectedNodeIds.length === 1;
  const canGroup = selectedNodeIds.length >= 2;
  const is2D = viewMode === '2d';

  const handleAddNode = () => {
    const offset = (useGraphStore.getState().nodes.length % 5) * 32;
    addNode({ x: 220 + offset, y: 180 + offset });
  };

  return (
    <div className="pointer-events-none fixed bottom-5 left-1/2 z-30 hidden -translate-x-1/2 md:flex lg:hidden">
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Thanh công cụ Tablet"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        className="pointer-events-auto flex items-center gap-1 rounded-2xl border border-slate-700/90 bg-[#0F172A]/95 p-1.5 shadow-2xl backdrop-blur-md"
      >
        <div role="group" aria-label="Thao tác nhanh" className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleAddNode}
            title="Thêm Node"
            aria-label="Thêm Node mới"
            className="toolbar-btn-hover flex h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-emerald-400"
          >
            <Plus className="h-4.5 w-4.5" aria-hidden="true" />
            <span>Node</span>
          </button>

          <button
            type="button"
            aria-disabled={!canAddChild}
            onClick={() => {
              if (!canAddChild) return;
              addChildNode(selectedNodeIds[0]);
            }}
            title="Thêm nhánh con"
            aria-label="Thêm nhánh con"
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-slate-200"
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
            title="Khoanh vùng Lasso (Bút/Cảm ứng)"
            aria-label="Khoanh vùng Lasso"
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl border border-transparent text-slate-200"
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
            title="Gom nhóm"
            aria-label="Gom nhóm các node đã chọn"
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-slate-200"
          >
            <FolderPlus className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="vertical" className="mx-1 h-7 border-l" />

        <div role="group" aria-label="Bố cục & Chi tiết" className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => applyAutoLayout('LR')}
            title="Tự động sắp xếp"
            aria-label="Tự động sắp xếp"
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-slate-200"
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
            title="Căn vừa màn hình"
            aria-label="Căn vừa màn hình"
            className="toolbar-btn-hover flex h-11 w-11 items-center justify-center rounded-xl text-slate-200"
          >
            <Maximize2 className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-pressed={inspectorOpen}
            onClick={() => setInspectorOpen(!inspectorOpen)}
            title="Thuộc tính"
            aria-label="Mở ngăn kéo thuộc tính"
            className="toolbar-btn-hover flex h-11 items-center gap-1.5 rounded-xl border border-transparent px-3 text-xs font-medium text-slate-200"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>Chi tiết</span>
          </button>
        </div>
      </div>
    </div>
  );
}

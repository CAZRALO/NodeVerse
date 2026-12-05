import React, { useRef } from 'react';
import {
  AlignHorizontalSpaceAround,
  FolderPlus,
  Lasso,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

export function MobileBottomBar(): React.ReactElement {
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);

  const addNode = useGraphStore((s) => s.addNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);

  const canGroup = selectedNodeIds.length >= 2;
  const is2D = viewMode === '2d';

  const handleQuickAdd = () => {
    const offset = (useGraphStore.getState().nodes.length % 5) * 28;
    addNode({ x: 140 + offset, y: 160 + offset });
  };

  return (
    <nav
      aria-label="Điều hướng thao tác nhanh di động"
      className="pb-safe z-30 shrink-0 border-t border-slate-800 bg-[#0F172A]/95 px-2 pt-1.5 backdrop-blur-md md:hidden"
    >
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Thanh công cụ di động"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        className="grid grid-cols-5 gap-1"
      >
        <button
          type="button"
          onClick={handleQuickAdd}
          aria-label="Thêm Node mới"
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-emerald-400 active:bg-slate-800"
        >
          <Plus className="h-5 w-5" aria-hidden="true" />
          <span>+ Node</span>
        </button>

        <button
          type="button"
          aria-pressed={lassoMode}
          aria-disabled={!is2D}
          onClick={() => {
            if (!is2D) return;
            setLassoMode(!lassoMode);
          }}
          aria-label="Khoanh vùng Lasso"
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent py-1.5 text-[10px] font-medium text-slate-300 active:bg-slate-800"
        >
          <Lasso className="h-5 w-5" aria-hidden="true" />
          <span>Lasso</span>
        </button>

        <button
          type="button"
          aria-disabled={!canGroup}
          onClick={() => {
            if (!canGroup) return;
            createGroupFromSelection(selectedNodeIds);
          }}
          aria-label="Gom nhóm"
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-slate-300 active:bg-slate-800"
        >
          <FolderPlus className="h-5 w-5" aria-hidden="true" />
          <span>Gom nhóm</span>
        </button>

        <button
          type="button"
          onClick={() => applyAutoLayout('LR')}
          aria-label="Tự động sắp xếp"
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium text-slate-300 active:bg-slate-800"
        >
          <AlignHorizontalSpaceAround className="h-5 w-5" aria-hidden="true" />
          <span>Sắp xếp</span>
        </button>

        <button
          type="button"
          aria-pressed={inspectorOpen}
          onClick={() => setInspectorOpen(!inspectorOpen)}
          aria-label="Mở bảng chi tiết"
          className="flex flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent py-1.5 text-[10px] font-medium text-slate-300 active:bg-slate-800"
        >
          <SlidersHorizontal className="h-5 w-5" aria-hidden="true" />
          <span>Chi tiết</span>
        </button>
      </div>
    </nav>
  );
}

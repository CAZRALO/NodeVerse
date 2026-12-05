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
import { useGraphStore } from '../../store/useGraphStore';
import { useToolbarRoving } from '../../utils/useToolbarRoving';

interface DesktopSidebarProps {
  onOpenExport: () => void;
  onOpenSync: () => void;
}

export function DesktopSidebar({
  onOpenExport,
  onOpenSync,
}: DesktopSidebarProps): React.ReactElement {
  const toolbarRef = useRef<HTMLDivElement>(null);
  useToolbarRoving(toolbarRef);

  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const lassoMode = useGraphStore((s) => s.lassoMode);

  const addNode = useGraphStore((s) => s.addNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);

  const canAddChild = selectedNodeIds.length === 1;
  const canGroup = selectedNodeIds.length >= 2;
  const is2D = viewMode === '2d';

  const handleAddCenterNode = () => {
    const offset = (useGraphStore.getState().nodes.length % 6) * 32;
    addNode({ x: 240 + offset, y: 200 + offset });
  };

  return (
    <aside className="hidden h-full w-14 shrink-0 flex-col items-center justify-between border-r border-slate-800 bg-[#0F172A] py-3 lg:flex">
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-orientation="vertical"
        aria-label="Công cụ vẽ sơ đồ"
        {...({ focusgroup: 'toolbar wrap block' } as Record<string, string>)}
        className="flex flex-col items-center gap-1.5"
      >
        <div role="group" aria-label="Tạo và chọn node" className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={handleAddCenterNode}
            title="Thêm Node mới"
            aria-label="Thêm Node mới"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-emerald-400 transition"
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
            title="Thêm nhánh con (Tab)"
            aria-label="Thêm nhánh con"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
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
            title="Khoanh vùng chọn nhiều (Lasso)"
            aria-label="Khoanh vùng chọn nhiều"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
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
            title="Gom nhóm các node đang chọn (Ctrl+G)"
            aria-label="Gom nhóm các node đang chọn"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
          >
            <FolderPlus className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-1 w-7 border-t" />

        <div role="group" aria-label="Sắp xếp bố cục" className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyAutoLayout('LR')}
            title="Tự động sắp xếp (Trái → Phải)"
            aria-label="Tự động sắp xếp ngang"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
          >
            <AlignHorizontalSpaceAround className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => applyAutoLayout('TB')}
            title="Tự động sắp xếp (Trên → Dưới)"
            aria-label="Tự động sắp xếp dọc"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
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
            title="Căn vừa màn hình"
            aria-label="Căn vừa màn hình"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
          >
            <Maximize2 className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <span role="separator" aria-orientation="horizontal" className="my-1 w-7 border-t" />

        <div role="group" aria-label="Sao lưu và Đồng bộ" className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenExport}
            title="Xuất / Nhập JSON"
            aria-label="Xuất hoặc nhập JSON"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-slate-300 transition"
          >
            <Download className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenSync}
            title="Đồng bộ Supabase Cloud"
            aria-label="Đồng bộ Cloud"
            className="toolbar-btn-hover flex h-10 w-10 items-center justify-center rounded-xl border border-transparent text-sky-400 transition"
          >
            <Cloud className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}

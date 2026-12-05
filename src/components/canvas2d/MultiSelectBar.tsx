import React from 'react';
import { FolderPlus, Trash2, X } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE } from '../../types/graph';

export function MultiSelectBar(): React.ReactElement | null {
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const updateNode = useGraphStore((s) => s.updateNode);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const clearSelection = useGraphStore((s) => s.clearSelection);

  if (selectedNodeIds.length < 2) return null;

  return (
    <div
      role="region"
      aria-label="Hành động cho nhiều node đã chọn"
      className="pointer-events-auto absolute left-1/2 top-3 z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-700 bg-[#0F172A]/95 px-3 py-2 shadow-2xl backdrop-blur-md"
    >
      <span className="font-mono-heading whitespace-nowrap text-xs font-semibold text-sky-300">
        {selectedNodeIds.length} node
      </span>

      <span className="h-4 w-px bg-slate-700" aria-hidden="true" />

      <button
        type="button"
        onClick={() => createGroupFromSelection(selectedNodeIds)}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
      >
        <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
        Gom nhóm
      </button>

      <div className="hidden items-center gap-1 sm:flex" aria-label="Đổi màu hàng loạt">
        {NODE_COLOR_PALETTE.slice(0, 5).map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => selectedNodeIds.forEach((id) => updateNode(id, { color }))}
            title={`Đổi màu ${color}`}
            aria-label={`Đổi màu ${color} cho các node đang chọn`}
            style={{ backgroundColor: color }}
            className="h-4 w-4 rounded-full ring-1 ring-white/25 transition hover:scale-110"
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => deleteNodes(selectedNodeIds)}
        title="Xóa các node đã chọn"
        aria-label="Xóa các node đã chọn"
        className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/30"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Xóa</span>
      </button>

      <button
        type="button"
        onClick={clearSelection}
        title="Bỏ chọn"
        aria-label="Bỏ chọn"
        className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-100"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

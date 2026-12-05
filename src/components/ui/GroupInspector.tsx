import React from 'react';
import { ChevronDown, ChevronRight, Trash2, Ungroup } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE, type GroupData } from '../../types/graph';

export function GroupInspector({ group }: { group: GroupData }): React.ReactElement {
  const nodes = useGraphStore((s) => s.nodes);
  const updateGroup = useGraphStore((s) => s.updateGroup);
  const toggleGroupCollapsed = useGraphStore((s) => s.toggleGroupCollapsed);
  const ungroup = useGraphStore((s) => s.ungroup);
  const deleteGroupAndMembers = useGraphStore((s) => s.deleteGroupAndMembers);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);

  const members = nodes.filter((n) => n.groupId === group.id);

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="group-name-input" className="mb-1.5 block text-xs font-medium text-slate-400">
          Tên Nhóm
        </label>
        <input
          id="group-name-input"
          type="text"
          value={group.name}
          onChange={(e) => updateGroup(group.id, { name: e.target.value })}
          className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm font-medium text-slate-100 focus:border-sky-400 focus:outline-none"
        />
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-400">Màu khung nhóm</span>
        <div className="flex flex-wrap gap-2">
          {NODE_COLOR_PALETTE.map((color) => {
            const active = group.color.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={color}
                type="button"
                onClick={() => updateGroup(group.id, { color })}
                aria-label={`Chọn màu nhóm ${color}`}
                style={{ backgroundColor: color }}
                className={`h-6 w-6 rounded-full transition ${
                  active ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0F172A]' : 'opacity-80 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => toggleGroupCollapsed(group.id)}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 py-2 text-xs font-semibold text-slate-200 transition hover:border-sky-400 hover:text-white"
      >
        {group.collapsed ? (
          <>
            <ChevronRight className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            Mở rộng nhóm ({members.length} node)
          </>
        ) : (
          <>
            <ChevronDown className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Thu gọn thành 1 khối
          </>
        )}
      </button>

      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-400">
          Thành viên ({members.length})
        </span>
        {members.length === 0 ? (
          <p className="text-xs italic text-slate-500">Nhóm chưa có node nào.</p>
        ) : (
          <ul className="nexus-scroll max-h-48 space-y-1 overflow-y-auto">
            {members.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => selectSingleNode(m.id, true)}
                  className="flex w-full items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
                >
                  <span
                    style={{ backgroundColor: m.color }}
                    className="h-2 w-2 shrink-0 rounded-full"
                  />
                  <span className="truncate">{m.title}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-2 border-t border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => ungroup(group.id)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
        >
          <Ungroup className="h-3.5 w-3.5" aria-hidden="true" />
          Bỏ nhóm (giữ lại các node)
        </button>

        <button
          type="button"
          onClick={() => deleteGroupAndMembers(group.id)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/25"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Xóa nhóm &amp; toàn bộ node
        </button>
      </div>
    </div>
  );
}

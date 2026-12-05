import React from 'react';
import { FolderKanban, Info, Layers, Network, X } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { EdgeInspector } from './EdgeInspector';
import { GroupInspector } from './GroupInspector';
import { NodeInspector } from './NodeInspector';

export function InspectorPanel(): React.ReactElement | null {
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useGraphStore((s) => s.selectedEdgeId);
  const selectedGroupId = useGraphStore((s) => s.selectedGroupId);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);

  const { isDesktop, isMobile } = useMediaQuery();

  const selectedNode =
    selectedNodeIds.length === 1
      ? nodes.find((n) => n.id === selectedNodeIds[0])
      : undefined;
  const selectedEdge = selectedEdgeId
    ? edges.find((e) => e.id === selectedEdgeId)
    : undefined;
  const selectedGroup = selectedGroupId
    ? groups.find((g) => g.id === selectedGroupId)
    : undefined;

  const hasSingleTarget = Boolean(selectedNode || selectedEdge || selectedGroup);

  // On Tablet/Mobile, show only when inspectorOpen (or when an edge/group explicitly triggers it)
  if (!isDesktop && !inspectorOpen) {
    return null;
  }

  const headerTitle = selectedNode
    ? 'Thuộc tính Node'
    : selectedEdge
      ? 'Thuộc tính Liên kết'
      : selectedGroup
        ? 'Thuộc tính Nhóm'
        : selectedNodeIds.length >= 2
          ? `Đã chọn ${selectedNodeIds.length} node`
          : 'Tổng quan Sơ đồ';

  const bodyContent = (
    <div className="nexus-scroll flex-1 overflow-y-auto p-4">
      {selectedNode ? (
        <NodeInspector node={selectedNode} />
      ) : selectedEdge ? (
        <EdgeInspector edge={selectedEdge} />
      ) : selectedGroup ? (
        <GroupInspector group={selectedGroup} />
      ) : selectedNodeIds.length >= 2 ? (
        <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4 text-xs">
          <p className="text-slate-300">
            Bạn đang chọn <strong className="text-sky-300">{selectedNodeIds.length}</strong> node cùng lúc.
          </p>
          <button
            type="button"
            onClick={() => createGroupFromSelection(selectedNodeIds)}
            className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Gom thành 1 nhóm
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-center">
              <div className="font-mono-heading text-lg font-bold text-sky-400">{nodes.length}</div>
              <div className="text-[11px] text-slate-400">Nodes</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-center">
              <div className="font-mono-heading text-lg font-bold text-purple-400">{edges.length}</div>
              <div className="text-[11px] text-slate-400">Liên kết</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-center">
              <div className="font-mono-heading text-lg font-bold text-emerald-400">{groups.length}</div>
              <div className="text-[11px] text-slate-400">Nhóm</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5 text-xs text-slate-300">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-100">
              <Info className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Mẹo thao tác nhanh
            </div>
            <ul className="space-y-1.5 text-slate-400">
              <li>• Chạm đúp vùng trống để tạo node mới</li>
              <li>• Bấm đúp vào node để sửa tên tại chỗ</li>
              <li>• Kéo từ chấm tròn quanh node để nối dây</li>
              <li>• Bấm vào dây nối để gán nhãn / đổi mũi tên</li>
              <li>• Chuyển sang <strong className="text-slate-200">3D View</strong> bất cứ lúc nào</li>
            </ul>
          </div>

          {groups.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-400">
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                Các nhóm hiện có
              </div>
              <ul className="space-y-1.5">
                {groups.map((grp) => (
                  <li key={grp.id}>
                    <button
                      type="button"
                      onClick={() => useGraphStore.getState().selectGroup(grp.id, true)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs text-slate-200 hover:border-slate-600"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          style={{ backgroundColor: grp.color }}
                          className="h-2.5 w-2.5 rounded-full"
                        />
                        <span className="truncate">{grp.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {grp.collapsed ? 'Thu gọn' : 'Mở'}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );

  // Desktop: docked right inspector
  if (isDesktop) {
    return (
      <aside
        aria-label="Bảng thuộc tính"
        className="flex h-full w-80 shrink-0 flex-col border-l border-slate-800 bg-[#0F172A]"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-2">
            {hasSingleTarget ? (
              <Layers className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            ) : (
              <Network className="h-4 w-4 text-sky-400" aria-hidden="true" />
            )}
            <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-slate-200">
              {headerTitle}
            </h2>
          </div>
        </div>
        {bodyContent}
      </aside>
    );
  }

  // Mobile: Bottom Sheet
  if (isMobile) {
    return (
      <div className="fixed inset-0 z-40 flex flex-col justify-end">
        <div
          onClick={() => setInspectorOpen(false)}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]"
          aria-hidden="true"
        />
        <section
          aria-label={headerTitle}
          className="pb-safe relative z-10 flex max-h-[78dvh] w-full flex-col rounded-t-3xl border-t border-slate-700 bg-[#0F172A] shadow-2xl"
        >
          <div className="flex flex-col items-center pt-2">
            <span className="h-1 w-10 rounded-full bg-slate-600" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
            <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-slate-100">
              {headerTitle}
            </h2>
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label="Đóng bảng chi tiết"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {bodyContent}
        </section>
      </div>
    );
  }

  // Tablet: Right Slide-over Drawer
  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        onClick={() => setInspectorOpen(false)}
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <aside
        aria-label={headerTitle}
        className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-l border-slate-700 bg-[#0F172A] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-slate-100">
            {headerTitle}
          </h2>
          <button
            type="button"
            onClick={() => setInspectorOpen(false)}
            aria-label="Đóng ngăn kéo thuộc tính"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {bodyContent}
      </aside>
    </div>
  );
}

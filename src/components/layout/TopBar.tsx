import React from 'react';
import {
  Box,
  Cloud,
  CloudOff,
  Download,
  HelpCircle,
  Network,
  RefreshCw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSyncStore } from '../../store/useSyncStore';
import { useMediaQuery } from '../../utils/useMediaQuery';

interface TopBarProps {
  onOpenExport: () => void;
  onOpenSync: () => void;
  onOpenHelp: () => void;
}

export function TopBar({ onOpenExport, onOpenSync, onOpenHelp }: TopBarProps): React.ReactElement {
  const viewMode = useGraphStore((s) => s.viewMode);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const searchQuery = useGraphStore((s) => s.searchQuery);
  const setSearchQuery = useGraphStore((s) => s.setSearchQuery);
  const nodes = useGraphStore((s) => s.nodes);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const focusNodeIn3D = useGraphStore((s) => s.focusNodeIn3D);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);

  const isOnline = useSyncStore((s) => s.isOnline);
  const syncState = useSyncStore((s) => s.syncState);

  const { isDesktop } = useMediaQuery();

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hit = nodes.find(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)),
      );
      if (hit) {
        if (viewMode === '3d') {
          focusNodeIn3D(hit.id);
        } else {
          selectSingleNode(hit.id, true);
        }
      }
    }
  };

  const syncLabel = !isOnline
    ? 'Offline'
    : syncState === 'syncing'
      ? 'Đang đồng bộ'
      : syncState === 'synced'
        ? 'Đã đồng bộ'
        : syncState === 'error'
          ? 'Lỗi đồng bộ'
          : 'Local-first';

  return (
    <header className="pt-safe z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-[#0F172A]/95 px-3 backdrop-blur-md lg:px-4">
      {/* Brand */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-sky-500 text-slate-950 shadow-lg shadow-emerald-500/20">
          <Network className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div className="leading-tight">
          <span className="font-mono-heading text-sm font-bold tracking-tight text-slate-100">
            NEXUS MIND
          </span>
          <span className="hidden text-[10px] text-slate-400 sm:block">
            2D Mindmap &amp; 3D Knowledge Graph
          </span>
        </div>
      </div>

      {/* 2D / 3D Switch */}
      <div
        role="group"
        aria-label="Chuyển đổi chế độ xem 2D và 3D"
        className="inline-flex rounded-xl border border-slate-700/90 bg-slate-900 p-0.5"
      >
        <button
          type="button"
          aria-pressed={viewMode === '2d'}
          onClick={() => setViewMode('2d')}
          className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
            viewMode === '2d'
              ? 'bg-sky-500 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Network className="h-3.5 w-3.5" aria-hidden="true" />
          <span>2D View</span>
        </button>
        <button
          type="button"
          aria-pressed={viewMode === '3d'}
          onClick={() => setViewMode('3d')}
          className={`inline-flex items-center gap-1.5 rounded-[10px] px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
            viewMode === '3d'
              ? 'bg-emerald-500 text-slate-950 shadow-sm'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Box className="h-3.5 w-3.5" aria-hidden="true" />
          <span>3D View</span>
        </button>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Search */}
        <div className="relative hidden md:block">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Tìm node / tag..."
            aria-label="Tìm kiếm node hoặc tag"
            className="h-8 w-44 rounded-xl border border-slate-700 bg-slate-900 pl-8 pr-7 text-xs text-slate-100 placeholder:text-slate-500 focus:w-56 focus:border-sky-400 focus:outline-none transition-[width]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Xóa tìm kiếm"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Sync Status Button */}
        <button
          type="button"
          onClick={onOpenSync}
          title="Trạng thái đồng bộ Cloud"
          aria-label={`Trạng thái đồng bộ: ${syncLabel}`}
          className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition ${
            !isOnline
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              : syncState === 'synced'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                : syncState === 'error'
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
          }`}
        >
          {!isOnline ? (
            <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : syncState === 'syncing' ? (
            <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-400" aria-hidden="true" />
          ) : (
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{syncLabel}</span>
        </button>

        {/* Export / Import */}
        <button
          type="button"
          onClick={onOpenExport}
          title="Xuất / Nhập JSON"
          aria-label="Xuất hoặc nhập tệp JSON"
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 hover:text-white"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden lg:inline">JSON</span>
        </button>

        {/* Inspector drawer toggle for Tablet / Mobile */}
        {!isDesktop && (
          <button
            type="button"
            aria-pressed={inspectorOpen}
            onClick={() => setInspectorOpen(!inspectorOpen)}
            title="Bảng thuộc tính"
            aria-label="Mở bảng thuộc tính"
            className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition ${
              inspectorOpen
                ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                : 'border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}

        {/* Help / Shortcuts */}
        <button
          type="button"
          onClick={onOpenHelp}
          title="Phím tắt & Hướng dẫn"
          aria-label="Mở bảng phím tắt và hướng dẫn"
          className="hidden h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:text-white sm:inline-flex"
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}

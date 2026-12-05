import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  CopyPlus,
  Globe2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { NODE_COLOR_PALETTE, type BoardData } from '../../types/graph';
import { ConfirmModal } from './ConfirmModal';

export function WorkspaceSwitcher(): React.ReactElement {
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';

  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const nodesCount = useGraphStore((s) => s.nodes.length);
  const createBoard = useGraphStore((s) => s.createBoard);
  const switchBoard = useGraphStore((s) => s.switchBoard);
  const updateBoard = useGraphStore((s) => s.updateBoard);
  const duplicateBoard = useGraphStore((s) => s.duplicateBoard);
  const deleteBoard = useGraphStore((s) => s.deleteBoard);
  const openUniverse3D = useGraphStore((s) => s.openUniverse3D);

  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [search, setSearch] = useState('');
  const [pendingDeleteBoard, setPendingDeleteBoard] = useState<BoardData | null>(null);
  const popRef = useRef<HTMLDivElement>(null);

  const activeBoard = boards.find((b) => b.id === activeBoardId) ?? boards[0];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (popRef.current && !popRef.current.contains(e.target as Node)) {
        setOpen(false);
        setCreating(false);
        setRenamingId(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setCreating(false);
        setRenamingId(null);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleCreate = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    await createBoard(trimmed, {
      color: NODE_COLOR_PALETTE[boards.length % NODE_COLOR_PALETTE.length],
    });
    setNewName('');
    setCreating(false);
    setOpen(false);
  };

  const commitRename = (boardId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed) {
      updateBoard(boardId, { name: trimmed });
    }
    setRenamingId(null);
  };

  const q = search.trim().toLowerCase();
  const visibleBoards = q
    ? boards.filter((b) => b.name.toLowerCase().includes(q))
    : boards;

  return (
    <div ref={popRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title={isVi ? 'Chuyển bảng tư duy (Workspaces)' : 'Switch Workspace'}
        className="inline-flex h-8 max-w-[155px] items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 text-xs font-medium text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)] sm:max-w-[200px]"
      >
        <span
          style={{ backgroundColor: activeBoard?.color ?? '#38BDF8' }}
          className="h-2 w-2 shrink-0 rounded-full"
        />
        {activeBoard?.icon && <span className="shrink-0 text-xs">{activeBoard.icon}</span>}
        <span className="truncate">{activeBoard?.name ?? 'Workspace'}</span>
        <span className="hidden rounded-md bg-[var(--nv-muted)] px-1 font-mono text-[10px] text-[var(--nv-text-muted)] sm:inline">
          {nodesCount}
        </span>
        <ChevronDown className="h-3 w-3 shrink-0 text-[var(--nv-text-muted)]" />
      </button>

      {open && (
        <div className="nv-glass-panel nv-pop-in fixed left-3 right-3 top-16 z-50 rounded-2xl p-2.5 sm:absolute sm:left-0 sm:right-auto sm:top-10 sm:w-80">
          <div className="mb-2 flex items-center justify-between gap-2 px-1">
            <span className="font-mono-heading text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-muted)]">
              {isVi ? `Không gian làm việc (${boards.length})` : `Workspaces (${boards.length})`}
            </span>
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-[var(--nv-emerald)] hover:bg-emerald-500/25"
            >
              <Plus className="h-3 w-3" />
              {isVi ? 'Bảng mới' : 'New'}
            </button>
          </div>

          {boards.length > 5 && (
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--nv-text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isVi ? 'Tìm bảng...' : 'Filter boards...'}
                className="h-8 w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] pl-8 pr-3 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
            </div>
          )}

          {creating && (
            <div className="mb-2 flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-[var(--nv-surface)] p-1.5">
              <input
                type="text"
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleCreate();
                  if (e.key === 'Escape') setCreating(false);
                }}
                placeholder={isVi ? 'Tên bảng mới...' : 'New board name...'}
                className="min-w-0 flex-1 bg-transparent px-1.5 text-xs text-[var(--nv-text)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleCreate()}
                className="rounded-lg bg-emerald-500 px-2 py-1 text-[11px] font-semibold text-white"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="rounded-lg p-1 text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <ul className="nexus-scroll max-h-64 space-y-1 overflow-y-auto">
            {visibleBoards.map((board) => {
              const isActive = board.id === activeBoardId;
              const isRenaming = renamingId === board.id;

              return (
                <li
                  key={board.id}
                  className={`group flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs transition ${
                    isActive
                      ? 'bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)] ring-1 ring-[var(--nv-pressed-border)]'
                      : 'text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                  }`}
                >
                  <span
                    style={{ backgroundColor: board.color }}
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                  />
                  {board.icon && <span className="shrink-0">{board.icon}</span>}

                  {isRenaming ? (
                    <input
                      type="text"
                      autoFocus
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => commitRename(board.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(board.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                      className="min-w-0 flex-1 rounded bg-[var(--nv-surface)] px-1.5 py-0.5 text-xs text-[var(--nv-text)] ring-1 ring-[var(--nv-accent)] focus:outline-none"
                    />
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        void switchBoard(board.id);
                        setOpen(false);
                      }}
                      className="min-w-0 flex-1 truncate text-left font-medium"
                    >
                      {board.name}
                    </button>
                  )}

                  <div className="flex shrink-0 items-center gap-0.5 opacity-80 sm:opacity-0 sm:group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(board.id);
                        setRenameDraft(board.name);
                      }}
                      title={isVi ? 'Đổi tên' : 'Rename'}
                      className="rounded-lg p-1 text-[var(--nv-text-muted)] hover:bg-[var(--nv-surface)] hover:text-[var(--nv-text)]"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void duplicateBoard(board.id);
                        setOpen(false);
                      }}
                      title={isVi ? 'Nhân bản bảng' : 'Duplicate board'}
                      className="rounded-lg p-1 text-[var(--nv-text-muted)] hover:bg-[var(--nv-surface)] hover:text-[var(--nv-text)]"
                    >
                      <CopyPlus className="h-3 w-3" />
                    </button>
                    {boards.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          setPendingDeleteBoard(board);
                        }}
                        title={isVi ? 'Xóa bảng' : 'Delete board'}
                        className="rounded-lg p-1 text-rose-500 hover:bg-rose-500/15"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          {boards.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                openUniverse3D();
                setOpen(false);
              }}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/12 px-3 py-1.5 text-xs font-semibold text-purple-400 transition hover:bg-purple-500/20"
            >
              <Globe2 className="h-3.5 w-3.5" />
              {isVi ? 'Mở Vũ trụ 3D (Liên kết các bảng)' : 'Open Universe 3D (All Boards)'}
            </button>
          )}
        </div>
      )}
      <ConfirmModal
        open={Boolean(pendingDeleteBoard)}
        title={isVi ? 'Xóa không gian làm việc?' : 'Delete workspace?'}
        description={
          pendingDeleteBoard
            ? isVi
              ? `Bạn có chắc muốn xóa bảng "${pendingDeleteBoard.name}" cùng toàn bộ các node, liên kết và nhóm bên trong? Hành động này không thể hoàn tác.`
              : `Are you sure you want to delete "${pendingDeleteBoard.name}" along with all its nodes, edges, and groups? This action cannot be undone.`
            : ''
        }
        confirmLabel={isVi ? 'Xóa bảng' : 'Delete board'}
        cancelLabel={isVi ? 'Giữ lại' : 'Keep'}
        onCancel={() => setPendingDeleteBoard(null)}
        onConfirm={() => {
          if (pendingDeleteBoard) {
            void deleteBoard(pendingDeleteBoard.id);
          }
          setPendingDeleteBoard(null);
        }}
      />
    </div>
  );
}

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignHorizontalSpaceAround,
  Box,
  Cloud,
  Download,
  Globe2,
  GraduationCap,
  Layers,
  MessagesSquare,
  Moon,
  Network,
  Play,
  Plus,
  Redo2,
  Search,
  Share2,
  Sun,
  Tag,
  Undo2,
  Wand2,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';

interface CommandItem {
  id: string;
  label: string;
  sublabel?: string;
  category: string;
  icon: React.ReactNode;
  run: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onOpenAi: () => void;
  onOpenExport: () => void;
  onOpenShare: () => void;
  onOpenSync: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenAi,
  onOpenExport,
  onOpenShare,
  onOpenSync,
}: CommandPaletteProps): React.ReactElement | null {
  const locale = useSettingsStore((s) => s.locale);
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const isVi = locale === 'vi';

  const nodes = useGraphStore((s) => s.nodes);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const viewMode = useGraphStore((s) => s.viewMode);
  const pastCount = useGraphStore((s) => s.past.length);
  const futureCount = useGraphStore((s) => s.future.length);

  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const focusNodeIn3D = useGraphStore((s) => s.focusNodeIn3D);
  const switchBoard = useGraphStore((s) => s.switchBoard);
  const createBoard = useGraphStore((s) => s.createBoard);
  const setActiveTagFilter = useGraphStore((s) => s.setActiveTagFilter);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const undo = useGraphStore((s) => s.undo);
  const redo = useGraphStore((s) => s.redo);
  const startPresentation = useGraphStore((s) => s.startPresentation);
  const toggleStudyMode = useGraphStore((s) => s.toggleStudyMode);

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = [];
    const catAction = isVi ? 'Lệnh nhanh' : 'Actions';
    const catNode = isVi ? 'Nodes trên bảng' : 'Nodes';
    const catBoard = isVi ? 'Chuyển bảng' : 'Workspaces';
    const catTag = isVi ? 'Lọc theo Tag' : 'Filter by Tag';

    list.push(
      {
        id: 'cmd-connectors',
        label: isVi
          ? 'Kết nối AI & Mindmap (Claude, ChatGPT, Gemini, Ollama, NotebookLM...)'
          : 'AI & Mindmap Connectors (Claude, ChatGPT, Gemini, Ollama, NotebookLM...)',
        category: catAction,
        icon: <Globe2 className="h-4 w-4 text-sky-400" />,
        run: () => {
          window.dispatchEvent(new CustomEvent('nv-open-ai', { detail: { tab: 'connectors' } }));
        },
      },
      {
        id: 'cmd-ai',
        label: isVi ? 'Mở Trợ lý AI (Text → Graph, Hỏi đáp)' : 'Open AI Assistant',
        category: catAction,
        icon: <Wand2 className="h-4 w-4 text-purple-400" />,
        run: onOpenAi,
      },
      {
        id: 'cmd-present',
        label: isVi ? 'Bắt đầu Trình chiếu (Presentation Mode)' : 'Start Presentation Mode',
        category: catAction,
        icon: <Play className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: () => startPresentation(),
      },
      {
        id: 'cmd-study',
        label: isVi ? 'Bật / Tắt Chế độ Ôn tập (Study Mode)' : 'Toggle Study / Active Recall Mode',
        category: catAction,
        icon: <GraduationCap className="h-4 w-4 text-amber-500" />,
        run: () => {
          setViewMode('2d');
          toggleStudyMode();
        },
      },
      {
        id: 'cmd-2d',
        label: isVi ? 'Chuyển sang Mindmap 2D' : 'Switch to 2D Mindmap',
        category: catAction,
        icon: <Network className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: () => setViewMode('2d'),
      },
      {
        id: 'cmd-3d',
        label: isVi ? 'Chuyển sang Đồ thị 3D' : 'Switch to 3D Graph',
        category: catAction,
        icon: <Box className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: () => setViewMode('3d'),
      },
      {
        id: 'cmd-universe',
        label: isVi ? 'Mở Vũ trụ 3D (Kết nối tất cả các bảng)' : 'Open Universe 3D (All Boards)',
        category: catAction,
        icon: <Globe2 className="h-4 w-4 text-purple-400" />,
        run: () => {
          setViewMode('3d');
          window.dispatchEvent(new CustomEvent('nv-open-universe-3d'));
        },
      },
      {
        id: 'cmd-forum',
        label: isVi ? 'Mở Diễn đàn Cộng đồng' : 'Open Community Forum',
        category: catAction,
        icon: <MessagesSquare className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: () => setViewMode('forum'),
      },
      {
        id: 'cmd-layout-lr',
        label: isVi ? 'Tự động dàn trang Ngang (LR)' : 'Auto-Layout Left-to-Right',
        category: catAction,
        icon: <AlignHorizontalSpaceAround className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: () => applyAutoLayout('LR'),
      },
      {
        id: 'cmd-new-board',
        label: isVi ? 'Tạo bảng tư duy mới' : 'Create New Workspace',
        category: catAction,
        icon: <Plus className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: () => {
          void createBoard(`Workspace ${boards.length + 1}`);
        },
      },
      {
        id: 'cmd-export',
        label: isVi ? 'Xuất / Nhập (PNG, SVG, Markdown, JSON)' : 'Export / Import',
        category: catAction,
        icon: <Download className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: onOpenExport,
      },
      {
        id: 'cmd-share',
        label: isVi ? 'Chia sẻ Mindmap' : 'Share Mindmap',
        category: catAction,
        icon: <Share2 className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: onOpenShare,
      },
      {
        id: 'cmd-sync',
        label: isVi ? 'Cài đặt Đồng bộ Cloud' : 'Cloud Sync Settings',
        category: catAction,
        icon: <Cloud className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: onOpenSync,
      },
      {
        id: 'cmd-theme',
        label:
          resolvedTheme === 'dark'
            ? isVi
              ? 'Chuyển Giao diện Sáng'
              : 'Switch to Light Mode'
            : isVi
              ? 'Chuyển Giao diện Tối'
              : 'Switch to Dark Mode',
        category: catAction,
        icon:
          resolvedTheme === 'dark' ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4 text-sky-600" />
          ),
        run: toggleTheme,
      },
    );

    if (pastCount > 0) {
      list.push({
        id: 'cmd-undo',
        label: isVi ? 'Hoàn tác (Ctrl+Z)' : 'Undo (Ctrl+Z)',
        category: catAction,
        icon: <Undo2 className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: undo,
      });
    }
    if (futureCount > 0) {
      list.push({
        id: 'cmd-redo',
        label: isVi ? 'Làm lại (Ctrl+Shift+Z)' : 'Redo (Ctrl+Shift+Z)',
        category: catAction,
        icon: <Redo2 className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: redo,
      });
    }

    for (const b of boards) {
      if (b.id === activeBoardId) continue;
      list.push({
        id: `board-${b.id}`,
        label: b.name,
        sublabel: isVi ? 'Chuyển sang bảng này' : 'Switch to board',
        category: catBoard,
        icon: <Layers className="h-4 w-4" style={{ color: b.color }} />,
        run: () => {
          void switchBoard(b.id);
        },
      });
    }

    const seenTags = new Set<string>();
    for (const n of nodes) {
      for (const tag of n.tags) {
        if (seenTags.has(tag)) continue;
        seenTags.add(tag);
        list.push({
          id: `tag-${tag}`,
          label: `#${tag}`,
          sublabel: isVi ? 'Lọc node theo tag' : 'Filter by tag',
          category: catTag,
          icon: <Tag className="h-4 w-4 text-[var(--nv-accent)]" />,
          run: () => {
            setViewMode('2d');
            setActiveTagFilter(tag);
          },
        });
      }
    }

    for (const n of nodes) {
      list.push({
        id: `node-${n.id}`,
        label: `${n.icon ? `${n.icon} ` : ''}${n.title}`,
        sublabel: n.tags.map((t) => `#${t}`).join(' '),
        category: catNode,
        icon: <span className="h-3 w-3 rounded-full" style={{ backgroundColor: n.color }} />,
        run: () => {
          if (viewMode === '3d') {
            focusNodeIn3D(n.id);
          } else {
            setViewMode('2d');
            selectSingleNode(n.id, true);
          }
        },
      });
    }

    return list;
  }, [
    isVi,
    nodes,
    boards,
    activeBoardId,
    viewMode,
    pastCount,
    futureCount,
    resolvedTheme,
    onOpenAi,
    onOpenExport,
    onOpenShare,
    onOpenSync,
    startPresentation,
    toggleStudyMode,
    setViewMode,
    applyAutoLayout,
    createBoard,
    toggleTheme,
    undo,
    redo,
    switchBoard,
    setActiveTagFilter,
    focusNodeIn3D,
    selectSingleNode,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 24);
    return items
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          (it.sublabel ?? '').toLowerCase().includes(q) ||
          it.category.toLowerCase().includes(q),
      )
      .slice(0, 24);
  }, [items, query]);

  if (!open) return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command Palette"
        className="nv-glass-panel nv-pop-in w-full max-w-xl overflow-hidden rounded-2xl"
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--nv-border)] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[var(--nv-accent)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                e.preventDefault();
                executeItem(filtered[activeIdx]);
              }
            }}
            placeholder={
              isVi
                ? 'Tìm node, #tag, chuyển bảng, hoặc chạy lệnh...'
                : 'Search nodes, #tags, workspaces, or commands...'
            }
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--nv-text)] placeholder:text-[var(--nv-text-subtle)] focus:outline-none"
          />
          <kbd className="rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--nv-text-muted)]">
            ESC
          </kbd>
        </div>

        <ul className="nexus-scroll max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <li className="py-8 text-center text-xs text-[var(--nv-text-muted)]">
              {isVi ? 'Không tìm thấy kết quả phù hợp.' : 'No matching commands or nodes.'}
            </li>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === activeIdx;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => executeItem(item)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition ${
                      active
                        ? 'bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                        : 'text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                    }`}
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--nv-surface)]">
                      {item.icon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{item.label}</p>
                      {item.sublabel && (
                        <p className="truncate text-[10px] text-[var(--nv-text-muted)]">
                          {item.sublabel}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5 text-[10px] text-[var(--nv-text-subtle)]">
                      {item.category}
                    </span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>
    </div>
  );
}

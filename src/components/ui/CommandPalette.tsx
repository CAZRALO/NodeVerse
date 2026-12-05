import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  Box,
  Cloud,
  Download,
  GitFork,
  Globe2,
  GraduationCap,
  HelpCircle,
  Languages,
  Layers,
  LayoutGrid,
  Maximize2,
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
  X,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { navigateToGraphNode } from '../../utils/nodeNavigation';
import { useAddNodeAtCenter } from '../../utils/useAddNodeAtCenter';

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
  onOpenHelp?: () => void;
}

export function CommandPalette({
  open,
  onClose,
  onOpenAi,
  onOpenExport,
  onOpenShare,
  onOpenSync,
  onOpenHelp,
}: CommandPaletteProps): React.ReactElement | null {
  const locale = useSettingsStore((s) => s.locale);
  const toggleLocale = useSettingsStore((s) => s.toggleLocale);
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const nodeDensity = useSettingsStore((s) => s.nodeDensity);
  const toggleNodeDensity = useSettingsStore((s) => s.toggleNodeDensity);
  const mindmapStyle = useSettingsStore((s) => s.mindmapStyle);
  const toggleMindmapStyle = useSettingsStore((s) => s.toggleMindmapStyle);
  const isVi = locale === 'vi';

  const nodes = useGraphStore((s) => s.nodes);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const viewMode = useGraphStore((s) => s.viewMode);
  const activeTagFilter = useGraphStore((s) => s.activeTagFilter);
  const pastCount = useGraphStore((s) => s.past.length);
  const futureCount = useGraphStore((s) => s.future.length);

  const openUniverse3D = useGraphStore((s) => s.openUniverse3D);
  const switchBoard = useGraphStore((s) => s.switchBoard);
  const createBoard = useGraphStore((s) => s.createBoard);
  const setActiveTagFilter = useGraphStore((s) => s.setActiveTagFilter);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const triggerFitView = useGraphStore((s) => s.triggerFitView);
  const undo = useGraphStore((s) => s.undo);
  const redo = useGraphStore((s) => s.redo);
  const startPresentation = useGraphStore((s) => s.startPresentation);
  const toggleStudyMode = useGraphStore((s) => s.toggleStudyMode);
  const handleAddNode = useAddNodeAtCenter();

  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIdx]?.scrollIntoView({ block: 'nearest' });
  }, [activeIdx, open]);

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
        run: () => openUniverse3D(),
      },
      {
        id: 'cmd-forum',
        label: isVi ? 'Mở Diễn đàn Cộng đồng' : 'Open Community Forum',
        category: catAction,
        icon: <MessagesSquare className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: () => setViewMode('forum'),
      },
      {
        id: 'cmd-add-node',
        label: isVi ? 'Thêm Node mới ở giữa màn hình' : 'Add New Node at Center',
        category: catAction,
        icon: <Plus className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: () => {
          if (viewMode === 'forum') setViewMode('2d');
          handleAddNode();
        },
      },
      {
        id: 'cmd-layout-balanced',
        label: isVi ? 'Dàn Mindmap Cân đối 2 bên' : 'Balanced Two-Sided Mindmap Layout',
        category: catAction,
        icon: <Network className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: () => applyAutoLayout('BALANCED'),
      },
      {
        id: 'cmd-layout-lr',
        label: isVi ? 'Tự động dàn trang Ngang (LR)' : 'Auto-Layout Left-to-Right (LR)',
        category: catAction,
        icon: <AlignHorizontalSpaceAround className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: () => applyAutoLayout('LR'),
      },
      {
        id: 'cmd-layout-tb',
        label: isVi ? 'Tự động dàn trang Dọc (TB)' : 'Auto-Layout Top-to-Bottom (TB)',
        category: catAction,
        icon: <AlignVerticalSpaceAround className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: () => applyAutoLayout('TB'),
      },
      {
        id: 'cmd-fit-view',
        label: isVi ? 'Căn vừa toàn bộ sơ đồ (Fit View)' : 'Fit Graph to Screen',
        category: catAction,
        icon: <Maximize2 className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: () => {
          setViewMode('2d');
          triggerFitView();
        },
      },
      {
        id: 'cmd-density',
        label:
          nodeDensity === 'compact'
            ? isVi
              ? 'Chuyển thẻ Node Đầy đủ'
              : 'Switch to Rich Node Cards'
            : isVi
              ? 'Chuyển thẻ Node Gọn nhẹ'
              : 'Switch to Compact Node Cards',
        category: catAction,
        icon: <LayoutGrid className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: toggleNodeDensity,
      },
      {
        id: 'cmd-mindmap-style',
        label:
          mindmapStyle === 'branch'
            ? isVi
              ? 'Kiểu Mindmap: Thẻ hiện đại'
              : 'Mindmap Style: Modern Cards'
            : isVi
              ? 'Kiểu Mindmap: Nhánh cổ điển (Thoáng nhẹ)'
              : 'Mindmap Style: Classic Branches',
        category: catAction,
        icon: <GitFork className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: toggleMindmapStyle,
      },
      {
        id: 'cmd-new-board',
        label: isVi ? 'Tạo bảng tư duy mới' : 'Create New Workspace',
        category: catAction,
        icon: <Plus className="h-4 w-4 text-[var(--nv-emerald)]" />,
        run: () => {
          void createBoard(
            isVi ? `Bảng tư duy ${boards.length + 1}` : `Workspace ${boards.length + 1}`,
          );
        },
      },
      {
        id: 'cmd-export',
        label: isVi ? 'Xuất / Nhập đa định dạng' : 'Export / Import',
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
      {
        id: 'cmd-locale',
        label: isVi ? 'Switch to English (EN)' : 'Chuyển sang Tiếng Việt (VI)',
        category: catAction,
        icon: <Languages className="h-4 w-4 text-[var(--nv-accent)]" />,
        run: toggleLocale,
      },
    );

    if (onOpenHelp) {
      list.push({
        id: 'cmd-shortcuts',
        label: isVi ? 'Xem Phím tắt (?)' : 'Keyboard Shortcuts (?)',
        category: catAction,
        icon: <HelpCircle className="h-4 w-4 text-[var(--nv-text-muted)]" />,
        run: onOpenHelp,
      });
    }

    if (activeTagFilter) {
      list.push({
        id: 'cmd-clear-tag',
        label: isVi ? `Bỏ lọc thẻ #${activeTagFilter}` : `Clear tag filter #${activeTagFilter}`,
        category: catTag,
        icon: <X className="h-4 w-4 text-rose-500" />,
        run: () => setActiveTagFilter(null),
      });
    }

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
      const descPart = n.description?.trim() ? ` · ${n.description.trim().slice(0, 60)}` : '';
      const tagPart = n.tags.map((t) => `#${t}`).join(' ');
      list.push({
        id: `node-${n.id}`,
        label: `${n.icon ? `${n.icon} ` : ''}${n.title}`,
        sublabel: `${tagPart}${descPart}`.trim(),
        category: catNode,
        icon: <span className="h-3 w-3 rounded-full" style={{ backgroundColor: n.color }} />,
        run: () => {
          if (viewMode === 'forum') setViewMode('2d');
          navigateToGraphNode(n.id, true);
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
    activeTagFilter,
    pastCount,
    futureCount,
    resolvedTheme,
    nodeDensity,
    onOpenAi,
    onOpenExport,
    onOpenShare,
    onOpenSync,
    onOpenHelp,
    startPresentation,
    toggleStudyMode,
    setViewMode,
    openUniverse3D,
    applyAutoLayout,
    triggerFitView,
    createBoard,
    toggleTheme,
    toggleLocale,
    toggleNodeDensity,
    undo,
    redo,
    switchBoard,
    setActiveTagFilter,
    handleAddNode,
  ]);

  const { filtered, totalMatches } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = !q
      ? items
      : items.filter(
          (it) =>
            it.label.toLowerCase().includes(q) ||
            (it.sublabel ?? '').toLowerCase().includes(q) ||
            it.category.toLowerCase().includes(q),
        );
    return {
      filtered: matched.slice(0, 24),
      totalMatches: matched.length,
    };
  }, [items, query]);

  if (!open) return null;

  const executeItem = (item: CommandItem) => {
    onClose();
    item.run();
  };

  return (
    <div
      data-command-palette="open"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isVi ? 'Bảng lệnh nhanh' : 'Command Palette'}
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
              } else if (e.key === 'ArrowDown' && filtered.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i + 1) % filtered.length);
              } else if (e.key === 'ArrowUp' && filtered.length > 0) {
                e.preventDefault();
                setActiveIdx((i) => (i - 1 + filtered.length) % filtered.length);
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                e.preventDefault();
                executeItem(filtered[activeIdx]);
              }
            }}
            placeholder={
              isVi
                ? 'Tìm node, ghi chú, #tag, chuyển bảng, hoặc chạy lệnh...'
                : 'Search nodes, notes, #tags, workspaces, or commands...'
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
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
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
        {totalMatches > filtered.length && (
          <div className="border-t border-[var(--nv-border)] px-4 py-1.5 text-[10px] text-[var(--nv-text-subtle)]">
            {isVi
              ? `Hiển thị ${filtered.length} / ${totalMatches} kết quả — gõ thêm từ khóa để thu hẹp`
              : `Showing ${filtered.length} of ${totalMatches} results — type to narrow`}
          </div>
        )}
      </div>
    </div>
  );
}

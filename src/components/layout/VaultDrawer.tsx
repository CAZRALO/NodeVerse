import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock3,
  FolderTree,
  Globe2,
  Hash,
  Layers,
  PanelLeftClose,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { NODE_COLOR_PALETTE } from '../../types/graph';
import { buildHierarchyOutlineTree } from '../../utils/graphGeometry';
import { navigateToGraphNode } from '../../utils/nodeNavigation';
import { useMediaQuery } from '../../utils/useMediaQuery';

type VaultTab = 'outline' | 'boards' | 'tags';

interface VaultDrawerProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function VaultDrawer({
  mobileOpen = false,
  onCloseMobile,
}: VaultDrawerProps): React.ReactElement | null {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const vaultDrawerOpen = useSettingsStore((s) => s.vaultDrawerOpen);
  const setVaultDrawerOpen = useSettingsStore((s) => s.setVaultDrawerOpen);
  const { isDesktop } = useMediaQuery();

  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const activeTagFilter = useGraphStore((s) => s.activeTagFilter);

  const addChildNode = useGraphStore((s) => s.addChildNode);
  const switchBoard = useGraphStore((s) => s.switchBoard);
  const createBoard = useGraphStore((s) => s.createBoard);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const setActiveTagFilter = useGraphStore((s) => s.setActiveTagFilter);

  const [tab, setTab] = useState<VaultTab>('outline');
  const [filterQuery, setFilterQuery] = useState('');
  const [creatingBoard, setCreatingBoard] = useState(false);
  const [newBoardName, setNewBoardName] = useState('');

  useEffect(() => {
    if (isDesktop || !mobileOpen || !onCloseMobile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, mobileOpen, onCloseMobile]);

  const outlineItems = useMemo(() => buildHierarchyOutlineTree(nodes, edges), [nodes, edges]);
  const selectedSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  const tagCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of nodes) {
      for (const raw of n.tags) {
        const clean = raw.trim();
        if (!clean) continue;
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [nodes]);

  const q = filterQuery.trim().toLowerCase();

  const filteredOutline = useMemo(() => {
    if (!q) return outlineItems;
    return outlineItems.filter(
      (item) =>
        item.node.title.toLowerCase().includes(q) ||
        item.node.tags.some((tg) => tg.toLowerCase().includes(q)),
    );
  }, [outlineItems, q]);

  const filteredBoards = useMemo(() => {
    if (!q) return boards;
    return boards.filter((b) => b.name.toLowerCase().includes(q));
  }, [boards, q]);

  const filteredTags = useMemo(() => {
    if (!q) return tagCounts;
    return tagCounts.filter(([tag]) => tag.toLowerCase().includes(q));
  }, [tagCounts, q]);

  const handleSelectNode = (nodeId: string) => {
    navigateToGraphNode(nodeId, isDesktop);
    if (!isDesktop) onCloseMobile?.();
  };

  const handleCreateBoard = async () => {
    const trimmed = newBoardName.trim();
    if (!trimmed) return;
    await createBoard(trimmed, {
      color: NODE_COLOR_PALETTE[boards.length % NODE_COLOR_PALETTE.length],
    });
    setNewBoardName('');
    setCreatingBoard(false);
    if (!isDesktop) onCloseMobile?.();
  };

  const isVisible = isDesktop ? vaultDrawerOpen : mobileOpen;
  if (!isVisible) return null;

  const connectedOutline = filteredOutline.filter((item) => !item.isDisconnected);
  const isolatedOutline = filteredOutline.filter((item) => item.isDisconnected);

  const drawerInner = (
    <aside
      aria-label={t.vault.panelAria}
      className="nv-studio-panel flex h-full w-60 shrink-0 flex-col border-r border-[var(--nv-chrome-border)] select-none"
    >
      {/* Header + Collapse */}
      <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-3 py-2.5">
        <span className="font-mono-heading text-[11px] font-semibold uppercase tracking-wider text-[var(--nv-text-muted)]">
          {t.vault.title}
        </span>
        <button
          type="button"
          onClick={() => (isDesktop ? setVaultDrawerOpen(false) : onCloseMobile?.())}
          title={t.vault.collapseDrawer}
          aria-label={t.vault.collapseDrawer}
          className="nv-ghost-btn flex h-6 w-6 items-center justify-center rounded-lg"
        >
          {isDesktop ? (
            <PanelLeftClose className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Obsidian-style Tabs */}
      <div
        role="tablist"
        aria-label={t.vault.panelAria}
        {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
        className="grid grid-cols-3 border-b border-[var(--nv-border)] bg-[var(--nv-surface-elevated)] px-1"
      >
        {(
          [
            { id: 'outline', icon: FolderTree, label: t.vault.tabOutline },
            { id: 'boards', icon: Layers, label: t.vault.tabBoards },
            { id: 'tags', icon: Hash, label: t.vault.tabTags },
          ] as const
        ).map(({ id, icon: Icon, label }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`vault-tab-${id}`}
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`flex items-center justify-center gap-1 py-2 text-[11px] font-semibold transition ${
                active
                  ? 'text-[var(--nv-accent)]'
                  : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Filter Input */}
      <div className="border-b border-[var(--nv-border)] p-2">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[var(--nv-text-subtle)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={t.vault.filterPlaceholder}
            className="h-7 w-full rounded-lg border border-[var(--nv-border)] bg-[var(--nv-muted)]/60 pl-7 pr-2 text-xs text-[var(--nv-text)] placeholder:text-[var(--nv-text-subtle)] focus:border-[var(--nv-accent)] focus:bg-[var(--nv-surface)] focus:outline-none"
          />
        </div>
      </div>

      {/* Tab Panels */}
      <div className="nexus-scroll flex-1 overflow-y-auto p-2">
        {tab === 'outline' && (
          <div role="tabpanel" aria-labelledby="vault-tab-outline" className="space-y-1">
            {filteredOutline.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[var(--nv-text-subtle)]">
                {t.vault.emptyOutline}
              </p>
            ) : (
              <>
                {connectedOutline.map((item) => {
                  const isSelected = selectedSet.has(item.node.id);
                  const indentPx = Math.min(item.depth, 4) * 12;
                  const status = item.node.status ?? 'none';

                  return (
                    <div
                      key={item.node.id}
                      style={{ paddingLeft: `${8 + indentPx}px` }}
                      className={`group flex items-center gap-1.5 rounded-lg py-1 pr-1.5 text-xs transition ${
                        isSelected
                          ? 'bg-[var(--nv-pressed-bg)] font-semibold text-[var(--nv-pressed-text)]'
                          : 'text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectNode(item.node.id)}
                        className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                      >
                        <span
                          style={{ backgroundColor: item.node.color }}
                          className={`shrink-0 rounded-full ${
                            item.depth === 0 ? 'h-2.5 w-2.5' : 'h-1.5 w-1.5'
                          }`}
                        />
                        {status === 'done' && (
                          <CheckCircle2 className="h-3 w-3 shrink-0 text-[var(--nv-emerald)]" />
                        )}
                        {status === 'in-progress' && (
                          <Clock3 className="h-3 w-3 shrink-0 text-amber-500" />
                        )}
                        {item.node.icon && (
                          <span className="shrink-0 text-[11px]">{item.node.icon}</span>
                        )}
                        <span className="truncate">{item.node.title}</span>
                      </button>

                      {item.childCount > 0 && (
                        <span className="font-mono text-[10px] text-[var(--nv-text-subtle)] group-hover:hidden">
                          {item.childCount}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          addChildNode(item.node.id);
                        }}
                        title={t.toolbar.addChildTooltip}
                        aria-label={t.canvas2d.addChildAria(item.node.title)}
                        className="hidden h-5 w-5 shrink-0 items-center justify-center rounded text-[var(--nv-text-muted)] hover:bg-[var(--nv-surface)] hover:text-[var(--nv-emerald)] group-hover:flex"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}

                {isolatedOutline.length > 0 && (
                  <div className="pt-2">
                    <div className="mb-1 border-t border-[var(--nv-border)] px-2 pt-2 font-mono-heading text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-subtle)]">
                      {t.vault.isolatedSection}
                    </div>
                    {isolatedOutline.map((item) => {
                      const isSelected = selectedSet.has(item.node.id);
                      return (
                        <button
                          key={item.node.id}
                          type="button"
                          onClick={() => handleSelectNode(item.node.id)}
                          className={`flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-xs transition ${
                            isSelected
                              ? 'bg-[var(--nv-pressed-bg)] font-semibold text-[var(--nv-pressed-text)]'
                              : 'text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
                          }`}
                        >
                          <span
                            style={{ backgroundColor: item.node.color }}
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                          />
                          <span className="truncate">{item.node.title}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {tab === 'boards' && (
          <div role="tabpanel" aria-labelledby="vault-tab-boards" className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="font-mono text-[10px] text-[var(--nv-text-subtle)]">
                {boards.length} {isVi ? 'bảng' : 'boards'}
              </span>
              <button
                type="button"
                onClick={() => setCreatingBoard((v) => !v)}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold text-[var(--nv-accent)] hover:bg-[var(--nv-hover)]"
              >
                <Plus className="h-3 w-3" />
                {t.vault.newBoard}
              </button>
            </div>

            {creatingBoard && (
              <div className="flex items-center gap-1 rounded-lg border border-[var(--nv-accent)] bg-[var(--nv-surface)] p-1">
                <input
                  type="text"
                  autoFocus
                  value={newBoardName}
                  onChange={(e) => setNewBoardName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleCreateBoard();
                    if (e.key === 'Escape') setCreatingBoard(false);
                  }}
                  placeholder={t.vault.newBoardPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-1.5 text-xs text-[var(--nv-text)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleCreateBoard()}
                  className="rounded bg-[var(--nv-accent)] p-1 text-white"
                  aria-label={t.vault.newBoard}
                >
                  <Check className="h-3 w-3" />
                </button>
              </div>
            )}

            <ul className="space-y-0.5">
              {filteredBoards.map((board) => {
                const isActive = board.id === activeBoardId;
                return (
                  <li key={board.id}>
                    <button
                      type="button"
                      onClick={() => {
                        void switchBoard(board.id);
                        if (!isDesktop) onCloseMobile?.();
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                        isActive
                          ? 'bg-[var(--nv-pressed-bg)] font-semibold text-[var(--nv-pressed-text)]'
                          : 'text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: board.color }}
                        className="h-2 w-2 shrink-0 rounded-full"
                      />
                      {board.icon && <span className="shrink-0 text-xs">{board.icon}</span>}
                      <span className="min-w-0 flex-1 truncate">{board.name}</span>
                      {isActive && (
                        <span className="font-mono text-[10px] opacity-80">{nodes.length}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>

            <button
              type="button"
              onClick={() => {
                setViewMode('3d');
                window.dispatchEvent(new CustomEvent('nv-open-universe-3d'));
                if (!isDesktop) onCloseMobile?.();
              }}
              className="mt-2 flex w-full items-center gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/60 px-2.5 py-2 text-left text-xs font-semibold text-[var(--nv-text)] transition hover:border-[var(--nv-accent)] hover:text-[var(--nv-accent)]"
            >
              <Globe2 className="h-3.5 w-3.5 shrink-0 text-[var(--nv-studio)]" aria-hidden="true" />
              <span className="truncate">{t.vault.universe3d}</span>
              <Sparkles className="ml-auto h-3 w-3 shrink-0 opacity-65" aria-hidden="true" />
            </button>
          </div>
        )}

        {tab === 'tags' && (
          <div role="tabpanel" aria-labelledby="vault-tab-tags" className="space-y-1">
            {activeTagFilter && (
              <button
                type="button"
                onClick={() => setActiveTagFilter(null)}
                className="mb-1.5 flex w-full items-center justify-between rounded-lg border border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--nv-pressed-text)]"
              >
                <span>#{activeTagFilter}</span>
                <span>{t.vault.clearTagFilter}</span>
              </button>
            )}

            {filteredTags.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs text-[var(--nv-text-subtle)]">
                {t.vault.noTags}
              </p>
            ) : (
              filteredTags.map(([tag, count]) => {
                const active = activeTagFilter?.toLowerCase() === tag.toLowerCase();
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTagFilter(active ? null : tag)}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs transition ${
                      active
                        ? 'bg-[var(--nv-pressed-bg)] font-semibold text-[var(--nv-pressed-text)]'
                        : 'text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                    }`}
                  >
                    <span className="truncate font-mono">#{tag}</span>
                    <span className="rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--nv-text-muted)]">
                      {count}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </aside>
  );

  if (isDesktop) {
    return drawerInner;
  }

  return (
    <div className="fixed inset-0 z-40 flex">
      <div
        onClick={onCloseMobile}
        style={{ backgroundColor: 'var(--nv-backdrop)' }}
        className="absolute inset-0 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <div className="nv-pop-in relative z-10 h-full shadow-[var(--nv-shadow-lg)]">
        {drawerInner}
      </div>
    </div>
  );
}

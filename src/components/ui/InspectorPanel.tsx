import React, { useEffect } from 'react';
import { FolderKanban, Info, Layers, Network, X } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { EdgeInspector } from './EdgeInspector';
import { GroupInspector } from './GroupInspector';
import { NodeInspector } from './NodeInspector';

export function InspectorPanel(): React.ReactElement | null {
  const t = useI18n();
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

  useEffect(() => {
    if (isDesktop || !inspectorOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
        setInspectorOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, inspectorOpen, setInspectorOpen]);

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

  if (!isDesktop && !inspectorOpen) {
    return null;
  }

  const headerTitle = selectedNode
    ? t.inspector.nodeHeader
    : selectedEdge
      ? t.inspector.edgeHeader
      : selectedGroup
        ? t.inspector.groupHeader
        : selectedNodeIds.length >= 2
          ? t.inspector.multiHeader(selectedNodeIds.length)
          : t.inspector.overviewHeader;

  const bodyContent = (
    <div className="nexus-scroll flex-1 overflow-y-auto p-4">
      {selectedNode ? (
        <NodeInspector node={selectedNode} />
      ) : selectedEdge ? (
        <EdgeInspector edge={selectedEdge} />
      ) : selectedGroup ? (
        <GroupInspector group={selectedGroup} />
      ) : selectedNodeIds.length >= 2 ? (
        <div className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4 text-xs">
          <p className="text-[var(--nv-text)]">
            {t.inspector.multiSelectDesc(selectedNodeIds.length)}
          </p>
          <button
            type="button"
            onClick={() => createGroupFromSelection(selectedNodeIds)}
            className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
          >
            {t.inspector.groupIntoOne}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-2.5 text-center">
              <div className="font-mono-heading text-lg font-bold text-[var(--nv-accent)]">
                {nodes.length}
              </div>
              <div className="text-[11px] text-[var(--nv-text-muted)]">
                {t.inspector.statsNodes}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-2.5 text-center">
              <div className="font-mono-heading text-lg font-bold text-purple-500">
                {edges.length}
              </div>
              <div className="text-[11px] text-[var(--nv-text-muted)]">
                {t.inspector.statsEdges}
              </div>
            </div>
            <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-2.5 text-center">
              <div className="font-mono-heading text-lg font-bold text-[var(--nv-emerald)]">
                {groups.length}
              </div>
              <div className="text-[11px] text-[var(--nv-text-muted)]">
                {t.inspector.statsGroups}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--nv-text)]">
              <Info className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              {t.inspector.quickTipsTitle}
            </div>
            <ul className="space-y-1.5 text-[var(--nv-text-muted)]">
              {t.inspector.quickTips.map((tip) => (
                <li key={tip}>• {tip}</li>
              ))}
            </ul>
          </div>

          {groups.length > 0 && (
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-[var(--nv-text-muted)]">
                <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
                {t.inspector.existingGroups}
              </div>
              <ul className="space-y-1.5">
                {groups.map((grp) => (
                  <li key={grp.id}>
                    <button
                      type="button"
                      onClick={() => useGraphStore.getState().selectGroup(grp.id, true)}
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          style={{ backgroundColor: grp.color }}
                          className="h-2.5 w-2.5 rounded-full"
                        />
                        <span className="truncate">{grp.name}</span>
                      </span>
                      <span className="font-mono text-[10px] text-[var(--nv-text-muted)]">
                        {grp.collapsed ? t.inspector.groupCollapsed : t.inspector.groupOpen}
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
        aria-label={t.inspector.panelAria}
        className="flex h-full w-80 shrink-0 flex-col border-l border-[var(--nv-border)] bg-[var(--nv-chrome)] backdrop-blur-xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            {hasSingleTarget ? (
              <Layers className="h-4 w-4 text-[var(--nv-emerald)]" aria-hidden="true" />
            ) : (
              <Network className="h-4 w-4 text-[var(--nv-accent)]" aria-hidden="true" />
            )}
            <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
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
          style={{ backgroundColor: 'var(--nv-backdrop)' }}
          className="absolute inset-0 backdrop-blur-[2px]"
          aria-hidden="true"
        />
        <section
          aria-label={headerTitle}
          className="pb-safe relative z-10 flex max-h-[78dvh] w-full flex-col rounded-t-3xl border-t border-[var(--nv-border)] bg-[var(--nv-surface)] shadow-2xl"
        >
          <div className="flex flex-col items-center pt-2">
            <span className="h-1 w-10 rounded-full bg-[var(--nv-border-strong)]" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-4 py-2.5">
            <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
              {headerTitle}
            </h2>
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label={t.inspector.closeSheetAria}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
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
        style={{ backgroundColor: 'var(--nv-backdrop)' }}
        className="absolute inset-0 backdrop-blur-[2px]"
        aria-hidden="true"
      />
      <aside
        aria-label={headerTitle}
        className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-l border-[var(--nv-border)] bg-[var(--nv-surface)] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-4 py-3">
          <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
            {headerTitle}
          </h2>
          <button
            type="button"
            onClick={() => setInspectorOpen(false)}
            aria-label={t.inspector.closeDrawerAria}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {bodyContent}
      </aside>
    </div>
  );
}

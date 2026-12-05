import React, { useEffect, useRef } from 'react';
import {
  FolderKanban,
  Info,
  Layers,
  Network,
  PanelRightClose,
  PanelRightOpen,
  SlidersHorizontal,
  Wand2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { AiStudioPanel, type AiStudioTab } from './AiStudioPanel';
import { EdgeInspector } from './EdgeInspector';
import { GroupInspector } from './GroupInspector';
import { NodeInspector } from './NodeInspector';

interface InspectorPanelProps {
  aiTab?: AiStudioTab;
  aiTargetNodeId?: string | null;
  aiTriggerTick?: number;
  onOpenConnectorsHub?: () => void;
}

export function InspectorPanel({
  aiTab = 'ask',
  aiTargetNodeId,
  aiTriggerTick = 0,
  onOpenConnectorsHub,
}: InspectorPanelProps): React.ReactElement | null {
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const rightStudioTab = useSettingsStore((s) => s.rightStudioTab);
  const setRightStudioTab = useSettingsStore((s) => s.setRightStudioTab);
  const desktopCollapsed = useSettingsStore((s) => s.rightStudioCollapsed);
  const setDesktopCollapsed = useSettingsStore((s) => s.setRightStudioCollapsed);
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
  const prevInspectorOpenRef = useRef(inspectorOpen);
  const prevAiTriggerTickRef = useRef(aiTriggerTick);
  const selectionKey = `${selectedNodeIds.join(',')}|${selectedEdgeId ?? ''}|${selectedGroupId ?? ''}`;
  const prevSelectionKeyRef = useRef(selectionKey);

  useEffect(() => {
    const aiTriggeredNow = aiTriggerTick > 0 && aiTriggerTick !== prevAiTriggerTickRef.current;
    prevAiTriggerTickRef.current = aiTriggerTick;

    if (aiTriggeredNow) {
      setDesktopCollapsed(false);
    }

    if (selectionKey !== prevSelectionKeyRef.current) {
      prevSelectionKeyRef.current = selectionKey;
      const hasAnyTarget =
        selectedNodeIds.length > 0 || Boolean(selectedEdgeId) || Boolean(selectedGroupId);
      if (hasAnyTarget && !aiTriggeredNow) {
        setRightStudioTab('inspector');
      }
    }
  }, [
    aiTriggerTick,
    selectionKey,
    selectedNodeIds.length,
    selectedEdgeId,
    selectedGroupId,
    setDesktopCollapsed,
    setRightStudioTab,
  ]);

  useEffect(() => {
    const wasOpen = prevInspectorOpenRef.current;
    prevInspectorOpenRef.current = inspectorOpen;
    if (isDesktop && inspectorOpen && !wasOpen) {
      setDesktopCollapsed(false);
    }
  }, [isDesktop, inspectorOpen, setDesktopCollapsed]);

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

  const headerTitle =
    rightStudioTab === 'ai'
      ? t.studio.tabAiStudio
      : selectedNode
        ? t.inspector.nodeHeader
        : selectedEdge
          ? t.inspector.edgeHeader
          : selectedGroup
            ? t.inspector.groupHeader
            : selectedNodeIds.length >= 2
              ? t.inspector.multiHeader(selectedNodeIds.length)
              : t.inspector.overviewHeader;

  const inspectorBody = (
    <div className="nexus-scroll flex-1 overflow-y-auto p-3.5">
      {selectedNode ? (
        <NodeInspector node={selectedNode} />
      ) : selectedEdge ? (
        <EdgeInspector edge={selectedEdge} />
      ) : selectedGroup ? (
        <GroupInspector group={selectedGroup} />
      ) : selectedNodeIds.length >= 2 ? (
        <div className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/80 p-4 text-xs">
          <p className="text-[var(--nv-text)]">
            {t.inspector.multiSelectDesc(selectedNodeIds.length)}
          </p>
          <button
            type="button"
            onClick={() => createGroupFromSelection(selectedNodeIds)}
            className="w-full rounded-xl bg-emerald-500 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-600"
          >
            {t.inspector.groupIntoOne}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-sky-500/20 bg-sky-500/8 p-2.5 text-center shadow-[var(--nv-inner-highlight)]">
              <div className="font-mono-heading text-lg font-bold text-[var(--nv-accent)]">
                {nodes.length}
              </div>
              <div className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                {t.inspector.statsNodes}
              </div>
            </div>
            <div className="rounded-2xl border border-purple-500/20 bg-purple-500/8 p-2.5 text-center shadow-[var(--nv-inner-highlight)]">
              <div className="font-mono-heading text-lg font-bold text-purple-400">
                {edges.length}
              </div>
              <div className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                {t.inspector.statsEdges}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/8 p-2.5 text-center shadow-[var(--nv-inner-highlight)]">
              <div className="font-mono-heading text-lg font-bold text-[var(--nv-emerald)]">
                {groups.length}
              </div>
              <div className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                {t.inspector.statsGroups}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/75 p-3.5 text-xs">
            <div className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--nv-text)]">
              <Info className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              {t.inspector.quickTipsTitle}
            </div>
            <ul className="space-y-1.5 leading-relaxed text-[var(--nv-text-muted)]">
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
                      className="flex w-full items-center justify-between rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] shadow-[var(--nv-shadow-sm)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          style={{ backgroundColor: grp.color }}
                          className="h-2.5 w-2.5 rounded-full"
                        />
                        <span className="truncate font-medium">{grp.name}</span>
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

  const studioTabsHeader = (
    <div
      role="tablist"
      aria-label={t.inspector.panelAria}
      {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
      className="grid grid-cols-2 border-b border-[var(--nv-border)] bg-[var(--nv-surface-elevated)] px-1"
    >
      <button
        type="button"
        role="tab"
        id="right-studio-tab-inspector"
        aria-selected={rightStudioTab === 'inspector'}
        onClick={() => setRightStudioTab('inspector')}
        className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition ${
          rightStudioTab === 'inspector'
            ? 'text-[var(--nv-accent)]'
            : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
        }`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.studio.tabInspector}</span>
      </button>
      <button
        type="button"
        role="tab"
        id="right-studio-tab-ai"
        aria-selected={rightStudioTab === 'ai'}
        onClick={() => setRightStudioTab('ai')}
        className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold transition ${
          rightStudioTab === 'ai'
            ? 'text-[var(--nv-studio)]'
            : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
        }`}
      >
        <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t.studio.tabAiStudio}</span>
      </button>
    </div>
  );

  const bodyContent =
    rightStudioTab === 'ai' ? (
      <div
        role="tabpanel"
        aria-labelledby="right-studio-tab-ai"
        className="nexus-scroll flex-1 overflow-y-auto p-3.5"
      >
        <AiStudioPanel
          compact
          initialTab={aiTab}
          targetNodeId={aiTargetNodeId}
          triggerTick={aiTriggerTick}
          onOpenConnectorsHub={onOpenConnectorsHub}
        />
      </div>
    ) : (
      <div role="tabpanel" aria-labelledby="right-studio-tab-inspector" className="contents">
        {inspectorBody}
      </div>
    );

  const collapsedPillLabel =
    selectedNode?.title ??
    selectedGroup?.name ??
    (selectedEdge
      ? selectedEdge.label?.trim() || t.inspector.edgeHeader
      : headerTitle);

  // Desktop: collapsible docked right Studio panel (Inspector + AI Studio)
  if (isDesktop) {
    if (desktopCollapsed) {
      return (
        <button
          type="button"
          onClick={() => {
            setDesktopCollapsed(false);
            setInspectorOpen(true);
          }}
          title={isVi ? 'Mở bảng Studio' : 'Expand studio panel'}
          aria-label={isVi ? 'Mở bảng Studio' : 'Expand studio panel'}
          className="nv-pill-dock nv-pop-in absolute right-3 top-3 z-20 inline-flex h-9 max-w-[220px] items-center gap-1.5 rounded-full px-3.5 text-xs font-medium text-[var(--nv-text)] transition hover:border-[var(--nv-accent)]"
        >
          <PanelRightOpen className="h-4 w-4 shrink-0 text-[var(--nv-accent)]" aria-hidden="true" />
          <span className="truncate">{collapsedPillLabel}</span>
        </button>
      );
    }

    return (
      <aside
        aria-label={t.inspector.panelAria}
        className="nv-studio-panel flex h-full w-80 shrink-0 flex-col border-l border-[var(--nv-chrome-border)] xl:w-[344px]"
      >
        <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            {rightStudioTab === 'ai' ? (
              <Wand2 className="h-4 w-4 shrink-0 text-[var(--nv-studio)]" aria-hidden="true" />
            ) : hasSingleTarget ? (
              <Layers className="h-4 w-4 shrink-0 text-[var(--nv-emerald)]" aria-hidden="true" />
            ) : (
              <Network className="h-4 w-4 shrink-0 text-[var(--nv-accent)]" aria-hidden="true" />
            )}
            <h2 className="font-mono-heading truncate text-[11px] font-semibold uppercase tracking-wider text-[var(--nv-text)]">
              {headerTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setDesktopCollapsed(true);
              setInspectorOpen(false);
            }}
            title={isVi ? 'Thu gọn bảng Studio' : 'Collapse studio panel'}
            aria-label={isVi ? 'Thu gọn bảng Studio' : 'Collapse studio panel'}
            className="nv-ghost-btn flex h-6 w-6 shrink-0 items-center justify-center rounded-lg"
          >
            <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        {studioTabsHeader}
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
          className="absolute inset-0 backdrop-blur-[3px]"
          aria-hidden="true"
        />
        <section
          aria-label={headerTitle}
          className="pb-safe nv-slide-up relative z-10 flex max-h-[82dvh] w-full flex-col rounded-t-3xl border-t border-[var(--nv-chrome-border)] bg-[var(--nv-surface)] shadow-[var(--nv-shadow-lg)]"
        >
          <div className="flex flex-col items-center pt-2">
            <span className="h-1 w-10 rounded-full bg-[var(--nv-border-strong)]" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-4 py-2">
            <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
              {headerTitle}
            </h2>
            <button
              type="button"
              onClick={() => setInspectorOpen(false)}
              aria-label={t.inspector.closeSheetAria}
              className="nv-ghost-btn flex h-9 w-9 items-center justify-center rounded-xl"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {studioTabsHeader}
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
        className="absolute inset-0 backdrop-blur-[3px]"
        aria-hidden="true"
      />
      <aside
        aria-label={headerTitle}
        className="nv-pop-in relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-l border-[var(--nv-chrome-border)] bg-[var(--nv-surface)] shadow-[var(--nv-shadow-lg)]"
      >
        <div className="flex items-center justify-between border-b border-[var(--nv-border)] px-4 py-2.5">
          <h2 className="font-mono-heading text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
            {headerTitle}
          </h2>
          <button
            type="button"
            onClick={() => setInspectorOpen(false)}
            aria-label={t.inspector.closeDrawerAria}
            className="nv-ghost-btn flex h-9 w-9 items-center justify-center rounded-xl"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        {studioTabsHeader}
        {bodyContent}
      </aside>
    </div>
  );
}

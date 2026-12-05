import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  GitFork,
  Link2,
  MessageCircleQuestion,
  Network,
  PlugZap,
  PlusSquare,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { loadActiveGraph } from '../../db/localDb';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { NodeData } from '../../types/graph';
import {
  AiProviderError,
  askGraphQuestion,
  discoverHiddenRelations,
  expandNodeIdeas,
  generateGraphFromText,
  getPresetForProvider,
  loadAiConnectorsState,
  type AiConnectorsState,
  type ExpandedIdeaItem,
  type GraphAnswerResult,
  type SuggestedRelation,
} from '../../utils/aiService';
import { BasicMarkdown } from '../../utils/markdown';
import { navigateToGraphNode } from '../../utils/nodeNavigation';

export type AiStudioTab = 'generate' | 'expand' | 'links' | 'ask';

interface AiStudioPanelProps {
  initialTab?: AiStudioTab;
  controlledTab?: AiStudioTab;
  onTabChange?: (tab: AiStudioTab) => void;
  hideHeaderAndTabs?: boolean;
  targetNodeId?: string | null;
  triggerTick?: number;
  connectedContextBoardIds?: string[];
  onChangeConnectedContextBoardIds?: (ids: string[]) => void;
  onOpenConnectorsHub?: () => void;
  onAfterMutate?: () => void;
  onCitationJump?: () => void;
  compact?: boolean;
}

export function AiStudioPanel({
  initialTab = 'ask',
  controlledTab,
  onTabChange,
  hideHeaderAndTabs = false,
  targetNodeId,
  triggerTick = 0,
  connectedContextBoardIds: controlledContextIds,
  onChangeConnectedContextBoardIds,
  onOpenConnectorsHub,
  onAfterMutate,
  onCitationJump,
  compact = false,
}: AiStudioPanelProps): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';
  const storedContextIds = useSettingsStore((s) => s.aiContextBoardIds);
  const setStoredContextIds = useSettingsStore((s) => s.setAiContextBoardIds);

  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const boards = useGraphStore((s) => s.boards);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);

  const importGraph = useGraphStore((s) => s.importGraph);
  const addChildNodesBulk = useGraphStore((s) => s.addChildNodesBulk);
  const addEdgesBulk = useGraphStore((s) => s.addEdgesBulk);
  const switchBoard = useGraphStore((s) => s.switchBoard);

  const [internalTab, setInternalTab] = useState<AiStudioTab>(initialTab);
  const tab = controlledTab ?? internalTab;
  const setTab = (next: AiStudioTab) => {
    if (onTabChange) onTabChange(next);
    else setInternalTab(next);
  };

  const [connectorsState, setConnectorsState] = useState<AiConnectorsState>(() =>
    loadAiConnectorsState(),
  );
  const connectedContextBoardIds = controlledContextIds ?? storedContextIds;
  const setConnectedContextBoardIds = onChangeConnectedContextBoardIds ?? setStoredContextIds;

  // Generate
  const [sourceText, setSourceText] = useState('');
  const [insertTarget, setInsertTarget] = useState<'new-board' | 'merge'>('new-board');
  const [generating, setGenerating] = useState(false);

  // Expand
  const [expandNodeId, setExpandNodeId] = useState<string>('');
  const [expandStyle, setExpandStyle] = useState<'brainstorm' | 'questions' | 'critique'>(
    'brainstorm',
  );
  const [ideas, setIdeas] = useState<ExpandedIdeaItem[]>([]);
  const [selectedIdeas, setSelectedIdeas] = useState<Set<number>>(new Set());
  const [expanding, setExpanding] = useState(false);

  // Links
  const [suggestions, setSuggestions] = useState<SuggestedRelation[]>([]);
  const [selectedLinks, setSelectedLinks] = useState<Set<number>>(new Set());
  const [scanningLinks, setScanningLinks] = useState(false);
  const [linksScanned, setLinksScanned] = useState(false);

  // Ask
  const [question, setQuestion] = useState('');
  const [answerRes, setAnswerRes] = useState<GraphAnswerResult | null>(null);
  const [asking, setAsking] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [fallbackRunner, setFallbackRunner] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    setConnectorsState(loadAiConnectorsState());
    if (triggerTick > 0) {
      if (!controlledTab) setInternalTab(initialTab);
      setError(null);
      setFallbackRunner(null);
    }
  }, [triggerTick, initialTab, controlledTab]);

  useEffect(() => {
    setLinksScanned(false);
    setSuggestions([]);
  }, [activeBoardId]);

  useEffect(() => {
    const preferred = targetNodeId || selectedNodeIds[0] || nodes[0]?.id || '';
    if (preferred) {
      setExpandNodeId(preferred);
    }
  }, [targetNodeId, selectedNodeIds, nodes]);

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const activePreset = getPresetForProvider(connectorsState.activeProvider);
  const activeCfg = connectorsState.configs[connectorsState.activeProvider];
  const otherBoards = useMemo(
    () => boards.filter((b) => b.id !== activeBoardId),
    [boards, activeBoardId],
  );

  const loadConnectedContextNodes = async (): Promise<NodeData[]> => {
    if (connectedContextBoardIds.length === 0) return [];
    const results = await Promise.all(
      connectedContextBoardIds.map((bid) => loadActiveGraph(bid)),
    );
    return results.flatMap((r) => r.nodes);
  };

  const handleGenerate = async (forceLocal = false) => {
    setError(null);
    setFallbackRunner(null);
    setGenerating(true);
    try {
      const ctxNodes = await loadConnectedContextNodes();
      const graph = await generateGraphFromText(sourceText, {
        locale,
        boardId: activeBoardId,
        contextNodes: ctxNodes,
        forceLocal,
      });
      await importGraph(
        graph,
        insertTarget,
        insertTarget === 'new-board' ? graph.nodes[0]?.title : undefined,
      );
      setSourceText('');
      onAfterMutate?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed');
      if (err instanceof AiProviderError && !forceLocal) {
        setFallbackRunner(() => () => handleGenerate(true));
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleExpand = async (forceLocal = false) => {
    const target = nodes.find((n) => n.id === expandNodeId);
    if (!target) {
      setError(isVi ? 'Chưa chọn node để mở rộng.' : 'Select a node to expand.');
      return;
    }
    setError(null);
    setFallbackRunner(null);
    setExpanding(true);
    try {
      const res = await expandNodeIdeas(target, nodes, expandStyle, locale, { forceLocal });
      setIdeas(res);
      setSelectedIdeas(new Set(res.map((_, i) => i)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Expand failed');
      if (err instanceof AiProviderError && !forceLocal) {
        setFallbackRunner(() => () => handleExpand(true));
      }
    } finally {
      setExpanding(false);
    }
  };

  const handleInsertSelectedIdeas = () => {
    const parent = nodes.find((n) => n.id === expandNodeId);
    if (!parent) return;
    const chosen = ideas.filter((_, i) => selectedIdeas.has(i));
    addChildNodesBulk(parent.id, chosen);
    setIdeas([]);
    setSelectedIdeas(new Set());
    onAfterMutate?.();
  };

  const handleScanLinks = async (forceLocal = false) => {
    setError(null);
    setFallbackRunner(null);
    setScanningLinks(true);
    try {
      const res = await discoverHiddenRelations(nodes, edges, locale, { forceLocal });
      setSuggestions(res);
      setSelectedLinks(new Set(res.map((_, i) => i)));
      setLinksScanned(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery failed');
      if (err instanceof AiProviderError && !forceLocal) {
        setFallbackRunner(() => () => handleScanLinks(true));
      }
    } finally {
      setScanningLinks(false);
    }
  };

  const handleApplyLinks = () => {
    const chosen = suggestions.filter((_, i) => selectedLinks.has(i));
    addEdgesBulk(
      chosen.map((s) => ({
        sourceId: s.sourceId,
        targetId: s.targetId,
        label: s.label,
        type: 'relation',
        direction: 'forward',
        color: '#A855F7',
      })),
    );
    setSuggestions([]);
    setSelectedLinks(new Set());
    setLinksScanned(false);
    onAfterMutate?.();
  };

  const handleAsk = async (forceLocal = false) => {
    if (!question.trim()) return;
    setError(null);
    setFallbackRunner(null);
    setAsking(true);
    try {
      const ctxNodes = await loadConnectedContextNodes();
      const res = await askGraphQuestion(question, nodes, edges, locale, ctxNodes, {
        forceLocal,
      });
      setAnswerRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Query failed');
      if (err instanceof AiProviderError && !forceLocal) {
        setFallbackRunner(() => () => handleAsk(true));
      }
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {!hideHeaderAndTabs && (
        <>
          {/* Studio Engine & Sources Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/55 px-2.5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                style={{ backgroundColor: activePreset.badgeColor }}
                className="h-2.5 w-2.5 shrink-0 rounded-full"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-[var(--nv-text)]">
                  {activePreset.name}
                </div>
                <div className="truncate font-mono text-[10px] text-[var(--nv-text-muted)]">
                  {activeCfg.model}
                </div>
              </div>
            </div>

            {onOpenConnectorsHub && (
              <button
                type="button"
                onClick={onOpenConnectorsHub}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-1 text-[11px] font-medium text-[var(--nv-text)] transition hover:border-[var(--nv-accent)] hover:text-[var(--nv-accent)]"
              >
                <PlugZap className="h-3 w-3" aria-hidden="true" />
                <span>{compact ? (isVi ? 'Kết nối' : 'Setup') : t.studio.connectorsHubBtn}</span>
              </button>
            )}
          </div>

          {/* Studio Workflow Switcher */}
          <div
            role="tablist"
            aria-label={t.studio.tabAiStudio}
            {...({ focusgroup: 'tablist nomemory' } as Record<string, string>)}
            className={`grid gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/60 p-1 ${
              compact ? 'grid-cols-2' : 'grid-cols-4'
            }`}
          >
            {(
              [
                { id: 'ask', icon: MessageCircleQuestion, label: isVi ? 'Hỏi sơ đồ' : 'Ask' },
                { id: 'expand', icon: GitFork, label: isVi ? 'Mở rộng' : 'Expand' },
                { id: 'generate', icon: Sparkles, label: isVi ? 'Tạo nhánh' : 'Generate' },
                { id: 'links', icon: Link2, label: isVi ? 'Tìm nối' : 'Links' },
              ] as const
            ).map(({ id, icon: Icon, label }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                      : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* NotebookLM Grounded Extra Board Sources */}
      {otherBoards.length > 0 && (tab === 'ask' || tab === 'generate') && (
        <div className="space-y-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--nv-text-muted)]">
            <Network className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
            <span>{isVi ? 'Nguồn tham chiếu bổ sung:' : 'Extra board sources:'}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {otherBoards.slice(0, 6).map((b) => {
              const checked = connectedContextBoardIds.includes(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() =>
                    setConnectedContextBoardIds(
                      checked
                        ? connectedContextBoardIds.filter((id) => id !== b.id)
                        : [...connectedContextBoardIds, b.id],
                    )
                  }
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] transition ${
                    checked
                      ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] font-semibold text-[var(--nv-pressed-text)]'
                      : 'border-[var(--nv-border)] bg-[var(--nv-muted)]/50 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                  }`}
                >
                  <span style={{ backgroundColor: b.color }} className="h-1.5 w-1.5 rounded-full" />
                  <span className="max-w-[110px] truncate">{b.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Ask Graph */}
      {tab === 'ask' && (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleAsk();
              }}
              placeholder={
                isVi
                  ? 'Hỏi về các nhánh & ghi chú trong sơ đồ...'
                  : 'Ask anything about your knowledge graph...'
              }
              className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
            />
            <button
              type="button"
              disabled={asking || !question.trim()}
              onClick={() => void handleAsk()}
              className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[var(--nv-accent)] px-3 py-2 text-xs font-semibold text-white transition hover:brightness-105 disabled:opacity-40"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{asking ? '...' : isVi ? 'Hỏi' : 'Ask'}</span>
            </button>
          </div>

          {answerRes && (
            <div className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/65 p-3">
              <BasicMarkdown content={answerRes.answer} />
              {((answerRes.citedNodeIds && answerRes.citedNodeIds.length > 0) ||
                (answerRes.externalCitations && answerRes.externalCitations.length > 0)) && (
                <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--nv-border)] pt-2">
                  <span className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                    {isVi ? 'Trích dẫn:' : 'Citations:'}
                  </span>
                  {answerRes.citedNodeIds.map((nid) => {
                    const n = nodeById.get(nid);
                    if (!n) return null;
                    return (
                      <button
                        key={nid}
                        type="button"
                        onClick={() => {
                          navigateToGraphNode(nid, true);
                          onCitationJump?.();
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--nv-accent)] transition hover:border-[var(--nv-accent)]"
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: n.color }}
                        />
                        <span className="max-w-[140px] truncate">{n.title}</span>
                      </button>
                    );
                  })}
                  {(answerRes.externalCitations ?? []).map((cit) => (
                    <button
                      key={`${cit.boardId}-${cit.id}`}
                      type="button"
                      onClick={() => {
                        void switchBoard(cit.boardId).then(() => {
                          navigateToGraphNode(cit.id, true);
                          onCitationJump?.();
                        });
                      }}
                      className="inline-flex items-center gap-1 rounded-full border border-indigo-500/35 bg-indigo-500/12 px-2 py-0.5 text-[11px] font-medium text-indigo-400 transition hover:bg-indigo-500/20"
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: cit.color }}
                      />
                      <span className="max-w-[140px] truncate">↗ {cit.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Expand Node */}
      {tab === 'expand' && (
        <div className="space-y-3">
          {nodes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[var(--nv-border)] p-4 text-center text-xs text-[var(--nv-text-muted)]">
              {isVi
                ? 'Bảng hiện tại chưa có node nào. Hãy tạo ít nhất 1 node trước khi mở rộng ý tưởng.'
                : 'This board has no nodes yet. Add at least one node first.'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2">
                <select
                  value={expandNodeId}
                  onChange={(e) => setExpandNodeId(e.target.value)}
                  className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)]"
                >
                  {nodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.icon ? `${n.icon} ` : ''}
                      {n.title}
                    </option>
                  ))}
                </select>

                <select
                  value={expandStyle}
                  onChange={(e) =>
                    setExpandStyle(e.target.value as 'brainstorm' | 'questions' | 'critique')
                  }
                  className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)]"
                >
                  <option value="brainstorm">
                    {isVi ? 'Mở rộng ý tưởng (Brainstorm)' : 'Brainstorm sub-topics'}
                  </option>
                  <option value="questions">
                    {isVi ? 'Đặt câu hỏi gợi mở (Why/How)' : 'Socratic questions'}
                  </option>
                  <option value="critique">
                    {isVi ? 'Phản biện & Rủi ro' : "Devil's advocate & risks"}
                  </option>
                </select>
              </div>

              <button
                type="button"
                disabled={expanding || !expandNodeId}
                onClick={() => void handleExpand()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-purple-700 disabled:opacity-40"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                {expanding
                  ? isVi
                    ? 'Đang gợi ý...'
                    : 'Thinking...'
                  : isVi
                    ? `Gợi ý nhánh con (${activePreset.name})`
                    : `Suggest via ${activePreset.name}`}
              </button>
            </>
          )}

          {ideas.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/65 p-2.5">
              {ideas.map((idea, idx) => {
                const checked = selectedIdeas.has(idx);
                return (
                  <label
                    key={idx}
                    className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedIdeas);
                        if (checked) next.delete(idx);
                        else next.add(idx);
                        setSelectedIdeas(next);
                      }}
                      className="mt-0.5 accent-purple-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--nv-text)]">{idea.title}</p>
                      {idea.description && (
                        <p className="mt-0.5 text-[11px] text-[var(--nv-text-muted)]">
                          {idea.description}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })}
              <button
                type="button"
                disabled={selectedIdeas.size === 0}
                onClick={handleInsertSelectedIdeas}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {isVi
                  ? `Thêm ${selectedIdeas.size} nhánh vào sơ đồ`
                  : `Add ${selectedIdeas.size} child nodes`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Text -> Graph */}
      {tab === 'generate' && (
        <div className="space-y-3">
          <p className="text-[11px] leading-relaxed text-[var(--nv-text-muted)]">
            {isVi
              ? `Dán ghi chú, dàn ý Markdown hoặc văn bản — ${activePreset.name} sẽ bóc tách thành sơ đồ.`
              : `Paste notes, Markdown outlines, or text — ${activePreset.name} structures them into a graph.`}
          </p>
          <textarea
            rows={compact ? 5 : 6}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder={
              isVi
                ? 'Ví dụ: Dán tóm tắt bài học, biên bản cuộc họp, hoặc dàn ý # Chủ đề...'
                : 'Example: Paste lecture notes, meeting summary, or Markdown outline...'
            }
            className="nexus-scroll w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 text-xs leading-relaxed text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3 text-[11px] text-[var(--nv-text)]">
              <label className="inline-flex cursor-pointer items-center gap-1 font-medium">
                <input
                  type="radio"
                  name="ai-studio-insert"
                  checked={insertTarget === 'new-board'}
                  onChange={() => setInsertTarget('new-board')}
                />
                <PlusSquare className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
                {isVi ? 'Bảng mới' : 'New board'}
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1">
                <input
                  type="radio"
                  name="ai-studio-insert"
                  checked={insertTarget === 'merge'}
                  onChange={() => setInsertTarget('merge')}
                />
                {isVi ? 'Gộp hiện tại' : 'Merge'}
              </label>
            </div>

            <button
              type="button"
              disabled={generating || !sourceText.trim()}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-105 disabled:opacity-40"
            >
              <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
              {generating
                ? isVi
                  ? 'Đang phân tích...'
                  : 'Generating...'
                : isVi
                  ? 'Tạo Mindmap'
                  : 'Generate Graph'}
            </button>
          </div>
        </div>
      )}

      {/* Find Hidden Links */}
      {tab === 'links' && (
        <div className="space-y-3">
          <p className="text-[11px] leading-relaxed text-[var(--nv-text-muted)]">
            {isVi
              ? 'Quét toàn bộ node để phát hiện mối liên hệ ẩn qua ngữ nghĩa, từ khóa hoặc #tags.'
              : 'Scan the graph to uncover latent connections between unconnected nodes.'}
          </p>
          <button
            type="button"
            disabled={scanningLinks || nodes.length < 2}
            onClick={() => void handleScanLinks()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--nv-accent)] px-4 py-2 text-xs font-semibold text-white transition hover:brightness-105 disabled:opacity-40"
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            {scanningLinks
              ? isVi
                ? 'Đang quét...'
                : 'Scanning...'
              : isVi
                ? 'Tìm mối liên hệ ẩn'
                : 'Discover Connections'}
          </button>

          {linksScanned && suggestions.length === 0 && !scanningLinks && (
            <p className="rounded-xl border border-dashed border-[var(--nv-border)] p-3 text-center text-xs text-[var(--nv-text-muted)]">
              {isVi
                ? 'Không phát hiện thêm mối liên hệ ẩn nào giữa các node hiện có.'
                : 'No new hidden connections discovered among current nodes.'}
            </p>
          )}

          {suggestions.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/65 p-2.5">
              {suggestions.map((s, idx) => {
                const checked = selectedLinks.has(idx);
                const srcTitle = nodeById.get(s.sourceId)?.title ?? s.sourceId;
                const tgtTitle = nodeById.get(s.targetId)?.title ?? s.targetId;
                return (
                  <label
                    key={idx}
                    className="flex cursor-pointer items-start gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2 text-xs"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => {
                        const next = new Set(selectedLinks);
                        if (checked) next.delete(idx);
                        else next.add(idx);
                        setSelectedLinks(next);
                      }}
                      className="mt-0.5 accent-blue-600"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[var(--nv-text)]">
                        {srcTitle}{' '}
                        <span className="text-[var(--nv-studio)]">──({s.label})→</span> {tgtTitle}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--nv-text-muted)]">{s.reason}</p>
                    </div>
                  </label>
                );
              })}
              <button
                type="button"
                disabled={selectedLinks.size === 0}
                onClick={handleApplyLinks}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
              >
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                {isVi ? `Nối ${selectedLinks.size} liên kết` : `Add ${selectedLinks.size} links`}
              </button>
            </div>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="space-y-2 rounded-xl border border-rose-500/35 bg-rose-500/12 px-3 py-2.5 text-xs text-rose-500">
          <p className="leading-relaxed">{error}</p>
          {(fallbackRunner || onOpenConnectorsHub) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {fallbackRunner && (
                <button
                  type="button"
                  onClick={() => void fallbackRunner()}
                  className="rounded-lg bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--nv-emerald)] shadow-sm transition hover:bg-[var(--nv-hover)]"
                >
                  {isVi ? 'Dùng NodeVerse AI' : 'Use NodeVerse AI'}
                </button>
              )}
              {onOpenConnectorsHub && (
                <button
                  type="button"
                  onClick={onOpenConnectorsHub}
                  className="rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
                >
                  {isVi ? 'Cài đặt kết nối' : 'Connector Setup'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

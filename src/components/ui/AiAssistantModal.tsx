import React, { useEffect, useState } from 'react';
import {
  Check,
  GitFork,
  Link2,
  MessageCircleQuestion,
  PlusSquare,
  Send,
  Settings2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
  askGraphQuestion,
  discoverHiddenRelations,
  expandNodeIdeas,
  generateGraphFromText,
  loadAiConfig,
  saveAiConfig,
  type AiConfig,
  type AiProviderMode,
  type ExpandedIdeaItem,
  type GraphAnswerResult,
  type SuggestedRelation,
} from '../../utils/aiService';
import { BasicMarkdown } from '../../utils/markdown';
import { NativeModal } from './NativeModal';

export type AiModalTab = 'generate' | 'expand' | 'links' | 'ask';

interface AiAssistantModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: AiModalTab;
  targetNodeId?: string | null;
}

export function AiAssistantModal({
  open,
  onClose,
  initialTab = 'generate',
  targetNodeId,
}: AiAssistantModalProps): React.ReactElement {
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';

  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const viewMode = useGraphStore((s) => s.viewMode);

  const importGraph = useGraphStore((s) => s.importGraph);
  const addNode = useGraphStore((s) => s.addNode);
  const addEdge = useGraphStore((s) => s.addEdge);
  const addEdgesBulk = useGraphStore((s) => s.addEdgesBulk);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const focusNodeIn3D = useGraphStore((s) => s.focusNodeIn3D);

  const [tab, setTab] = useState<AiModalTab>(initialTab);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());

  // Tab 1: Text -> Graph
  const [sourceText, setSourceText] = useState('');
  const [insertTarget, setInsertTarget] = useState<'new-board' | 'merge'>('new-board');
  const [generating, setGenerating] = useState(false);

  // Tab 2: Expand Node
  const [expandNodeId, setExpandNodeId] = useState<string>('');
  const [expandStyle, setExpandStyle] = useState<'brainstorm' | 'questions' | 'critique'>('brainstorm');
  const [ideas, setIdeas] = useState<ExpandedIdeaItem[]>([]);
  const [selectedIdeas, setSelectedIdeas] = useState<Set<number>>(new Set());
  const [expanding, setExpanding] = useState(false);

  // Tab 3: Find Hidden Links
  const [suggestions, setSuggestions] = useState<SuggestedRelation[]>([]);
  const [selectedLinks, setSelectedLinks] = useState<Set<number>>(new Set());
  const [scanningLinks, setScanningLinks] = useState(false);

  // Tab 4: Ask Graph
  const [question, setQuestion] = useState('');
  const [answerRes, setAnswerRes] = useState<GraphAnswerResult | null>(null);
  const [asking, setAsking] = useState(false);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    const preferredNode = targetNodeId || selectedNodeIds[0] || nodes[0]?.id || '';
    setExpandNodeId(preferredNode);
  }, [open, initialTab, targetNodeId, selectedNodeIds, nodes]);

  const handleSaveConfig = (patch: Partial<AiConfig>) => {
    const next = { ...aiConfig, ...patch };
    setAiConfig(next);
    saveAiConfig(next);
  };

  const handleGenerate = async () => {
    setError(null);
    setGenerating(true);
    try {
      const graph = await generateGraphFromText(sourceText, {
        locale,
        boardId: activeBoardId,
      });
      await importGraph(
        graph,
        insertTarget,
        insertTarget === 'new-board' ? graph.nodes[0]?.title : undefined,
      );
      setSourceText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleExpand = async () => {
    const target = nodes.find((n) => n.id === expandNodeId);
    if (!target) {
      setError(isVi ? 'Chưa chọn node để mở rộng.' : 'Select a node to expand.');
      return;
    }
    setError(null);
    setExpanding(true);
    try {
      const res = await expandNodeIdeas(target, nodes, expandStyle, locale);
      setIdeas(res);
      setSelectedIdeas(new Set(res.map((_, i) => i)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Expand failed');
    } finally {
      setExpanding(false);
    }
  };

  const handleInsertSelectedIdeas = () => {
    const parent = nodes.find((n) => n.id === expandNodeId);
    if (!parent) return;
    const chosen = ideas.filter((_, i) => selectedIdeas.has(i));
    chosen.forEach((idea, idx) => {
      const offsetY = (idx - (chosen.length - 1) / 2) * 110;
      const created = addNode(
        {
          x: parent.position2D.x + 290,
          y: parent.position2D.y + offsetY,
        },
        {
          title: idea.title,
          description: idea.description,
          tags: idea.tags,
          color: parent.color,
          groupId: parent.groupId ?? null,
        },
      );
      addEdge(parent.id, created.id, {
        type: 'hierarchy',
        direction: 'forward',
        color: parent.color,
      });
    });
    onClose();
  };

  const handleScanLinks = async () => {
    setError(null);
    setScanningLinks(true);
    try {
      const res = await discoverHiddenRelations(nodes, edges, locale);
      setSuggestions(res);
      setSelectedLinks(new Set(res.map((_, i) => i)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery failed');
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
    onClose();
  };

  const handleAsk = async () => {
    if (!question.trim()) return;
    setError(null);
    setAsking(true);
    try {
      const res = await askGraphQuestion(question, nodes, edges, locale);
      setAnswerRes(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Query failed');
    } finally {
      setAsking(false);
    }
  };

  const nodeById = new Map(nodes.map((n) => [n.id, n]));

  return (
    <NativeModal
      open={open}
      onClose={onClose}
      title={isVi ? 'Trợ lý Tư duy AI (BYOK & Local)' : 'AI Thinking Assistant (BYOK & Local)'}
      maxWidthClass="nv-modal-lg"
    >
      <div className="space-y-4">
        {/* Top bar: tabs + engine toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-1">
            {(
              [
                { id: 'generate', icon: Sparkles, label: isVi ? 'Văn bản → Sơ đồ' : 'Text → Graph' },
                { id: 'expand', icon: GitFork, label: isVi ? 'Mở rộng Node' : 'Expand Node' },
                { id: 'links', icon: Link2, label: isVi ? 'Tìm liên kết' : 'Find Links' },
                { id: 'ask', icon: MessageCircleQuestion, label: isVi ? 'Hỏi Đồ thị' : 'Ask Graph' },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  tab === id
                    ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                    : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
          >
            <Settings2 className="h-3.5 w-3.5 text-purple-400" />
            <span className="uppercase">{aiConfig.provider}</span>
          </button>
        </div>

        {/* Collapsible AI Engine Settings */}
        {settingsOpen && (
          <div className="space-y-2.5 rounded-2xl border border-purple-500/30 bg-purple-500/5 p-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[var(--nv-text)]">
                {isVi ? 'Bộ máy AI:' : 'AI Engine:'}
              </span>
              {(
                [
                  { id: 'local', label: isVi ? 'Local (Miễn phí, Offline)' : 'Local (Free, Offline)' },
                  { id: 'gemini', label: 'Google Gemini (BYOK)' },
                  { id: 'openai', label: 'OpenAI / Ollama (BYOK)' },
                ] as Array<{ id: AiProviderMode; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSaveConfig({ provider: opt.id })}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium ${
                    aiConfig.provider === opt.id
                      ? 'border-purple-500 bg-purple-500/20 text-purple-300'
                      : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {aiConfig.provider !== 'local' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--nv-text-muted)]">
                    API Key {aiConfig.provider === 'openai' ? '(Optional for Ollama)' : ''}
                  </label>
                  <input
                    type="password"
                    value={aiConfig.apiKey}
                    onChange={(e) => handleSaveConfig({ apiKey: e.target.value })}
                    placeholder="AIza... / sk-..."
                    className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs text-[var(--nv-text)]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--nv-text-muted)]">Model</label>
                  <input
                    type="text"
                    value={aiConfig.model}
                    onChange={(e) => handleSaveConfig({ model: e.target.value })}
                    placeholder={aiConfig.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
                    className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs text-[var(--nv-text)]"
                  />
                </div>
                {aiConfig.provider === 'openai' && (
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] text-[var(--nv-text-muted)]">
                      Base URL (Ollama: http://localhost:11434/v1)
                    </label>
                    <input
                      type="url"
                      value={aiConfig.baseUrl}
                      onChange={(e) => handleSaveConfig({ baseUrl: e.target.value })}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs text-[var(--nv-text)]"
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 1: Text -> Graph */}
        {tab === 'generate' && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--nv-text-muted)]">
              {isVi
                ? 'Dán ghi chú, dàn ý Markdown hoặc đoạn văn bản bất kỳ — AI sẽ bóc tách thành sơ đồ 2D & 3D.'
                : 'Paste notes, Markdown outlines, or articles — AI structures them into a 2D & 3D graph.'}
            </p>
            <textarea
              rows={6}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              placeholder={
                isVi
                  ? 'Ví dụ: Dán tóm tắt bài học, biên bản cuộc họp, hoặc dàn ý # Chủ đề / - Ý nhỏ...'
                  : 'Example: Paste lecture notes, meeting summary, or Markdown outline...'
              }
              className="nexus-scroll w-full rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-3 text-xs leading-relaxed text-[var(--nv-text)] focus:border-purple-500 focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs text-[var(--nv-text)]">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input
                    type="radio"
                    name="ai-insert"
                    checked={insertTarget === 'new-board'}
                    onChange={() => setInsertTarget('new-board')}
                  />
                  <PlusSquare className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
                  {isVi ? 'Tạo bảng mới' : 'New board'}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5">
                  <input
                    type="radio"
                    name="ai-insert"
                    checked={insertTarget === 'merge'}
                    onChange={() => setInsertTarget('merge')}
                  />
                  {isVi ? 'Gộp vào bảng hiện tại' : 'Merge into current'}
                </label>
              </div>

              <button
                type="button"
                disabled={generating || !sourceText.trim()}
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-500 to-sky-500 px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:opacity-95 disabled:opacity-40"
              >
                <Wand2 className="h-3.5 w-3.5" />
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

        {/* TAB 2: Expand Node */}
        {tab === 'expand' && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                <option value="brainstorm">{isVi ? 'Mở rộng ý tưởng (Brainstorm)' : 'Brainstorm sub-topics'}</option>
                <option value="questions">{isVi ? 'Đặt câu hỏi gợi mở (Why/How)' : 'Socratic questions'}</option>
                <option value="critique">{isVi ? 'Phản biện & Rủi ro' : "Devil's advocate & risks"}</option>
              </select>
            </div>

            <button
              type="button"
              disabled={expanding || !expandNodeId}
              onClick={() => void handleExpand()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-purple-500 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-600 disabled:opacity-40"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {expanding ? (isVi ? 'Đang gợi ý...' : 'Thinking...') : isVi ? 'Gợi ý nhánh con' : 'Suggest sub-nodes'}
            </button>

            {ideas.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3">
                {ideas.map((idea, idx) => {
                  const checked = selectedIdeas.has(idx);
                  return (
                    <label
                      key={idx}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 text-xs"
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
                        className="mt-0.5 accent-purple-500"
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  {isVi ? `Thêm ${selectedIdeas.size} nhánh vào sơ đồ` : `Add ${selectedIdeas.size} child nodes`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Find Hidden Links */}
        {tab === 'links' && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--nv-text-muted)]">
              {isVi
                ? 'Quét toàn bộ node để phát hiện mối liên hệ ẩn (qua ngữ nghĩa, từ khóa hoặc #tags) chưa được nối dây.'
                : 'Scan the graph to uncover latent connections between unconnected nodes.'}
            </p>
            <button
              type="button"
              disabled={scanningLinks || nodes.length < 2}
              onClick={() => void handleScanLinks()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40"
            >
              <Link2 className="h-3.5 w-3.5" />
              {scanningLinks ? (isVi ? 'Đang quét...' : 'Scanning...') : isVi ? 'Tìm mối liên hệ ẩn' : 'Discover Connections'}
            </button>

            {suggestions.length > 0 && (
              <div className="space-y-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3">
                {suggestions.map((s, idx) => {
                  const checked = selectedLinks.has(idx);
                  const srcTitle = nodeById.get(s.sourceId)?.title ?? s.sourceId;
                  const tgtTitle = nodeById.get(s.targetId)?.title ?? s.targetId;
                  return (
                    <label
                      key={idx}
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 text-xs"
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
                        className="mt-0.5 accent-sky-500"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[var(--nv-text)]">
                          {srcTitle} <span className="text-purple-400">──({s.label})→</span> {tgtTitle}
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
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  {isVi ? `Nối ${selectedLinks.size} liên kết` : `Add ${selectedLinks.size} links`}
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 4: Ask Graph */}
        {tab === 'ask' && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleAsk();
                }}
                placeholder={
                  isVi
                    ? 'Hỏi bất kỳ điều gì về các node trong bản đồ...'
                    : 'Ask anything about your knowledge graph...'
                }
                className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
              <button
                type="button"
                disabled={asking || !question.trim()}
                onClick={() => void handleAsk()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-600 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                {asking ? '...' : isVi ? 'Hỏi' : 'Ask'}
              </button>
            </div>

            {answerRes && (
              <div className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5">
                <BasicMarkdown content={answerRes.answer} />
                {answerRes.citedNodeIds.length > 0 && (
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
                            if (viewMode === '3d') focusNodeIn3D(nid);
                            else selectSingleNode(nid, true);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--nv-accent)] hover:border-[var(--nv-accent)]"
                        >
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: n.color }} />
                          {n.title}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs text-rose-500">
            {error}
          </p>
        )}
      </div>
    </NativeModal>
  );
}

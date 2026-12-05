import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileUp,
  GitFork,
  GitMerge,
  Link2,
  MessageCircleQuestion,
  Network,
  PlugZap,
  PlusSquare,
  RefreshCw,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { loadActiveGraph } from '../../db/localDb';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
  AI_PROVIDER_PRESETS,
  buildAntigravityPromptBridge,
  buildNotebookLmSourcePack,
  fetchProviderModels,
  getPresetForProvider,
  loadAiConnectorsState,
  parseExternalBridgeOutput,
  setActiveAiProvider,
  testProviderConnection,
  updateProviderConfig,
  type AiConnectorsState,
  type AiProviderMode,
  type DiscoveredModelInfo,
} from '../../utils/aiService';
import {
  downloadGraphFreeMind,
  downloadGraphOpml,
  parseNotebookLmToGraph,
} from '../../utils/mindmapConnectors';
import { MAX_IMPORT_BYTES } from '../../utils/validation';
import { AiStudioPanel, type AiStudioTab } from './AiStudioPanel';
import { NativeModal } from './NativeModal';

export type AiModalTab = 'connectors' | 'generate' | 'expand' | 'links' | 'ask';
type ConnectorPanelId = Exclude<AiProviderMode, 'openai'> | 'mindmap';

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
  const groups = useGraphStore((s) => s.groups);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);

  const importGraph = useGraphStore((s) => s.importGraph);
  const addNode = useGraphStore((s) => s.addNode);

  const activeBoard = boards.find((b) => b.id === activeBoardId);

  const [tab, setTab] = useState<AiModalTab>(initialTab);
  const [studioTriggerTick, setStudioTriggerTick] = useState(0);
  const [connectorsState, setConnectorsState] = useState<AiConnectorsState>(() =>
    loadAiConnectorsState(),
  );
  const [selectedConnector, setSelectedConnector] = useState<ConnectorPanelId>(() =>
    loadAiConnectorsState().activeProvider,
  );
  const [showKey, setShowKey] = useState(false);
  const [discoveredModels, setDiscoveredModels] = useState<
    Partial<Record<Exclude<AiProviderMode, 'openai'>, DiscoveredModelInfo[]>>
  >({});
  const [loadingModels, setLoadingModels] = useState(false);
  const [testingConn, setTestingConn] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);

  // Antigravity & NotebookLM bridge state
  const [agTask, setAgTask] = useState<'expand' | 'analyze' | 'restructure'>('expand');
  const [agResponseText, setAgResponseText] = useState('');
  const [nlmInputText, setNlmInputText] = useState('');
  const [bridgeInsertMode, setBridgeInsertMode] = useState<'new-board' | 'merge'>('new-board');

  // Mindmap Connector state
  const [targetPortalBoardId, setTargetPortalBoardId] = useState<string>('');
  const [externalMindmapText, setExternalMindmapText] = useState('');
  const connectedContextBoardIds = useSettingsStore((s) => s.aiContextBoardIds);
  const setConnectedContextBoardIds = useSettingsStore((s) => s.setAiContextBoardIds);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setStudioTriggerTick((v) => v + 1);
    setError(null);
    setConnectorsState(loadAiConnectorsState());
    const otherBoard = boards.find((b) => b.id !== activeBoardId);
    setTargetPortalBoardId(otherBoard?.id ?? '');
  }, [open, initialTab, boards, activeBoardId]);

  const flashCopied = (key: string) => {
    setCopiedMsg(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedMsg(null), 1800);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      flashCopied(key);
    } catch {
      setError(isVi ? 'Không thể truy cập clipboard.' : 'Clipboard access failed.');
    }
  };

  const handlePatchProvider = (
    provider: Exclude<AiProviderMode, 'openai'>,
    patch: Partial<AiConnectorsState['configs']['claude']>,
  ) => {
    const next = updateProviderConfig(provider, patch);
    setConnectorsState(next);
  };

  const handleActivateProvider = (provider: Exclude<AiProviderMode, 'openai'>) => {
    const next = setActiveAiProvider(provider);
    setConnectorsState(next);
  };

  const handleDiscoverModels = async (provider: Exclude<AiProviderMode, 'openai'>) => {
    setError(null);
    setLoadingModels(true);
    try {
      const cfg = connectorsState.configs[provider];
      const res = await fetchProviderModels(provider, cfg);
      if (res.ok) {
        setDiscoveredModels((prev) => ({ ...prev, [provider]: res.models }));
        const next = updateProviderConfig(provider, {
          customModels: res.models.map((m) => m.id),
          lastTestedAt: Date.now(),
          lastTestOk: true,
          lastTestMessage: isVi
            ? `Tìm thấy ${res.models.length} model`
            : `Found ${res.models.length} models`,
          model: cfg.model || res.models[0]?.id || getPresetForProvider(provider).defaultModel,
        });
        setConnectorsState(next);
      } else {
        setError(res.error || 'Failed to fetch models');
      }
    } finally {
      setLoadingModels(false);
    }
  };

  const handleTestConnection = async (provider: Exclude<AiProviderMode, 'openai'>) => {
    setError(null);
    setTestingConn(true);
    try {
      const cfg = connectorsState.configs[provider];
      const res = await testProviderConnection(provider, cfg);
      if (res.models) {
        setDiscoveredModels((prev) => ({ ...prev, [provider]: res.models }));
      }
      const next = updateProviderConfig(provider, {
        lastTestedAt: Date.now(),
        lastTestOk: res.ok,
        lastTestMessage: res.message,
      });
      setConnectorsState(next);
    } finally {
      setTestingConn(false);
    }
  };

  const handleImportBridgePayload = async (raw: string, mode: 'new-board' | 'merge') => {
    setError(null);
    const parsed = parseExternalBridgeOutput(raw, activeBoardId);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    await importGraph(
      parsed.payload,
      mode,
      mode === 'new-board' ? parsed.payload.nodes[0]?.title : undefined,
    );
    onClose();
  };

  const handleImportNotebookLm = async () => {
    setError(null);
    const parsed = parseNotebookLmToGraph(nlmInputText, activeBoardId);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    await importGraph(
      parsed.payload,
      bridgeInsertMode,
      bridgeInsertMode === 'new-board' ? parsed.payload.nodes[0]?.title : undefined,
    );
    setNlmInputText('');
    onClose();
  };

  const handleInsertPortalNode = () => {
    const target = boards.find((b) => b.id === targetPortalBoardId);
    if (!target) return;
    addNode(
      { x: 160 + (nodes.length % 4) * 180, y: 160 + Math.floor(nodes.length / 4) * 120 },
      {
        title: target.name,
        description: isVi
          ? `Cổng liên kết trực tiếp tới bảng **${target.name}**`
          : `Direct Mindmap Portal to **${target.name}**`,
        color: target.color,
        icon: target.icon || '🧭',
        tags: ['mindmap-link'],
        linkedBoardId: target.id,
      },
    );
    onClose();
  };

  const handleMergeBoardIntoCurrent = async () => {
    const target = boards.find((b) => b.id === targetPortalBoardId);
    if (!target) return;
    const loaded = await loadActiveGraph(target.id);
    await importGraph(loaded, 'merge');
    onClose();
  };

  const handleExternalMindmapFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      setError(
        isVi
          ? 'Tệp vượt quá giới hạn dung lượng 5 MB.'
          : 'File exceeds the 5 MB import size limit.',
      );
      return;
    }
    const text = await file.text();
    setExternalMindmapText(text);
    setError(null);
  };

  const activePreset = getPresetForProvider(connectorsState.activeProvider);
  const activeCfg = connectorsState.configs[connectorsState.activeProvider];
  const otherBoards = boards.filter((b) => b.id !== activeBoardId);

  const selectedAiPreset =
    selectedConnector !== 'mindmap' ? getPresetForProvider(selectedConnector) : null;
  const selectedAiCfg =
    selectedConnector !== 'mindmap' ? connectorsState.configs[selectedConnector] : null;
  const selectedModelList =
    selectedConnector !== 'mindmap'
      ? Array.from(
          new Set([
            ...(discoveredModels[selectedConnector]?.map((m) => m.id) ?? []),
            ...(selectedAiCfg?.customModels ?? []),
            ...(selectedAiPreset?.suggestedModels ?? []),
          ]),
        )
      : [];

  return (
    <NativeModal
      open={open}
      onClose={onClose}
      title={isVi ? 'Trung tâm AI & Kết nối Mindmap' : 'AI & Mindmap Connectors Hub'}
      maxWidthClass="nv-modal-xl"
    >
      <div className="space-y-4">
        {/* Top bar: tabs + active engine pill */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-1">
            {(
              [
                { id: 'connectors', icon: PlugZap, label: isVi ? `Kết nối (${AI_PROVIDER_PRESETS.length + 1})` : `Connectors (${AI_PROVIDER_PRESETS.length + 1})` },
                { id: 'generate', icon: Sparkles, label: isVi ? 'Văn bản → Sơ đồ' : 'Text → Graph' },
                { id: 'expand', icon: GitFork, label: isVi ? 'Mở rộng Node' : 'Expand Node' },
                { id: 'links', icon: Link2, label: isVi ? 'Tìm liên kết' : 'Find Links' },
                { id: 'ask', icon: MessageCircleQuestion, label: isVi ? 'Hỏi Đồ thị' : 'Ask Graph' },
              ] as const
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  if (id !== 'connectors') {
                    setStudioTriggerTick((v) => v + 1);
                  }
                }}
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
            onClick={() => {
              setSelectedConnector(connectorsState.activeProvider);
              setTab('connectors');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--nv-text)] hover:border-[var(--nv-accent)]"
          >
            <span
              style={{ backgroundColor: activePreset.badgeColor }}
              className="h-2 w-2 rounded-full"
            />
            <span className="font-semibold">{activePreset.name}</span>
            <span className="hidden max-w-[130px] truncate font-mono text-[10px] text-[var(--nv-text-muted)] sm:inline">
              {activeCfg.model}
            </span>
          </button>
        </div>

        {/* TAB 0: 10 AI CONNECTORS + MINDMAP CONNECTOR */}
        {tab === 'connectors' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/8 px-3.5 py-2 text-[11px] leading-relaxed text-[var(--nv-text-muted)]">
              <Bot className="mt-0.5 h-4 w-4 shrink-0 text-[var(--nv-emerald)]" aria-hidden="true" />
              <span>
                {isVi
                  ? 'Sẵn sàng sử dụng ngay với Trợ lý tích hợp. Bạn cũng có thể kết nối API key riêng (Claude, ChatGPT, Gemini...) hoặc dùng cầu nối nhanh với Antigravity và NotebookLM.'
                  : 'Ready to use right away with the built-in assistant. You can also connect your own API key (Claude, ChatGPT, Gemini, etc.) or use quick bridges with Antigravity and NotebookLM.'}
              </span>
            </div>

            {/* 10 AI provider cards in balanced 5x2 grid */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {AI_PROVIDER_PRESETS.map((preset) => {
                const cfg = connectorsState.configs[preset.id];
                const isSelected = selectedConnector === preset.id;
                const isActive = connectorsState.activeProvider === preset.id;
                const isConfigured =
                  !preset.requiresApiKey || Boolean(cfg.apiKey.trim()) || Boolean(cfg.lastTestOk);

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setSelectedConnector(preset.id);
                      setShowKey(false);
                      setError(null);
                    }}
                    className={`relative flex flex-col items-start gap-1 rounded-2xl border p-2.5 text-left transition ${
                      isSelected
                        ? 'border-[var(--nv-accent)] bg-sky-500/10 shadow-sm'
                        : 'border-[var(--nv-border)] bg-[var(--nv-surface)] hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span
                        style={{ backgroundColor: preset.badgeColor }}
                        className="h-2.5 w-2.5 rounded-full"
                      />
                      {isActive ? (
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-500">
                          Active
                        </span>
                      ) : preset.isBridgeOnly ? (
                        <span className="rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[9px] font-semibold text-[var(--nv-emerald)]">
                          Bridge
                        </span>
                      ) : cfg.lastTestOk ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                      ) : isConfigured && preset.requiresApiKey ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-sky-400" />
                      ) : null}
                    </div>
                    <span className="text-xs font-bold text-[var(--nv-text)]">{preset.name}</span>
                    <span className="text-[10px] text-[var(--nv-text-muted)]">{preset.vendor}</span>
                  </button>
                );
              })}
            </div>

            {/* 11th Card: Mindmap Connector */}
            <button
              type="button"
              onClick={() => {
                setSelectedConnector('mindmap');
                setShowKey(false);
                setError(null);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                selectedConnector === 'mindmap'
                  ? 'border-emerald-500 bg-emerald-500/10 shadow-sm'
                  : 'border-[var(--nv-border)] bg-[var(--nv-surface)] hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Network className="h-4 w-4 shrink-0 text-emerald-500" />
                <div>
                  <span className="text-xs font-bold text-[var(--nv-text)]">
                    {isVi ? 'Kết nối Mindmap (Portal / OPML / FreeMind .mm / Mermaid)' : 'Mindmap Connector (Portal / OPML / FreeMind .mm / Mermaid)'}
                  </span>
                  <p className="text-[10px] text-[var(--nv-text-muted)]">
                    {isVi
                      ? 'Liên kết chéo giữa các bảng NodeVerse và trao đổi dữ liệu với XMind, MindNode, FreeMind'
                      : 'Link boards via Portal nodes and exchange OPML / FreeMind / Mermaid maps'}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-500">
                {boards.length} {isVi ? 'bảng' : 'boards'}
              </span>
            </button>

            {/* Detail Config Panel for selected AI / Bridge */}
            {selectedConnector !== 'mindmap' && selectedAiPreset && selectedAiCfg && (
              <div className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/70 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        style={{ backgroundColor: selectedAiPreset.badgeColor }}
                        className="h-3 w-3 rounded-full"
                      />
                      <h3 className="text-sm font-bold text-[var(--nv-text)]">
                        {selectedAiPreset.name} ({selectedAiPreset.vendor})
                      </h3>
                      {selectedAiPreset.isBridgeOnly && (
                        <span className="rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-[var(--nv-emerald)]">
                          {isVi ? 'Cầu nối Copy / Import' : 'Copy / Import Bridge'}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--nv-text-muted)]">
                      {isVi ? selectedAiPreset.docsHintVi : selectedAiPreset.docsHintEn}
                    </p>
                  </div>

                  {!selectedAiPreset.isBridgeOnly && (
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedConnector !== 'local' && (
                        <button
                          type="button"
                          disabled={testingConn}
                          onClick={() => void handleTestConnection(selectedConnector)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)] disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${testingConn ? 'animate-spin' : ''}`} />
                          {isVi ? 'Kiểm tra kết nối' : 'Test Connection'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleActivateProvider(selectedConnector)}
                        disabled={connectorsState.activeProvider === selectedConnector}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {connectorsState.activeProvider === selectedConnector
                          ? isVi
                            ? 'Đang dùng làm AI chính'
                            : 'Active Provider'
                          : isVi
                            ? 'Dùng làm AI chính'
                            : 'Set as Active AI'}
                      </button>
                    </div>
                  )}
                </div>

                {selectedAiCfg.lastTestMessage && !selectedAiPreset.isBridgeOnly && (
                  <div
                    className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-medium ${
                      selectedAiCfg.lastTestOk
                        ? 'bg-emerald-500/15 text-emerald-500'
                        : 'bg-rose-500/15 text-rose-500'
                    }`}
                  >
                    {selectedAiCfg.lastTestOk ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span>{selectedAiCfg.lastTestMessage}</span>
                  </div>
                )}

                {selectedConnector !== 'local' && !selectedAiPreset.isBridgeOnly && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                          API Key {selectedAiPreset.requiresApiKey ? '' : '(Optional)'}
                        </label>
                        {selectedAiCfg.apiKey && (
                          <button
                            type="button"
                            onClick={() =>
                              handlePatchProvider(selectedConnector, {
                                apiKey: '',
                                lastTestOk: undefined,
                                lastTestMessage: undefined,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-500 hover:underline"
                          >
                            <Trash2 className="h-2.5 w-2.5" />
                            {isVi ? 'Xóa Key' : 'Clear Key'}
                          </button>
                        )}
                      </div>
                      <div className="relative flex items-center">
                        <input
                          type={showKey ? 'text' : 'password'}
                          value={selectedAiCfg.apiKey}
                          onChange={(e) =>
                            handlePatchProvider(selectedConnector, { apiKey: e.target.value })
                          }
                          placeholder={selectedAiPreset.keyPlaceholder || 'sk-...'}
                          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-1.5 pl-3 pr-9 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey((v) => !v)}
                          aria-label={isVi ? 'Hiện/ẩn API Key' : 'Toggle API Key visibility'}
                          className="absolute right-2 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
                        >
                          {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      <p className="mt-1 text-[10px] text-[var(--nv-text-subtle)]">
                        {isVi
                          ? 'API key được lưu riêng tư trên thiết bị của bạn và không bao giờ gửi về máy chủ NodeVerse.'
                          : 'Your API key is stored privately on your device and is never sent to NodeVerse servers.'}
                      </p>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <label className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                          Base URL / Endpoint
                        </label>
                        {selectedConnector === 'kimi' && (
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                handlePatchProvider('kimi', {
                                  baseUrl: 'https://api.moonshot.ai/v1',
                                })
                              }
                              className="rounded bg-[var(--nv-surface)] px-1.5 py-0.5 text-[10px] text-[var(--nv-accent)]"
                            >
                              .ai
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handlePatchProvider('kimi', {
                                  baseUrl: 'https://api.moonshot.cn/v1',
                                })
                              }
                              className="rounded bg-[var(--nv-surface)] px-1.5 py-0.5 text-[10px] text-[var(--nv-accent)]"
                            >
                              .cn
                            </button>
                          </div>
                        )}
                      </div>
                      <input
                        type="url"
                        value={selectedAiCfg.baseUrl}
                        onChange={(e) =>
                          handlePatchProvider(selectedConnector, { baseUrl: e.target.value })
                        }
                        placeholder={selectedAiPreset.defaultBaseUrl}
                        className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="text-[11px] font-medium text-[var(--nv-text-muted)]">
                          Model
                        </label>
                        {selectedConnector !== 'notebooklm' && (
                          <button
                            type="button"
                            disabled={loadingModels}
                            onClick={() => void handleDiscoverModels(selectedConnector)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-0.5 text-[11px] font-medium text-[var(--nv-accent)] hover:border-[var(--nv-accent)]"
                          >
                            <Cpu className="h-3 w-3" />
                            {loadingModels
                              ? isVi
                                ? 'Đang quét...'
                                : 'Scanning...'
                              : selectedConnector === 'ollama'
                                ? isVi
                                  ? 'Quét model từ Ollama (/api/tags)'
                                  : 'Scan Ollama Models (/api/tags)'
                                : isVi
                                  ? 'Tải danh sách models'
                                  : 'Fetch Models'}
                          </button>
                        )}
                      </div>

                      <div className="flex flex-col gap-2 sm:flex-row">
                        <input
                          type="text"
                          value={selectedAiCfg.model}
                          onChange={(e) =>
                            handlePatchProvider(selectedConnector, { model: e.target.value })
                          }
                          placeholder={selectedAiPreset.defaultModel}
                          className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 font-mono text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                        />
                        <select
                          value={selectedModelList.includes(selectedAiCfg.model) ? selectedAiCfg.model : ''}
                          onChange={(e) => {
                            if (e.target.value) {
                              handlePatchProvider(selectedConnector, { model: e.target.value });
                            }
                          }}
                          className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs text-[var(--nv-text)] sm:w-56"
                        >
                          <option value="">{isVi ? '-- Chọn nhanh model --' : '-- Quick pick --'}</option>
                          {selectedModelList.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Ollama discovered chips with model sizes */}
                      {selectedConnector === 'ollama' && (
                        <div className="mt-2 space-y-2">
                          {discoveredModels.ollama && discoveredModels.ollama.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {discoveredModels.ollama.map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => handlePatchProvider('ollama', { model: m.id })}
                                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] transition ${
                                    selectedAiCfg.model === m.id
                                      ? 'border-amber-500 bg-amber-500/20 text-amber-400'
                                      : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text)] hover:border-amber-500/50'
                                  }`}
                                >
                                  <span>{m.id}</span>
                                  {m.detail && (
                                    <span className="text-[10px] text-[var(--nv-text-muted)]">
                                      ({m.detail})
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                          <p className="rounded-xl border border-amber-500/25 bg-amber-500/8 px-2.5 py-1.5 font-mono text-[10px] text-amber-500">
                            {isVi
                              ? 'Mẹo kết nối Ollama trên trình duyệt: chạy `OLLAMA_ORIGINS=* ollama serve` rồi bấm "Quét model từ Ollama".'
                              : 'Browser CORS tip: start Ollama with `OLLAMA_ORIGINS=* ollama serve` then click Scan.'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Antigravity Two-Way Prompt Bridge */}
                {selectedConnector === 'antigravity' && (
                  <div className="space-y-2.5 rounded-xl border border-purple-500/30 bg-purple-500/5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-purple-400">
                        <Bot className="h-3.5 w-3.5" />
                        {isVi
                          ? 'Cầu nối Antigravity (Sao chép & Nhập nhanh)'
                          : 'Antigravity Two-Way Prompt Bridge'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={agTask}
                          onChange={(e) =>
                            setAgTask(e.target.value as 'expand' | 'analyze' | 'restructure')
                          }
                          className="rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-1 text-[11px] text-[var(--nv-text)]"
                        >
                          <option value="expand">{isVi ? 'Mở rộng nhánh' : 'Expand Graph'}</option>
                          <option value="analyze">{isVi ? 'Phân tích lỗ hổng' : 'Analyze Blind Spots'}</option>
                          <option value="restructure">{isVi ? 'Tái cấu trúc' : 'Restructure'}</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              'ag-prompt',
                              buildAntigravityPromptBridge(
                                activeBoard?.name ?? 'NodeVerse',
                                nodes,
                                edges,
                                agTask,
                                locale,
                              ),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-purple-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-purple-600"
                        >
                          {copiedMsg === 'ag-prompt' ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {isVi ? 'Chép Prompt cho Antigravity' : 'Copy Antigravity Prompt'}
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={3}
                      value={agResponseText}
                      onChange={(e) => setAgResponseText(e.target.value)}
                      placeholder={
                        isVi
                          ? 'Dán JSON hoặc Markdown do Antigravity trả về vào đây để biến thành node trên Mindmap...'
                          : 'Paste JSON or Markdown returned by Antigravity here to import...'
                      }
                      className="nexus-scroll w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2 font-mono text-[11px] text-[var(--nv-text)]"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-[11px]">
                        <label className="inline-flex cursor-pointer items-center gap-1">
                          <input
                            type="radio"
                            checked={bridgeInsertMode === 'merge'}
                            onChange={() => setBridgeInsertMode('merge')}
                          />
                          {isVi ? 'Gộp vào bảng hiện tại' : 'Merge to current'}
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1">
                          <input
                            type="radio"
                            checked={bridgeInsertMode === 'new-board'}
                            onChange={() => setBridgeInsertMode('new-board')}
                          />
                          {isVi ? 'Tạo bảng mới' : 'New board'}
                        </label>
                      </div>
                      <button
                        type="button"
                        disabled={!agResponseText.trim()}
                        onClick={() => void handleImportBridgePayload(agResponseText, bridgeInsertMode)}
                        className="rounded-xl bg-emerald-500 px-3 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
                      >
                        {isVi ? 'Nhập kết quả Antigravity' : 'Import Antigravity Output'}
                      </button>
                    </div>
                  </div>
                )}

                {/* NotebookLM Source Pack & Study Guide Bridge */}
                {selectedConnector === 'notebooklm' && (
                  <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-semibold text-[var(--nv-emerald)]">
                        <BookOpen className="h-3.5 w-3.5" />
                        {isVi
                          ? 'Cầu nối Google NotebookLM (Source Pack ↔ Study Guide)'
                          : 'Google NotebookLM Bridge'}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopyText(
                              'nlm-pack',
                              buildNotebookLmSourcePack(
                                activeBoard?.name ?? 'NodeVerse',
                                nodes,
                                edges,
                                groups,
                                locale,
                              ),
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600"
                        >
                          {copiedMsg === 'nlm-pack' ? (
                            <Check className="h-3 w-3" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          {isVi ? 'Chép Source Pack' : 'Copy Source Pack'}
                        </button>
                        <a
                          href="https://notebooklm.google.com/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text)] hover:border-emerald-500"
                        >
                          NotebookLM
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      </div>
                    </div>

                    <textarea
                      rows={4}
                      value={nlmInputText}
                      onChange={(e) => setNlmInputText(e.target.value)}
                      placeholder={
                        isVi
                          ? 'Dán Study Guide, Briefing Doc, FAQ hoặc Mind Map Outline từ NotebookLM vào đây...'
                          : 'Paste NotebookLM Study Guide, Briefing Doc, FAQ, or Outline here...'
                      }
                      className="nexus-scroll w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2 text-[11px] text-[var(--nv-text)]"
                    />

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3 text-[11px]">
                        <label className="inline-flex cursor-pointer items-center gap-1">
                          <input
                            type="radio"
                            checked={bridgeInsertMode === 'new-board'}
                            onChange={() => setBridgeInsertMode('new-board')}
                          />
                          {isVi ? 'Tạo bảng mới' : 'New board'}
                        </label>
                        <label className="inline-flex cursor-pointer items-center gap-1">
                          <input
                            type="radio"
                            checked={bridgeInsertMode === 'merge'}
                            onChange={() => setBridgeInsertMode('merge')}
                          />
                          {isVi ? 'Gộp vào bảng hiện tại' : 'Merge to current'}
                        </label>
                      </div>
                      <button
                        type="button"
                        disabled={!nlmInputText.trim()}
                        onClick={() => void handleImportNotebookLm()}
                        className="rounded-xl bg-sky-500 px-3 py-1 text-[11px] font-semibold text-white hover:bg-sky-600 disabled:opacity-40"
                      >
                        {isVi ? 'Tạo Mindmap từ NotebookLM' : 'Convert NotebookLM to Mindmap'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Detail Panel for 10th Connector: MINDMAP CONNECTOR */}
            {selectedConnector === 'mindmap' && (
              <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-[var(--nv-muted)]/70 p-4 text-xs">
                {/* 1. Cross-board Portal & Context Linking */}
                <div className="space-y-2.5">
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-[var(--nv-text)]">
                    <Network className="h-4 w-4 text-emerald-500" />
                    {isVi
                      ? 'Kết nối Mindmap nội bộ (Portal Node & Hợp nhất ngữ cảnh)'
                      : 'Internal Mindmap Connections (Portals & Context)'}
                  </h3>

                  {otherBoards.length === 0 ? (
                    <p className="text-[11px] text-[var(--nv-text-muted)]">
                      {isVi
                        ? 'Bạn đang có 1 bảng. Tạo thêm bảng trong Workspace Switcher để liên kết chéo nhiều Mindmap.'
                        : 'Create another board in Workspace Switcher to link multiple Mindmaps together.'}
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={targetPortalBoardId}
                          onChange={(e) => setTargetPortalBoardId(e.target.value)}
                          className="min-w-[180px] flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs text-[var(--nv-text)]"
                        >
                          {otherBoards.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.icon ? `${b.icon} ` : ''}
                              {b.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={handleInsertPortalNode}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600"
                        >
                          <PlusSquare className="h-3.5 w-3.5" />
                          {isVi ? 'Chèn Portal Node' : 'Insert Portal Node'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleMergeBoardIntoCurrent()}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                        >
                          <GitMerge className="h-3.5 w-3.5 text-sky-400" />
                          {isVi ? 'Gộp bảng vào đây' : 'Merge into current'}
                        </button>
                      </div>

                      <div>
                        <span className="mb-1 block text-[11px] text-[var(--nv-text-muted)]">
                          {isVi
                            ? 'Gắn Mindmap làm nguồn tham chiếu thêm cho AI Hỏi/Tạo sơ đồ:'
                            : 'Attach extra Mindmaps as AI reference context:'}
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {otherBoards.map((b) => {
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
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] transition ${
                                  checked
                                    ? 'border-emerald-500 bg-emerald-500/15 font-semibold text-emerald-500'
                                    : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)]'
                                }`}
                              >
                                <span
                                  style={{ backgroundColor: b.color }}
                                  className="h-2 w-2 rounded-full"
                                />
                                {b.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. External Mindmap Tools (OPML / FreeMind .mm / Mermaid / Markdown) */}
                <div className="space-y-2.5 border-t border-[var(--nv-border)] pt-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-[var(--nv-text)]">
                      {isVi
                        ? 'Kết nối ứng dụng Mindmap ngoài (XMind, MindNode, MindMeister, FreeMind, Mermaid)'
                        : 'External Mindmap Formats (OPML, FreeMind .mm, Mermaid)'}
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadGraphOpml(nodes, edges, activeBoard?.name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                      >
                        <Download className="h-3 w-3 text-sky-400" />
                        OPML
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadGraphFreeMind(nodes, edges, activeBoard?.name)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                      >
                        <Download className="h-3 w-3 text-emerald-400" />
                        FreeMind (.mm)
                      </button>
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-accent)] hover:border-[var(--nv-accent)]">
                        <FileUp className="h-3 w-3" />
                        {isVi ? 'Chọn tệp .opml / .mm / .mmd' : 'Upload .opml / .mm / .mmd'}
                        <input
                          type="file"
                          accept=".opml,.mm,.mmd,.md,.json,.xml,.txt"
                          onChange={handleExternalMindmapFile}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={externalMindmapText}
                    onChange={(e) => setExternalMindmapText(e.target.value)}
                    placeholder={
                      isVi
                        ? 'Dán nội dung OPML XML, FreeMind (.mm), Mermaid (mindmap/flowchart) hoặc Markdown để nhập...'
                        : 'Paste OPML XML, FreeMind (.mm), Mermaid (mindmap/flowchart), or Markdown...'
                    }
                    className="nexus-scroll w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2 font-mono text-[11px] text-[var(--nv-text)]"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 text-[11px]">
                      <label className="inline-flex cursor-pointer items-center gap-1">
                        <input
                          type="radio"
                          checked={bridgeInsertMode === 'new-board'}
                          onChange={() => setBridgeInsertMode('new-board')}
                        />
                        {isVi ? 'Tạo bảng mới' : 'New board'}
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1">
                        <input
                          type="radio"
                          checked={bridgeInsertMode === 'merge'}
                          onChange={() => setBridgeInsertMode('merge')}
                        />
                        {isVi ? 'Gộp vào bảng hiện tại' : 'Merge to current'}
                      </label>
                    </div>
                    <button
                      type="button"
                      disabled={!externalMindmapText.trim()}
                      onClick={() =>
                        void handleImportBridgePayload(externalMindmapText, bridgeInsertMode)
                      }
                      className="rounded-xl bg-emerald-500 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
                    >
                      {isVi ? 'Nhập Mindmap' : 'Import Mindmap'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 1..4: Delegated to shared AiStudioPanel (single tab bar, zero duplicate header) */}
        {tab !== 'connectors' && (
          <AiStudioPanel
            hideHeaderAndTabs
            controlledTab={tab as AiStudioTab}
            onTabChange={(next) => setTab(next)}
            initialTab={tab as AiStudioTab}
            targetNodeId={targetNodeId}
            triggerTick={studioTriggerTick}
            connectedContextBoardIds={connectedContextBoardIds}
            onChangeConnectedContextBoardIds={setConnectedContextBoardIds}
            onOpenConnectorsHub={() => setTab('connectors')}
            onAfterMutate={onClose}
            onCitationJump={onClose}
          />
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

import {
  DEFAULT_BOARD_ID,
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GroupData,
  type NodeData,
} from '../types/graph';
import { computeDagreLayout } from './autoLayout';
import {
  buildExportMarkdown,
  parseAndValidateGraphJson,
  parseMarkdownOutlineToGraph,
} from './exportImport';
import {
  parseFreeMindToGraph,
  parseMermaidToGraph,
  parseNotebookLmToGraph,
  parseOpmlToGraph,
} from './mindmapConnectors';

export type AiProviderMode =
  | 'local'
  | 'claude'
  | 'chatgpt'
  | 'gemini'
  | 'antigravity'
  | 'notebooklm'
  | 'grok'
  | 'deepseek'
  | 'kimi'
  | 'ollama'
  | 'openai';

export type AiProviderCategory = 'cloud' | 'local' | 'bridge';

export interface AiProviderPreset {
  id: Exclude<AiProviderMode, 'openai'>;
  name: string;
  vendor: string;
  category: AiProviderCategory;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresApiKey: boolean;
  isBridgeOnly?: boolean;
  badgeColor: string;
  keyPlaceholder?: string;
  docsHintVi: string;
  docsHintEn: string;
}

export class AiProviderError extends Error {
  provider: Exclude<AiProviderMode, 'openai'>;
  originalMessage: string;

  constructor(provider: Exclude<AiProviderMode, 'openai'>, originalMessage: string) {
    const presetName =
      AI_PROVIDER_PRESETS.find((p) => p.id === provider)?.name ?? provider;
    super(`${presetName}: ${originalMessage}`);
    this.name = 'AiProviderError';
    this.provider = provider;
    this.originalMessage = originalMessage;
  }
}

export const AI_PROVIDER_PRESETS: readonly AiProviderPreset[] = [
  {
    id: 'claude',
    name: 'Claude',
    vendor: 'Anthropic',
    category: 'cloud',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-sonnet-4-20250514',
    suggestedModels: [
      'claude-sonnet-4-20250514',
      'claude-3-7-sonnet-latest',
      'claude-3-5-haiku-latest',
    ],
    requiresApiKey: true,
    badgeColor: '#D97706',
    keyPlaceholder: 'sk-ant-...',
    docsHintVi: 'Dùng Anthropic Messages API trực tiếp từ trình duyệt.',
    docsHintEn: 'Uses Anthropic Messages API directly from browser.',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    vendor: 'OpenAI',
    category: 'cloud',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4.1-mini',
    suggestedModels: ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4.1', 'o4-mini'],
    requiresApiKey: true,
    badgeColor: '#10B981',
    keyPlaceholder: 'sk-proj-...',
    docsHintVi: 'Hỗ trợ mọi endpoint tương thích OpenAI.',
    docsHintEn: 'Supports OpenAI and any OpenAI-compatible endpoint.',
  },
  {
    id: 'gemini',
    name: 'Gemini',
    vendor: 'Google',
    category: 'cloud',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
    requiresApiKey: true,
    badgeColor: '#38BDF8',
    keyPlaceholder: 'AIza...',
    docsHintVi: 'Kết nối Google Gemini REST API với JSON mode.',
    docsHintEn: 'Connects to Google Gemini REST API with JSON mode.',
  },
  {
    id: 'grok',
    name: 'Grok',
    vendor: 'xAI',
    category: 'cloud',
    defaultBaseUrl: 'https://api.x.ai/v1',
    defaultModel: 'grok-3-mini',
    suggestedModels: ['grok-3-mini', 'grok-3', 'grok-2-latest'],
    requiresApiKey: true,
    badgeColor: '#64748B',
    keyPlaceholder: 'xai-...',
    docsHintVi: 'Kết nối xAI Grok API (tương thích OpenAI).',
    docsHintEn: 'Connects to xAI Grok API (OpenAI-compatible).',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    vendor: 'DeepSeek',
    category: 'cloud',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    suggestedModels: ['deepseek-chat', 'deepseek-reasoner'],
    requiresApiKey: true,
    badgeColor: '#6366F1',
    keyPlaceholder: 'sk-...',
    docsHintVi: 'Hỗ trợ DeepSeek V3 (deepseek-chat) & R1 (deepseek-reasoner).',
    docsHintEn: 'Supports DeepSeek V3 (deepseek-chat) & R1 (deepseek-reasoner).',
  },
  {
    id: 'kimi',
    name: 'Kimi',
    vendor: 'Moonshot AI',
    category: 'cloud',
    defaultBaseUrl: 'https://api.moonshot.ai/v1',
    defaultModel: 'kimi-k2-0711-preview',
    suggestedModels: ['kimi-k2-0711-preview', 'moonshot-v1-32k', 'moonshot-v1-8k'],
    requiresApiKey: true,
    badgeColor: '#0EA5E9',
    keyPlaceholder: 'sk-...',
    docsHintVi: 'Hỗ trợ Moonshot Global (.ai) hoặc China (.cn).',
    docsHintEn: 'Supports Moonshot Global (.ai) or China (.cn).',
  },
  {
    id: 'ollama',
    name: 'Ollama',
    vendor: 'Local LLM',
    category: 'local',
    defaultBaseUrl: 'http://localhost:11434',
    defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5', 'deepseek-r1', 'gemma3', 'mistral'],
    requiresApiKey: false,
    badgeColor: '#F59E0B',
    docsHintVi: 'Quét trực tiếp các model đã cài trên máy qua /api/tags.',
    docsHintEn: 'Discovers locally installed models via /api/tags.',
  },
  {
    id: 'antigravity',
    name: 'Antigravity',
    vendor: 'Agent Bridge',
    category: 'bridge',
    defaultBaseUrl: 'http://localhost:3000/v1',
    defaultModel: 'antigravity-default',
    suggestedModels: ['antigravity-default', 'gemini-2.5-pro', 'claude-sonnet-4'],
    requiresApiKey: false,
    badgeColor: '#A855F7',
    keyPlaceholder: 'Optional bridge token',
    docsHintVi: 'Kết nối proxy tương thích OpenAI hoặc dùng cầu nối sao chép Prompt nhanh.',
    docsHintEn: 'Connect an OpenAI-compatible proxy or use the Copy/Paste Prompt Bridge.',
  },
  {
    id: 'notebooklm',
    name: 'NotebookLM',
    vendor: 'Google Bridge',
    category: 'bridge',
    defaultBaseUrl: 'https://notebooklm.google.com',
    defaultModel: 'notebooklm-bridge',
    suggestedModels: ['notebooklm-bridge'],
    requiresApiKey: false,
    isBridgeOnly: true,
    badgeColor: '#22C55E',
    docsHintVi: 'Cầu nối Copy/Import: xuất Source Pack sang NotebookLM và dán Study Guide / Briefing / FAQ để dựng Mindmap.',
    docsHintEn: 'Copy/Import Bridge: export Source Pack for NotebookLM and paste Study Guide / FAQ to build a Mindmap.',
  },
  {
    id: 'local',
    name: 'NodeVerse AI',
    vendor: 'Built-in',
    category: 'local',
    defaultBaseUrl: '',
    defaultModel: 'standard',
    suggestedModels: ['standard'],
    requiresApiKey: false,
    badgeColor: '#14B8A6',
    docsHintVi: 'Trợ lý tích hợp sẵn, phản hồi tức thì mà không cần API key.',
    docsHintEn: 'Built-in assistant — works immediately without an API key.',
  },
] as const;

export interface ProviderConnectionConfig {
  apiKey: string;
  model: string;
  baseUrl: string;
  customModels?: string[];
  lastTestedAt?: number;
  lastTestOk?: boolean;
  lastTestMessage?: string;
}

export interface AiConnectorsState {
  activeProvider: Exclude<AiProviderMode, 'openai'>;
  configs: Record<Exclude<AiProviderMode, 'openai'>, ProviderConnectionConfig>;
}

export interface AiConfig {
  provider: AiProviderMode;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const LEGACY_AI_CONFIG_KEY = 'nodeverse_ai_config_v1';
const AI_CONNECTORS_KEY = 'nodeverse_ai_connectors_v2';

export function normalizeProviderMode(mode?: string): Exclude<AiProviderMode, 'openai'> {
  if (!mode) return 'local';
  if (mode === 'openai') return 'chatgpt';
  const found = AI_PROVIDER_PRESETS.find((p) => p.id === mode);
  return found ? found.id : 'local';
}

export function getPresetForProvider(
  mode: AiProviderMode,
): AiProviderPreset {
  const norm = normalizeProviderMode(mode);
  return AI_PROVIDER_PRESETS.find((p) => p.id === norm) ?? AI_PROVIDER_PRESETS[AI_PROVIDER_PRESETS.length - 1];
}

function createDefaultConnectorsState(): AiConnectorsState {
  const configs = {} as Record<Exclude<AiProviderMode, 'openai'>, ProviderConnectionConfig>;
  for (const preset of AI_PROVIDER_PRESETS) {
    configs[preset.id] = {
      apiKey: '',
      model: preset.defaultModel,
      baseUrl: preset.defaultBaseUrl,
      customModels: [],
    };
  }
  return {
    activeProvider: 'local',
    configs,
  };
}

export function loadAiConnectorsState(): AiConnectorsState {
  const def = createDefaultConnectorsState();
  try {
    if (typeof localStorage === 'undefined') return def;

    const rawV2 = localStorage.getItem(AI_CONNECTORS_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<AiConnectorsState>;
      const activeProvider = normalizeProviderMode(parsed.activeProvider);
      const mergedConfigs = { ...def.configs };
      for (const preset of AI_PROVIDER_PRESETS) {
        const saved = parsed.configs?.[preset.id];
        if (saved && typeof saved === 'object') {
          mergedConfigs[preset.id] = {
            apiKey: typeof saved.apiKey === 'string' ? saved.apiKey : '',
            model: typeof saved.model === 'string' && saved.model ? saved.model : preset.defaultModel,
            baseUrl:
              typeof saved.baseUrl === 'string' && saved.baseUrl
                ? saved.baseUrl
                : preset.defaultBaseUrl,
            customModels: Array.isArray(saved.customModels)
              ? saved.customModels.filter((m): m is string => typeof m === 'string')
              : [],
            lastTestedAt: typeof saved.lastTestedAt === 'number' ? saved.lastTestedAt : undefined,
            lastTestOk: typeof saved.lastTestOk === 'boolean' ? saved.lastTestOk : undefined,
            lastTestMessage:
              typeof saved.lastTestMessage === 'string' ? saved.lastTestMessage : undefined,
          };
        }
      }
      return { activeProvider, configs: mergedConfigs };
    }

    // Migrate legacy v1 config cleanly
    const rawV1 = localStorage.getItem(LEGACY_AI_CONFIG_KEY);
    if (rawV1) {
      const parsed = JSON.parse(rawV1) as Partial<AiConfig>;
      const migratedProvider = normalizeProviderMode(parsed.provider);
      const preset = getPresetForProvider(migratedProvider);
      def.activeProvider = migratedProvider;
      def.configs[migratedProvider] = {
        ...def.configs[migratedProvider],
        apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
        model: typeof parsed.model === 'string' && parsed.model ? parsed.model : preset.defaultModel,
        baseUrl:
          typeof parsed.baseUrl === 'string' && parsed.baseUrl
            ? parsed.baseUrl
            : preset.defaultBaseUrl,
      };
      saveAiConnectorsState(def);
    }
  } catch {
    // ignore invalid JSON
  }
  return def;
}

export function saveAiConnectorsState(state: AiConnectorsState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AI_CONNECTORS_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

export function updateProviderConfig(
  provider: AiProviderMode,
  patch: Partial<ProviderConnectionConfig>,
): AiConnectorsState {
  const norm = normalizeProviderMode(provider);
  const current = loadAiConnectorsState();
  const next: AiConnectorsState = {
    ...current,
    configs: {
      ...current.configs,
      [norm]: {
        ...current.configs[norm],
        ...patch,
      },
    },
  };
  saveAiConnectorsState(next);
  return next;
}

export function setActiveAiProvider(provider: AiProviderMode): AiConnectorsState {
  const norm = normalizeProviderMode(provider);
  const current = loadAiConnectorsState();
  const next: AiConnectorsState = {
    ...current,
    activeProvider: norm,
  };
  saveAiConnectorsState(next);
  return next;
}

export function getDefaultAiConfig(): AiConfig {
  return {
    provider: 'local',
    apiKey: '',
    model: 'gemini-2.5-flash',
    baseUrl: 'https://api.openai.com/v1',
  };
}

export function loadAiConfig(): AiConfig {
  const state = loadAiConnectorsState();
  const active = state.activeProvider;
  const c = state.configs[active];
  return {
    provider: active,
    apiKey: c.apiKey,
    model: c.model,
    baseUrl: c.baseUrl,
  };
}

export function saveAiConfig(cfg: AiConfig): void {
  const norm = normalizeProviderMode(cfg.provider);
  const current = loadAiConnectorsState();
  const preset = getPresetForProvider(norm);
  const next: AiConnectorsState = {
    activeProvider: norm,
    configs: {
      ...current.configs,
      [norm]: {
        ...current.configs[norm],
        apiKey: cfg.apiKey,
        model: cfg.model || preset.defaultModel,
        baseUrl: cfg.baseUrl || preset.defaultBaseUrl,
      },
    },
  };
  saveAiConnectorsState(next);
}

function normalizeOpenAiBase(baseUrl: string, fallback: string): string {
  return (baseUrl || fallback).trim().replace(/\/+$/, '');
}

async function callOpenAiCompatibleChat(
  baseUrl: string,
  apiKey: string,
  model: string,
  prompt: string,
): Promise<string> {
  const base = normalizeOpenAiBase(baseUrl, 'https://api.openai.com/v1');
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }
  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        { role: 'system', content: 'Return strictly valid JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`LLM API error (${res.status})`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return data.choices?.[0]?.message?.content ?? '';
}

export async function callLlmJson(prompt: string, cfg: AiConfig): Promise<string> {
  const provider = normalizeProviderMode(cfg.provider);

  if (provider === 'local') {
    throw new Error('Local provider does not call external LLM.');
  }

  if (provider === 'gemini') {
    if (!cfg.apiKey.trim()) throw new Error('Gemini API key is required.');
    const base = normalizeOpenAiBase(
      cfg.baseUrl,
      'https://generativelanguage.googleapis.com/v1beta',
    );
    const model = cfg.model.trim() || 'gemini-2.5-flash';
    const url = `${base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey.trim())}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.4 },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status})`);
    }
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  }

  if (provider === 'claude') {
    if (!cfg.apiKey.trim()) throw new Error('Claude API key is required.');
    const base = normalizeOpenAiBase(cfg.baseUrl, 'https://api.anthropic.com/v1');
    const model = cfg.model.trim() || 'claude-sonnet-4-20250514';
    const res = await fetch(`${base}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': cfg.apiKey.trim(),
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        system: 'Return strictly valid JSON only.',
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) {
      throw new Error(`Claude API error (${res.status})`);
    }
    const data = (await res.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };
    return data.content?.find((c) => typeof c.text === 'string')?.text ?? '';
  }

  if (provider === 'ollama') {
    const base = normalizeOpenAiBase(cfg.baseUrl, 'http://localhost:11434');
    const model = cfg.model.trim() || 'llama3.2';
    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        format: 'json',
        messages: [
          { role: 'system', content: 'Return strictly valid JSON only.' },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (res.status === 404) {
      return callOpenAiCompatibleChat(`${base}/v1`, cfg.apiKey, model, prompt);
    }
    if (!res.ok) {
      throw new Error(`Ollama API error (${res.status})`);
    }
    const data = (await res.json()) as { message?: { content?: string } };
    return data.message?.content ?? '';
  }

  if (provider === 'notebooklm') {
    const base = (cfg.baseUrl || '').trim();
    if (!base || base.startsWith('https://notebooklm.google.com')) {
      throw new Error('NotebookLM uses Source Pack & Study Guide Bridge.');
    }
    return callOpenAiCompatibleChat(base, cfg.apiKey, cfg.model || 'notebooklm-bridge', prompt);
  }

  // chatgpt, grok, deepseek, kimi, antigravity
  const preset = getPresetForProvider(provider);
  return callOpenAiCompatibleChat(
    cfg.baseUrl || preset.defaultBaseUrl,
    cfg.apiKey,
    cfg.model || preset.defaultModel,
    prompt,
  );
}

export interface DiscoveredModelInfo {
  id: string;
  detail?: string;
}

export interface ModelDiscoveryResult {
  ok: boolean;
  models: DiscoveredModelInfo[];
  error?: string;
}

function formatBytesSize(bytes?: number): string | undefined {
  if (!bytes || !Number.isFinite(bytes)) return undefined;
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export async function fetchProviderModels(
  provider: AiProviderMode,
  config: ProviderConnectionConfig,
): Promise<ModelDiscoveryResult> {
  const norm = normalizeProviderMode(provider);
  const preset = getPresetForProvider(norm);

  if (norm === 'local' || norm === 'notebooklm') {
    return {
      ok: true,
      models: preset.suggestedModels.map((id) => ({ id })),
    };
  }

  try {
    if (norm === 'ollama') {
      const base = normalizeOpenAiBase(config.baseUrl, 'http://localhost:11434');
      const res = await fetch(`${base}/api/tags`);
      if (!res.ok) {
        return {
          ok: false,
          models: [],
          error: `Ollama HTTP ${res.status}. Kiểm tra ollama serve đang chạy tại ${base}.`,
        };
      }
      const data = (await res.json()) as {
        models?: Array<{ name?: string; model?: string; size?: number }>;
      };
      const items = (data.models ?? [])
        .map((m) => ({
          id: m.name || m.model || '',
          detail: formatBytesSize(m.size),
        }))
        .filter((m) => Boolean(m.id));
      return { ok: true, models: items };
    }

    if (norm === 'gemini') {
      if (!config.apiKey.trim()) {
        return { ok: false, models: [], error: 'Cần nhập Gemini API Key để tải danh sách model.' };
      }
      const base = normalizeOpenAiBase(
        config.baseUrl,
        'https://generativelanguage.googleapis.com/v1beta',
      );
      const res = await fetch(`${base}/models?key=${encodeURIComponent(config.apiKey.trim())}`);
      if (!res.ok) {
        return { ok: false, models: [], error: `Gemini HTTP ${res.status}` };
      }
      const data = (await res.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const items = (data.models ?? [])
        .filter(
          (m) =>
            !m.supportedGenerationMethods ||
            m.supportedGenerationMethods.includes('generateContent'),
        )
        .map((m) => ({ id: (m.name ?? '').replace(/^models\//, '') }))
        .filter((m) => Boolean(m.id));
      return { ok: true, models: items };
    }

    if (norm === 'claude') {
      if (!config.apiKey.trim()) {
        return { ok: false, models: [], error: 'Cần nhập Claude API Key.' };
      }
      const base = normalizeOpenAiBase(config.baseUrl, 'https://api.anthropic.com/v1');
      const res = await fetch(`${base}/models`, {
        headers: {
          'x-api-key': config.apiKey.trim(),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
      });
      if (!res.ok) {
        return { ok: false, models: [], error: `Claude HTTP ${res.status}` };
      }
      const data = (await res.json()) as { data?: Array<{ id?: string; display_name?: string }> };
      const items = (data.data ?? [])
        .map((m) => ({ id: m.id ?? '', detail: m.display_name }))
        .filter((m) => Boolean(m.id));
      return { ok: true, models: items };
    }

    // OpenAI-compatible: chatgpt, grok, deepseek, kimi, antigravity
    const base = normalizeOpenAiBase(config.baseUrl, preset.defaultBaseUrl);
    if (preset.requiresApiKey && !config.apiKey.trim()) {
      return { ok: false, models: [], error: `Cần nhập API Key cho ${preset.name}.` };
    }
    const headers: Record<string, string> = {};
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }
    const res = await fetch(`${base}/models`, { headers });
    if (!res.ok) {
      return { ok: false, models: [], error: `${preset.name} HTTP ${res.status}` };
    }
    const data = (await res.json()) as { data?: Array<{ id?: string }> };
    const items = (data.data ?? [])
      .map((m) => ({ id: m.id ?? '' }))
      .filter((m) => Boolean(m.id))
      .sort((a, b) => a.id.localeCompare(b.id));
    return { ok: true, models: items };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : 'Connection failed';
    const extraHint =
      norm === 'ollama'
        ? ' (Gợi ý: chạy `OLLAMA_ORIGINS=* ollama serve` để cho phép kết nối từ trình duyệt)'
        : '';
    return { ok: false, models: [], error: `${rawMsg}${extraHint}` };
  }
}

export async function testProviderConnection(
  provider: AiProviderMode,
  config: ProviderConnectionConfig,
): Promise<{ ok: boolean; latencyMs: number; models?: DiscoveredModelInfo[]; message: string }> {
  const start = Date.now();
  const norm = normalizeProviderMode(provider);

  if (norm === 'local') {
    return {
      ok: true,
      latencyMs: Date.now() - start,
      message: 'NodeVerse AI ready.',
    };
  }

  if (norm === 'notebooklm' && config.baseUrl.startsWith('https://notebooklm.google.com')) {
    return {
      ok: true,
      latencyMs: Date.now() - start,
      message: 'NotebookLM Source Pack & Study Guide Bridge ready.',
    };
  }

  const discovery = await fetchProviderModels(norm, config);
  const latencyMs = Date.now() - start;
  if (discovery.ok) {
    return {
      ok: true,
      latencyMs,
      models: discovery.models,
      message: `Connected (${discovery.models.length} models · ${latencyMs} ms)`,
    };
  }

  return {
    ok: false,
    latencyMs,
    message: discovery.error || 'Connection failed',
  };
}

export function buildNotebookLmSourcePack(
  boardName: string,
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  locale: 'vi' | 'en' = 'vi',
): string {
  const mdOutline = buildExportMarkdown(nodes, edges, groups, boardName);
  const header =
    locale === 'vi'
      ? `# Gói Nguồn Tri Thức NodeVerse: ${boardName}\n> Dùng tài liệu này làm Source trong Google NotebookLM để tạo Study Guide, Audio Overview, FAQ hoặc mở rộng phân tích.\n\n`
      : `# NodeVerse Knowledge Source Pack: ${boardName}\n> Upload or paste this document as a Source in Google NotebookLM to generate Study Guides, Audio Overviews, or FAQs.\n\n`;

  const tagCounts = new Map<string, number>();
  for (const n of nodes) {
    for (const tg of n.tags) {
      tagCounts.set(tg, (tagCounts.get(tg) ?? 0) + 1);
    }
  }
  const topTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tg, c]) => `#${tg} (${c})`)
    .join(', ');

  const summaryBlock =
    locale === 'vi'
      ? `## Tổng quan đồ thị\n- Số khái niệm (Nodes): ${nodes.length}\n- Số liên kết (Edges): ${edges.length}\n- Số nhóm (Groups): ${groups.length}\n${topTags ? `- Chủ đề nổi bật: ${topTags}\n` : ''}\n`
      : `## Graph Summary\n- Concepts (Nodes): ${nodes.length}\n- Relationships (Edges): ${edges.length}\n- Groups: ${groups.length}\n${topTags ? `- Key Tags: ${topTags}\n` : ''}\n`;

  return `${header}${summaryBlock}${mdOutline}`;
}

export function buildAntigravityPromptBridge(
  boardName: string,
  nodes: NodeData[],
  edges: EdgeData[],
  task: 'expand' | 'analyze' | 'restructure',
  locale: 'vi' | 'en' = 'vi',
): string {
  const compact = {
    board: boardName,
    nodes: nodes.slice(0, 80).map((n) => ({
      id: n.id,
      title: n.title,
      tags: n.tags,
      notes: (n.description ?? '').slice(0, 180),
    })),
    edges: edges.slice(0, 120).map((e) => ({
      sourceId: e.sourceId,
      targetId: e.targetId,
      type: e.type,
      label: e.label ?? '',
    })),
  };

  const taskDesc =
    task === 'expand'
      ? locale === 'vi'
        ? 'Hãy mở rộng thêm 6–10 node con và liên kết chéo giá trị cho bản đồ kiến thức này.'
        : 'Expand this knowledge graph with 6–10 insightful child nodes and cross-links.'
      : task === 'analyze'
        ? locale === 'vi'
          ? 'Hãy phân tích lỗ hổng tư duy, phản biện và đề xuất các nhánh bổ sung dạng node mới.'
          : 'Analyze blind spots, critiques, and propose missing concept nodes and relation edges.'
        : locale === 'vi'
          ? 'Hãy tái cấu trúc và phân nhóm lại toàn bộ bản đồ thành cấu trúc rõ ràng hơn.'
          : 'Restructure and group this mindmap into a clearer hierarchy and cross-linked graph.';

  return `${taskDesc}

Return strictly JSON matching:
{
  "nodes": [{ "id": "n1", "title": "...", "description": "...", "tags": ["..."], "group": "..." }],
  "edges": [{ "sourceId": "n1", "targetId": "n2", "type": "hierarchy" | "relation", "label": "..." }]
}

Current NodeVerse Graph:
${JSON.stringify(compact, null, 2)}`;
}

export function parseExternalBridgeOutput(
  rawText: string,
  boardId = DEFAULT_BOARD_ID,
): { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } } | { ok: false; error: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, error: 'Nội dung dán vào đang trống.' };
  }

  // 1. JSON Graph (from Antigravity / LLM / NodeVerse export)
  if (trimmed.startsWith('{') || /```json/i.test(trimmed)) {
    try {
      const jsonBlock = trimmed.match(/```json\s*([\s\S]*?)```/i)?.[1] ?? trimmed;
      const obj = JSON.parse(jsonBlock) as {
        nodes?: Array<{
          id?: string;
          title?: string;
          description?: string;
          tags?: string[];
          group?: string;
          position2D?: { x: number; y: number };
        }>;
        edges?: Array<{ sourceId?: string; targetId?: string; type?: string; label?: string }>;
      };

      if (Array.isArray(obj.nodes) && obj.nodes.length > 0 && obj.nodes[0].position2D) {
        const res = parseAndValidateGraphJson(jsonBlock);
        if (res.ok) return res;
      }

      if (Array.isArray(obj.nodes) && obj.nodes.length > 0) {
        const now = Date.now();
        const stamp = now.toString(36);
        const groupMap = new Map<string, GroupData>();
        const idMap = new Map<string, string>();
        const nodes: NodeData[] = [];

        obj.nodes.forEach((n, idx) => {
          const origId = n.id || `br-${idx}`;
          const nid = `node-br-${stamp}-${idx}`;
          idMap.set(origId, nid);

          let groupId: string | null = null;
          if (n.group && n.group.trim()) {
            const gName = n.group.trim();
            if (!groupMap.has(gName)) {
              groupMap.set(gName, {
                id: `grp-br-${stamp}-${groupMap.size}`,
                boardId,
                name: gName,
                color: NODE_COLOR_PALETTE[groupMap.size % NODE_COLOR_PALETTE.length],
                collapsed: false,
                updatedAt: now,
                syncStatus: 'dirty',
              });
            }
            groupId = groupMap.get(gName)!.id;
          }

          nodes.push({
            id: nid,
            boardId,
            title: (n.title || `Concept ${idx + 1}`).slice(0, 160),
            description: n.description ?? '',
            color: groupId
              ? groupMap.get(n.group!.trim())!.color
              : NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
            tags: Array.isArray(n.tags) ? n.tags.slice(0, 6) : [],
            groupId,
            position2D: { x: 100 + (idx % 4) * 260, y: 100 + Math.floor(idx / 4) * 120 },
            createdAt: now,
            updatedAt: now,
            syncStatus: 'dirty',
          });
        });

        const edges: EdgeData[] = [];
        for (const e of obj.edges ?? []) {
          const src = e.sourceId ? idMap.get(e.sourceId) : undefined;
          const tgt = e.targetId ? idMap.get(e.targetId) : undefined;
          if (!src || !tgt || src === tgt) continue;
          edges.push({
            id: `edge-br-${stamp}-${edges.length}`,
            boardId,
            sourceId: src,
            targetId: tgt,
            type: e.type === 'relation' ? 'relation' : 'hierarchy',
            direction: 'forward',
            label: e.label ?? '',
            color: e.type === 'relation' ? '#A855F7' : '#38BDF8',
            updatedAt: now,
            syncStatus: 'dirty',
          });
        }

        const groups = Array.from(groupMap.values());
        const laidOut = computeDagreLayout(nodes, edges, groups, 'LR');
        return {
          ok: true,
          payload: {
            nodes: nodes.map((n) => ({
              ...n,
              position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
            })),
            edges,
            groups: groups.map((g) => ({
              ...g,
              ...(laidOut.groupBounds.get(g.id) ?? {}),
            })),
          },
        };
      }
    } catch {
      // fall through to other format detectors
    }
  }

  // 2. OPML XML
  if (/<opml\b/i.test(trimmed) || /<outline\b/i.test(trimmed)) {
    return parseOpmlToGraph(trimmed, boardId);
  }

  // 3. FreeMind .mm XML
  if (/<map\b/i.test(trimmed) || /<node\b[^>]*TEXT=/i.test(trimmed)) {
    return parseFreeMindToGraph(trimmed, boardId);
  }

  // 4. Mermaid mindmap / flowchart
  if (/^(?:mindmap|flowchart|graph)\b/i.test(trimmed)) {
    return parseMermaidToGraph(trimmed, boardId);
  }

  // 5. NotebookLM / Rich Markdown Outline
  if (/\*\*[A-Za-z0-9À-ỹ]/.test(trimmed) || /^(?:Q|Question|Câu hỏi)\s*:/im.test(trimmed)) {
    const nlm = parseNotebookLmToGraph(trimmed, boardId);
    if (nlm.ok) return nlm;
  }

  return parseMarkdownOutlineToGraph(trimmed, boardId);
}

function extractJsonBlock<T>(raw: string): T {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1] : raw;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  const slice = start !== -1 && end > start ? candidate.slice(start, end + 1) : candidate;
  return JSON.parse(slice) as T;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'into',
  'have',
  'will',
  'are',
  'was',
  'của',
  'các',
  'cho',
  'với',
  'những',
  'trong',
  'một',
  'được',
  'như',
  'khi',
  'này',
  'không',
  'cần',
  'tại',
]);

function extractKeywords(text: string, max = 3): string[] {
  const counts = new Map<string, number>();
  for (const tok of tokenize(text)) {
    if (STOP_WORDS.has(tok)) continue;
    counts.set(tok, (counts.get(tok) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([w]) => w);
}

export async function generateGraphFromText(
  rawText: string,
  options: {
    locale: 'vi' | 'en';
    mode?: 'mindmap' | 'concept';
    boardId?: string;
    contextNodes?: NodeData[];
    forceLocal?: boolean;
  },
): Promise<{ nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] }> {
  const clean = rawText.trim();
  if (!clean) {
    throw new Error(
      options.locale === 'vi' ? 'Vui lòng nhập nội dung văn bản.' : 'Please enter source text.',
    );
  }

  const cfg = loadAiConfig();
  const providerId = normalizeProviderMode(cfg.provider);
  const preset = getPresetForProvider(providerId);
  const boardId = options.boardId ?? DEFAULT_BOARD_ID;

  if (!options.forceLocal && providerId !== 'local') {
    if (preset.isBridgeOnly) {
      throw new AiProviderError(
        providerId,
        options.locale === 'vi'
          ? 'Đây là cầu nối Copy/Import. Hãy dùng bảng NotebookLM Bridge hoặc chạy bằng Local AI.'
          : 'This is a Copy/Import bridge connector. Use the NotebookLM Bridge or run with Local AI.',
      );
    }

    try {
      const ctxLines = (options.contextNodes ?? [])
        .slice(0, 15)
        .map((n) => `- ${n.title}`)
        .join('\n');
      const ctxSection = ctxLines ? `\nReference Mindmap Context:\n${ctxLines}\n` : '';

      const prompt = `Convert the following text into a structured mindmap & knowledge graph in ${options.locale === 'vi' ? 'Vietnamese' : 'English'}.
Return JSON with shape:
{
  "nodes": [{ "id": "n1", "title": "Short title", "description": "Optional note", "tags": ["tag1"], "group": "Optional group name", "icon": "Optional single emoji" }],
  "edges": [{ "sourceId": "n1", "targetId": "n2", "type": "hierarchy" | "relation", "label": "optional relation label" }]
}
${ctxSection}Text:
${clean.slice(0, 8000)}`;

      const raw = await callLlmJson(prompt, cfg);
      const parsed = extractJsonBlock<{
        nodes?: Array<{
          id?: string;
          title?: string;
          description?: string;
          tags?: string[];
          group?: string;
          icon?: string;
        }>;
        edges?: Array<{
          sourceId?: string;
          targetId?: string;
          type?: string;
          label?: string;
        }>;
      }>(raw);

      if (Array.isArray(parsed.nodes) && parsed.nodes.length > 0) {
        const now = Date.now();
        const stamp = now.toString(36);
        const groupMap = new Map<string, GroupData>();
        const idMap = new Map<string, string>();
        const nodes: NodeData[] = [];

        parsed.nodes.forEach((n, idx) => {
          const origId = n.id || `ai-${idx}`;
          const nid = `node-ai-${stamp}-${idx}`;
          idMap.set(origId, nid);

          let groupId: string | null = null;
          if (n.group && n.group.trim()) {
            const gName = n.group.trim();
            if (!groupMap.has(gName)) {
              groupMap.set(gName, {
                id: `grp-ai-${stamp}-${groupMap.size}`,
                boardId,
                name: gName,
                color: NODE_COLOR_PALETTE[groupMap.size % NODE_COLOR_PALETTE.length],
                collapsed: false,
                updatedAt: now,
                syncStatus: 'dirty',
              });
            }
            groupId = groupMap.get(gName)!.id;
          }

          nodes.push({
            id: nid,
            boardId,
            title: (n.title || `Concept ${idx + 1}`).slice(0, 140),
            description: n.description ?? '',
            color: groupId
              ? groupMap.get(n.group!.trim())!.color
              : NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
            tags: Array.isArray(n.tags) ? n.tags.slice(0, 5) : [],
            groupId,
            icon: n.icon,
            position2D: { x: 100 + (idx % 4) * 260, y: 100 + Math.floor(idx / 4) * 120 },
            createdAt: now,
            updatedAt: now,
            syncStatus: 'dirty',
          });
        });

        const edges: EdgeData[] = [];
        const seenPairs = new Set<string>();
        for (const e of parsed.edges ?? []) {
          const src = e.sourceId ? idMap.get(e.sourceId) : undefined;
          const tgt = e.targetId ? idMap.get(e.targetId) : undefined;
          if (!src || !tgt || src === tgt) continue;
          const key = `${src}->${tgt}`;
          if (seenPairs.has(key)) continue;
          seenPairs.add(key);
          edges.push({
            id: `edge-ai-${stamp}-${edges.length}`,
            boardId,
            sourceId: src,
            targetId: tgt,
            type: e.type === 'relation' ? 'relation' : 'hierarchy',
            direction: 'forward',
            label: e.label ?? '',
            color: e.type === 'relation' ? '#A855F7' : '#38BDF8',
            updatedAt: now,
            syncStatus: 'dirty',
          });
        }

        const groups = Array.from(groupMap.values());
        const laidOut = computeDagreLayout(nodes, edges, groups, 'LR');
        return {
          nodes: nodes.map((n) => ({
            ...n,
            position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
          })),
          edges,
          groups: groups.map((g) => ({
            ...g,
            ...(laidOut.groupBounds.get(g.id) ?? {}),
          })),
        };
      }
      throw new Error(
        options.locale === 'vi'
          ? 'Mô hình trả về dữ liệu rỗng hoặc không đúng cấu trúc.'
          : 'Provider returned empty or invalid graph structure.',
      );
    } catch (err) {
      if (err instanceof AiProviderError) throw err;
      throw new AiProviderError(
        providerId,
        err instanceof Error ? err.message : 'Request failed',
      );
    }
  }

  // Local Heuristic Engine (zero-key offline capable)
  if (/^\s*(?:#{1,6}\s+|[-*+]\s+|\d+\.\s+)/m.test(clean)) {
    const mdRes = parseMarkdownOutlineToGraph(clean, boardId);
    if (mdRes.ok) {
      return mdRes.payload;
    }
  }

  const now = Date.now();
  const stamp = now.toString(36);
  const paragraphs = clean
    .split(/\n{2,}|(?<=[.!?])\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 2)
    .slice(0, 18);

  const rootTitle =
    paragraphs[0]?.split(/[:\-–—]/)[0]?.slice(0, 56).trim() ||
    (options.locale === 'vi' ? 'Chủ đề trung tâm' : 'Central Topic');

  const nodes: NodeData[] = [
    {
      id: `node-loc-${stamp}-0`,
      boardId,
      title: rootTitle,
      description: paragraphs[0] ?? clean.slice(0, 200),
      color: NODE_COLOR_PALETTE[1],
      tags: extractKeywords(clean, 3),
      icon: '🧠',
      groupId: null,
      position2D: { x: 80, y: 240 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    },
  ];

  const edges: EdgeData[] = [];
  const bodySegments =
    paragraphs.length > 1 ? paragraphs.slice(1) : clean.split(/[,;]+/).slice(0, 6);

  bodySegments.forEach((seg, idx) => {
    const cleanedSeg = seg.trim();
    if (!cleanedSeg) return;
    const words = cleanedSeg.split(/\s+/);
    const shortTitle =
      words.length <= 7 ? cleanedSeg : `${words.slice(0, 7).join(' ')}…`;
    const color = NODE_COLOR_PALETTE[(idx + 2) % NODE_COLOR_PALETTE.length];
    const nid = `node-loc-${stamp}-${idx + 1}`;
    nodes.push({
      id: nid,
      boardId,
      title: shortTitle.slice(0, 90),
      description: words.length > 7 ? cleanedSeg : '',
      color,
      tags: extractKeywords(cleanedSeg, 2),
      groupId: null,
      position2D: { x: 380, y: 100 + idx * 110 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    });
    edges.push({
      id: `edge-loc-${stamp}-${idx + 1}`,
      boardId,
      sourceId: nodes[0].id,
      targetId: nid,
      type: 'hierarchy',
      direction: 'forward',
      color,
      updatedAt: now,
      syncStatus: 'dirty',
    });
  });

  // Auto-discover semantic cross-links among generated nodes
  for (let i = 1; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const shared = nodes[i].tags.find((tg) => nodes[j].tags.includes(tg));
      if (shared) {
        edges.push({
          id: `edge-loc-rel-${stamp}-${i}-${j}`,
          boardId,
          sourceId: nodes[i].id,
          targetId: nodes[j].id,
          label: `#${shared}`,
          type: 'relation',
          direction: 'both',
          color: '#A855F7',
          updatedAt: now,
          syncStatus: 'dirty',
        });
        break;
      }
    }
  }

  const laidOut = computeDagreLayout(nodes, edges, [], 'LR');
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
    })),
    edges,
    groups: [],
  };
}

export interface ExpandedIdeaItem {
  title: string;
  description: string;
  tags: string[];
}

export async function expandNodeIdeas(
  node: NodeData,
  _allNodes: NodeData[],
  style: 'brainstorm' | 'questions' | 'critique',
  locale: 'vi' | 'en',
  options?: { forceLocal?: boolean },
): Promise<ExpandedIdeaItem[]> {
  const cfg = loadAiConfig();
  const providerId = normalizeProviderMode(cfg.provider);
  const preset = getPresetForProvider(providerId);

  if (!options?.forceLocal && providerId !== 'local') {
    if (preset.isBridgeOnly) {
      throw new AiProviderError(
        providerId,
        locale === 'vi'
          ? 'Đây là cầu nối Copy/Import. Hãy chuyển sang Local AI hoặc cấu hình provider khác.'
          : 'This is a Copy/Import bridge connector. Switch to Local AI or another provider.',
      );
    }
    try {
      const prompt = `Generate 4 concise ${style} child sub-nodes for mindmap node "${node.title}" (notes: "${node.description ?? ''}") in ${locale === 'vi' ? 'Vietnamese' : 'English'}.
Return JSON: { "ideas": [{ "title": "...", "description": "...", "tags": ["..."] }] }`;
      const raw = await callLlmJson(prompt, cfg);
      const parsed = extractJsonBlock<{ ideas?: ExpandedIdeaItem[] }>(raw);
      if (Array.isArray(parsed.ideas) && parsed.ideas.length > 0) {
        return parsed.ideas.slice(0, 6).map((item) => ({
          title: String(item.title || 'Idea').slice(0, 100),
          description: String(item.description || ''),
          tags: Array.isArray(item.tags) ? item.tags.slice(0, 3) : [],
        }));
      }
      throw new Error(locale === 'vi' ? 'Không nhận được gợi ý hợp lệ.' : 'Empty ideas response.');
    } catch (err) {
      if (err instanceof AiProviderError) throw err;
      throw new AiProviderError(
        providerId,
        err instanceof Error ? err.message : 'Request failed',
      );
    }
  }

  const topic = node.title;
  if (locale === 'vi') {
    if (style === 'questions') {
      return [
        { title: `Tại sao "${topic}" quan trọng?`, description: 'Xác định giá trị cốt lõi và động lực.', tags: ['why'] },
        { title: `Triển khai "${topic}" như thế nào?`, description: 'Các bước thực thi và công cụ cần thiết.', tags: ['how'] },
        { title: `Rủi ro & giới hạn của "${topic}"?`, description: 'Điểm nghẽn cần lưu ý trước khi mở rộng.', tags: ['risk'] },
        { title: `Ví dụ thực tế về "${topic}"`, description: 'Trường hợp áp dụng cụ thể để đối chiếu.', tags: ['example'] },
      ];
    }
    if (style === 'critique') {
      return [
        { title: `Giả định ẩn sau "${topic}"`, description: 'Kiểm tra lại điều kiện tiên quyết có chắc chắn đúng không.', tags: ['assumption'] },
        { title: `Phương án thay thế cho "${topic}"`, description: 'Cách tiếp cận khác đơn giản hoặc hiệu quả hơn.', tags: ['alternative'] },
        { title: `Chi phí cơ hội khi chọn "${topic}"`, description: 'Nguồn lực thời gian, kỹ thuật phải đánh đổi.', tags: ['tradeoff'] },
        { title: `Cách kiểm chứng nhanh "${topic}"`, description: 'Thí nghiệm nhỏ để đo lường hiệu quả thực tế.', tags: ['validation'] },
      ];
    }
    return [
      { title: `Mục tiêu & Phạm vi: ${topic}`, description: 'Định nghĩa kết quả đầu ra mong muốn.', tags: ['goal'] },
      { title: `Thành phần chính của ${topic}`, description: 'Phân rã các khối chức năng hoặc khái niệm nền tảng.', tags: ['structure'] },
      { title: `Công cụ & Tài nguyên hỗ trợ`, description: 'Tài liệu, thư viện hoặc công cụ liên quan.', tags: ['resource'] },
      { title: `Kế hoạch hành động tiếp theo`, description: '- [ ] Bước 1: Thử nghiệm\n- [ ] Bước 2: Đánh giá', tags: ['action'] },
    ];
  }

  if (style === 'questions') {
    return [
      { title: `Why does "${topic}" matter?`, description: 'Clarify core value and motivation.', tags: ['why'] },
      { title: `How to execute "${topic}"?`, description: 'Concrete workflow and tooling needed.', tags: ['how'] },
      { title: `What are the failure modes?`, description: 'Bottlenecks and edge cases to mitigate.', tags: ['risk'] },
      { title: `Real-world case study`, description: 'Reference implementation or counter-example.', tags: ['example'] },
    ];
  }
  if (style === 'critique') {
    return [
      { title: `Hidden assumptions in "${topic}"`, description: 'Challenge prerequisites that may not hold.', tags: ['assumption'] },
      { title: `Simpler alternative approach`, description: 'What happens if we cut scope by 50%?', tags: ['alternative'] },
      { title: `Trade-offs & opportunity cost`, description: 'Time, maintenance, and complexity costs.', tags: ['tradeoff'] },
      { title: `Fastest validation test`, description: 'Small experiment to verify impact.', tags: ['validation'] },
    ];
  }
  return [
    { title: `Core Goals: ${topic}`, description: 'Define measurable outcomes and constraints.', tags: ['goal'] },
    { title: `Key Building Blocks`, description: 'Break down primary components or concepts.', tags: ['structure'] },
    { title: `Dependencies & Resources`, description: 'Tools, references, and prerequisites.', tags: ['resource'] },
    { title: `Next Action Steps`, description: '- [ ] Prototype\n- [ ] Review', tags: ['action'] },
  ];
}

export interface SuggestedRelation {
  sourceId: string;
  targetId: string;
  label: string;
  reason: string;
}

export async function discoverHiddenRelations(
  nodes: NodeData[],
  edges: EdgeData[],
  locale: 'vi' | 'en',
  options?: { forceLocal?: boolean },
): Promise<SuggestedRelation[]> {
  if (nodes.length < 2) return [];
  const existingPairs = new Set<string>();
  for (const e of edges) {
    existingPairs.add(`${e.sourceId}->${e.targetId}`);
    existingPairs.add(`${e.targetId}->${e.sourceId}`);
  }

  const cfg = loadAiConfig();
  const providerId = normalizeProviderMode(cfg.provider);
  const preset = getPresetForProvider(providerId);

  if (!options?.forceLocal && providerId !== 'local') {
    if (preset.isBridgeOnly) {
      throw new AiProviderError(
        providerId,
        locale === 'vi'
          ? 'Đây là cầu nối Copy/Import. Hãy chạy bằng Local AI hoặc cấu hình provider khác.'
          : 'This is a Copy/Import bridge connector. Run with Local AI or another provider.',
      );
    }
    try {
      const compactNodes = nodes.slice(0, 40).map((n) => ({
        id: n.id,
        title: n.title,
        tags: n.tags,
        notes: (n.description ?? '').slice(0, 120),
      }));
      const prompt = `Suggest up to 6 meaningful cross-connections between unconnected nodes in ${locale === 'vi' ? 'Vietnamese' : 'English'}.
Nodes: ${JSON.stringify(compactNodes)}
Existing pairs: ${JSON.stringify(edges.map((e) => [e.sourceId, e.targetId]))}
Return JSON: { "relations": [{ "sourceId": "...", "targetId": "...", "label": "short verb", "reason": "..." }] }`;
      const raw = await callLlmJson(prompt, cfg);
      const parsed = extractJsonBlock<{ relations?: SuggestedRelation[] }>(raw);
      const validIds = new Set(nodes.map((n) => n.id));
      if (Array.isArray(parsed.relations)) {
        const filtered = parsed.relations.filter(
          (r) =>
            validIds.has(r.sourceId) &&
            validIds.has(r.targetId) &&
            r.sourceId !== r.targetId &&
            !existingPairs.has(`${r.sourceId}->${r.targetId}`),
        );
        return filtered.slice(0, 6);
      }
      throw new Error(locale === 'vi' ? 'Phản hồi JSON không hợp lệ.' : 'Invalid relations JSON.');
    } catch (err) {
      if (err instanceof AiProviderError) throw err;
      throw new AiProviderError(
        providerId,
        err instanceof Error ? err.message : 'Request failed',
      );
    }
  }

  // Local TF / Tag / Wikilink similarity scoring
  const suggestions: Array<SuggestedRelation & { score: number }> = [];
  const tokenSets = new Map<string, Set<string>>();
  for (const n of nodes) {
    const toks = new Set(
      tokenize(`${n.title} ${n.description ?? ''} ${n.tags.join(' ')}`).filter(
        (w) => !STOP_WORDS.has(w),
      ),
    );
    tokenSets.set(n.id, toks);
  }

  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i];
      const b = nodes[j];
      if (existingPairs.has(`${a.id}->${b.id}`)) continue;

      const sharedTags = a.tags.filter((tg) =>
        b.tags.some((bt) => bt.toLowerCase() === tg.toLowerCase()),
      );
      const toksA = tokenSets.get(a.id)!;
      const toksB = tokenSets.get(b.id)!;
      const sharedTokens: string[] = [];
      for (const tok of toksA) {
        if (toksB.has(tok)) sharedTokens.push(tok);
      }

      const mentionsB = (a.description ?? '').toLowerCase().includes(b.title.toLowerCase());
      const mentionsA = (b.description ?? '').toLowerCase().includes(a.title.toLowerCase());

      const score =
        sharedTags.length * 3 +
        sharedTokens.length +
        (mentionsA || mentionsB ? 5 : 0);

      if (score >= 2) {
        const label =
          sharedTags[0]
            ? `#${sharedTags[0]}`
            : sharedTokens[0]
              ? sharedTokens[0]
              : locale === 'vi'
                ? 'liên quan'
                : 'relates to';
        const reason =
          sharedTags.length > 0
            ? locale === 'vi'
              ? `Chung thẻ #${sharedTags.join(', #')}`
              : `Shared tags: #${sharedTags.join(', #')}`
            : locale === 'vi'
              ? `Chung từ khóa: ${sharedTokens.slice(0, 3).join(', ')}`
              : `Shared terms: ${sharedTokens.slice(0, 3).join(', ')}`;

        suggestions.push({
          sourceId: a.id,
          targetId: b.id,
          label,
          reason,
          score,
        });
      }
    }
  }

  return suggestions
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map(({ sourceId, targetId, label, reason }) => ({ sourceId, targetId, label, reason }));
}

export interface GraphAnswerResult {
  answer: string;
  citedNodeIds: string[];
  externalCitations?: Array<{
    id: string;
    title: string;
    color: string;
    boardId: string;
  }>;
}

export async function askGraphQuestion(
  question: string,
  nodes: NodeData[],
  edges: EdgeData[],
  locale: 'vi' | 'en',
  contextNodes: NodeData[] = [],
  options?: { forceLocal?: boolean },
): Promise<GraphAnswerResult> {
  const combinedNodes = [...nodes, ...contextNodes];
  const qTokens = tokenize(question).filter((w) => !STOP_WORDS.has(w));
  const scored = combinedNodes
    .map((n) => {
      const hay = `${n.title} ${n.description ?? ''} ${n.tags.join(' ')}`.toLowerCase();
      let score = 0;
      for (const tok of qTokens) {
        if (n.title.toLowerCase().includes(tok)) score += 3;
        else if (hay.includes(tok)) score += 1;
      }
      return { node: n, score };
    })
    .sort((a, b) => b.score - a.score);

  const topNodes = (scored.some((s) => s.score > 0) ? scored.filter((s) => s.score > 0) : scored)
    .slice(0, 8)
    .map((s) => s.node);

  const activeNodeIds = new Set(nodes.map((n) => n.id));
  const contextNodeById = new Map(contextNodes.map((n) => [n.id, n]));

  const buildExternalCitations = (ids: string[]) =>
    ids
      .filter((id) => !activeNodeIds.has(id))
      .map((id) => contextNodeById.get(id))
      .filter((n): n is NodeData => Boolean(n && n.boardId))
      .map((n) => ({
        id: n.id,
        title: n.title,
        color: n.color,
        boardId: n.boardId!,
      }));

  const cfg = loadAiConfig();
  const providerId = normalizeProviderMode(cfg.provider);
  const preset = getPresetForProvider(providerId);

  if (!options?.forceLocal && providerId !== 'local' && topNodes.length > 0) {
    if (preset.isBridgeOnly) {
      throw new AiProviderError(
        providerId,
        locale === 'vi'
          ? 'Đây là cầu nối Copy/Import. Hãy chạy bằng Local AI hoặc cấu hình provider khác.'
          : 'This is a Copy/Import bridge connector. Run with Local AI or another provider.',
      );
    }
    try {
      const context = topNodes.map((n) => ({
        id: n.id,
        title: n.title,
        tags: n.tags,
        notes: (n.description ?? '').slice(0, 260),
      }));
      const relatedEdges = edges
        .filter((e) => topNodes.some((n) => n.id === e.sourceId || n.id === e.targetId))
        .slice(0, 12);

      const prompt = `Answer the user's question based strictly on this knowledge graph in ${locale === 'vi' ? 'Vietnamese' : 'English'}.
Question: ${question}
Relevant nodes: ${JSON.stringify(context)}
Related edges: ${JSON.stringify(relatedEdges)}
Return JSON: { "answer": "...", "citedNodeIds": ["id1", "id2"] }`;

      const raw = await callLlmJson(prompt, cfg);
      const parsed = extractJsonBlock<GraphAnswerResult>(raw);
      if (parsed.answer) {
        const rawCited = Array.isArray(parsed.citedNodeIds)
          ? parsed.citedNodeIds
          : topNodes.map((n) => n.id);
        return {
          answer: parsed.answer,
          citedNodeIds: rawCited.filter((id) => activeNodeIds.has(id)),
          externalCitations: buildExternalCitations(rawCited),
        };
      }
      throw new Error(locale === 'vi' ? 'Mô hình không trả về câu trả lời.' : 'Empty answer.');
    } catch (err) {
      if (err instanceof AiProviderError) throw err;
      throw new AiProviderError(
        providerId,
        err instanceof Error ? err.message : 'Request failed',
      );
    }
  }

  if (topNodes.length === 0) {
    return {
      answer:
        locale === 'vi'
          ? 'Bảng hiện tại chưa có node nào để phân tích.'
          : 'The current board has no nodes to analyze.',
      citedNodeIds: [],
      externalCitations: [],
    };
  }

  const lines = topNodes.map((n) => {
    const connCount = edges.filter((e) => e.sourceId === n.id || e.targetId === n.id).length;
    const desc = (n.description ?? '').trim().slice(0, 120);
    return `• **${n.title}** (${connCount} ${locale === 'vi' ? 'liên kết' : 'links'})${desc ? `: ${desc}` : ''}`;
  });

  const intro =
    locale === 'vi'
      ? `Tìm thấy ${topNodes.length} node liên quan nhất trong đồ thị:`
      : `Found ${topNodes.length} most relevant nodes in your graph:`;

  const topIds = topNodes.map((n) => n.id);
  return {
    answer: `${intro}\n\n${lines.join('\n')}`,
    citedNodeIds: topIds.filter((id) => activeNodeIds.has(id)),
    externalCitations: buildExternalCitations(topIds),
  };
}

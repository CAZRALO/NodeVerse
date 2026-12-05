import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BoardData, EdgeData, NodeData } from '../../types/graph';
import {
  AI_PROVIDER_PRESETS,
  AiProviderError,
  askGraphQuestion,
  buildAntigravityPromptBridge,
  buildNotebookLmSourcePack,
  callLlmJson,
  discoverHiddenRelations,
  expandNodeIdeas,
  fetchProviderModels,
  generateGraphFromText,
  loadAiConnectorsState,
  normalizeProviderMode,
  parseExternalBridgeOutput,
  setActiveAiProvider,
  updateProviderConfig,
} from '../aiService';
import {
  computeCrossBoardBridges,
  computeHiddenBySubtreeCollapse,
  computePresentationOrder,
} from '../graphGeometry';
import {
  buildExportFreeMind,
  buildExportOpml,
  parseFreeMindToGraph,
  parseMermaidToGraph,
  parseNotebookLmToGraph,
  parseOpmlToGraph,
} from '../mindmapConnectors';

describe('AI Service (local heuristic engine) & Graph Upgrades', () => {
  it('generates structured graph from plain text and markdown outlines', async () => {
    const res = await generateGraphFromText(
      'Architecture Overview. Microservices communicate via event bus. Database handles persistence and caching.',
      { locale: 'en' },
    );
    expect(res.nodes.length).toBeGreaterThanOrEqual(2);
    expect(res.edges.some((e) => e.type === 'hierarchy')).toBe(true);
  });

  it('expands node ideas, discovers hidden relations, and answers graph questions', async () => {
    const now = Date.now();
    const nodes: NodeData[] = [
      {
        id: 'n1',
        title: 'Frontend React',
        description: 'UI components with state management and caching',
        color: '#38BDF8',
        tags: ['performance', 'ui'],
        position2D: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n2',
        title: 'API Gateway',
        description: 'Routing and response caching layer',
        color: '#22C55E',
        tags: ['performance', 'backend'],
        position2D: { x: 300, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges: EdgeData[] = [];

    const ideas = await expandNodeIdeas(nodes[0], nodes, 'brainstorm', 'en');
    expect(ideas).toHaveLength(4);

    const hidden = await discoverHiddenRelations(nodes, edges, 'en');
    expect(hidden.length).toBeGreaterThanOrEqual(1);
    expect(hidden[0].sourceId).toBe('n1');
    expect(hidden[0].targetId).toBe('n2');

    const qa = await askGraphQuestion('Where is caching handled?', nodes, edges, 'en');
    expect(qa.citedNodeIds.length).toBeGreaterThanOrEqual(1);
    expect(qa.answer).toContain('Frontend React');
  });

  it('computes hidden descendants on subtree collapse, presentation order, and cross-board bridges', () => {
    const now = Date.now();
    const nodes: NodeData[] = [
      {
        id: 'root',
        boardId: 'b1',
        title: 'Root',
        collapsed: true,
        color: '#38BDF8',
        tags: ['ai'],
        position2D: { x: 0, y: 100 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'child',
        boardId: 'b1',
        title: 'Child',
        color: '#38BDF8',
        tags: [],
        position2D: { x: 250, y: 100 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'grandchild',
        boardId: 'b1',
        title: 'Grandchild',
        color: '#38BDF8',
        tags: [],
        position2D: { x: 500, y: 100 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'other',
        boardId: 'b2',
        title: 'Other Board Node',
        description: 'References [[Root]]',
        color: '#22C55E',
        tags: ['ai'],
        position2D: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges: EdgeData[] = [
      {
        id: 'e1',
        boardId: 'b1',
        sourceId: 'root',
        targetId: 'child',
        type: 'hierarchy',
        direction: 'forward',
        updatedAt: now,
      },
      {
        id: 'e2',
        boardId: 'b1',
        sourceId: 'child',
        targetId: 'grandchild',
        type: 'hierarchy',
        direction: 'forward',
        updatedAt: now,
      },
    ];

    const collapsed = computeHiddenBySubtreeCollapse(nodes.slice(0, 3), edges);
    expect(collapsed.hiddenNodeIds.has('child')).toBe(true);
    expect(collapsed.hiddenNodeIds.has('grandchild')).toBe(true);
    expect(collapsed.hiddenCounts.get('root')).toBe(2);

    const order = computePresentationOrder(nodes.slice(0, 3), edges);
    expect(order).toEqual(['root', 'child', 'grandchild']);

    const boards: BoardData[] = [
      { id: 'b1', name: 'B1', color: '#38BDF8', createdAt: now, updatedAt: now },
      { id: 'b2', name: 'B2', color: '#22C55E', createdAt: now, updatedAt: now },
    ];
    const bridges = computeCrossBoardBridges(boards, nodes);
    expect(bridges).toHaveLength(1);
    expect(bridges[0].sourceNodeId).toBe('other');
    expect(bridges[0].targetNodeId).toBe('root');
  });
});

describe('Multi-Provider AI & Mindmap Connectors', () => {
  const originalFetch = globalThis.fetch;
  const originalStorage = (globalThis as { localStorage?: Storage }).localStorage;

  afterEach(() => {
    globalThis.fetch = originalFetch;
    if (originalStorage) {
      (globalThis as { localStorage?: Storage }).localStorage = originalStorage;
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
    vi.restoreAllMocks();
  });

  function installMemoryStorage(): void {
    const map = new Map<string, string>();
    (globalThis as { localStorage?: Storage }).localStorage = {
      get length() {
        return map.size;
      },
      clear: () => map.clear(),
      getItem: (k: string) => map.get(k) ?? null,
      key: (i: number) => Array.from(map.keys())[i] ?? null,
      removeItem: (k: string) => {
        map.delete(k);
      },
      setItem: (k: string, v: string) => {
        map.set(k, v);
      },
    };
  }

  it('includes all 10 connectors and persists per-provider configs + openai alias normalization', () => {
    installMemoryStorage();
    const ids = AI_PROVIDER_PRESETS.map((p) => p.id);
    expect(ids).toEqual([
      'claude',
      'chatgpt',
      'gemini',
      'grok',
      'deepseek',
      'kimi',
      'ollama',
      'antigravity',
      'notebooklm',
      'local',
    ]);
    expect(normalizeProviderMode('openai')).toBe('chatgpt');

    updateProviderConfig('claude', { apiKey: 'sk-ant-test', model: 'claude-3-7-sonnet-latest' });
    updateProviderConfig('ollama', { baseUrl: 'http://127.0.0.1:11434', model: 'qwen2.5:14b' });
    setActiveAiProvider('claude');

    const loaded = loadAiConnectorsState();
    expect(loaded.activeProvider).toBe('claude');
    expect(loaded.configs.claude.apiKey).toBe('sk-ant-test');
    expect(loaded.configs.ollama.model).toBe('qwen2.5:14b');
  });

  it('routes REST protocols properly for Claude, Gemini, Ollama (chat + /api/tags), and OpenAI-compatible providers', async () => {
    const seenCalls: Array<{ url: string; headers: Record<string, string>; body?: string }> = [];

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input.toString();
      const headersObj: Record<string, string> = {};
      if (init?.headers && typeof init.headers === 'object' && !Array.isArray(init.headers)) {
        Object.entries(init.headers as Record<string, string>).forEach(([k, v]) => {
          headersObj[k.toLowerCase()] = v;
        });
      }
      seenCalls.push({ url, headers: headersObj, body: typeof init?.body === 'string' ? init.body : undefined });

      if (url.includes('/api/tags')) {
        return new Response(
          JSON.stringify({
            models: [
              { name: 'llama3.2:latest', size: 2_100_000_000 },
              { name: 'deepseek-r1:8b', size: 4_800_000_000 },
            ],
          }),
          { status: 200 },
        );
      }
      if (url.includes('api.anthropic.com')) {
        return new Response(JSON.stringify({ content: [{ text: '{"ok":"claude"}' }] }), { status: 200 });
      }
      if (url.includes('generativelanguage.googleapis.com')) {
        return new Response(
          JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"ok":"gemini"}' }] } }] }),
          { status: 200 },
        );
      }
      if (url.endsWith('/api/chat')) {
        return new Response(JSON.stringify({ message: { content: '{"ok":"ollama"}' } }), { status: 200 });
      }
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"ok":"openai-compat"}' } }] }),
        { status: 200 },
      );
    }) as typeof fetch;

    const claudeOut = await callLlmJson('hi', {
      provider: 'claude',
      apiKey: 'sk-ant-123',
      baseUrl: 'https://api.anthropic.com/v1',
      model: 'claude-sonnet-4-20250514',
    });
    expect(claudeOut).toBe('{"ok":"claude"}');
    expect(seenCalls[0].headers['x-api-key']).toBe('sk-ant-123');
    expect(seenCalls[0].headers['anthropic-dangerous-direct-browser-access']).toBe('true');

    const geminiOut = await callLlmJson('hi', {
      provider: 'gemini',
      apiKey: 'AIza-test',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-2.5-flash',
    });
    expect(geminiOut).toBe('{"ok":"gemini"}');
    expect(seenCalls[1].url).toContain('key=AIza-test');

    const ollamaOut = await callLlmJson('hi', {
      provider: 'ollama',
      apiKey: '',
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2',
    });
    expect(ollamaOut).toBe('{"ok":"ollama"}');
    expect(seenCalls[2].url).toBe('http://localhost:11434/api/chat');

    const discovered = await fetchProviderModels('ollama', {
      apiKey: '',
      baseUrl: 'http://localhost:11434',
      model: 'llama3.2',
    });
    expect(discovered.ok).toBe(true);
    expect(discovered.models.map((m) => m.id)).toEqual(['llama3.2:latest', 'deepseek-r1:8b']);

    for (const provider of ['chatgpt', 'grok', 'deepseek', 'kimi', 'antigravity'] as const) {
      const out = await callLlmJson('hi', {
        provider,
        apiKey: 'sk-test',
        baseUrl: `https://${provider}.example.com/v1`,
        model: `${provider}-model`,
      });
      expect(out).toBe('{"ok":"openai-compat"}');
    }
  });

  it('builds NotebookLM / Antigravity bridges, parses external outputs, OPML, FreeMind, Mermaid, and Mindmap portals', () => {
    const now = Date.now();
    const nodes: NodeData[] = [
      {
        id: 'n-root',
        boardId: 'b1',
        title: 'AI Agents',
        description: 'Core architecture',
        color: '#38BDF8',
        tags: ['agents', 'llm'],
        position2D: { x: 0, y: 0 },
        linkedBoardId: 'b2',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n-child',
        boardId: 'b1',
        title: 'Memory Store',
        color: '#22C55E',
        tags: ['rag'],
        position2D: { x: 250, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges: EdgeData[] = [
      {
        id: 'e1',
        boardId: 'b1',
        sourceId: 'n-root',
        targetId: 'n-child',
        type: 'hierarchy',
        direction: 'forward',
        updatedAt: now,
      },
    ];

    const pack = buildNotebookLmSourcePack('AI Board', nodes, edges, [], 'en');
    expect(pack).toContain('NodeVerse Knowledge Source Pack: AI Board');
    expect(pack).toContain('AI Agents');

    const promptBridge = buildAntigravityPromptBridge('AI Board', nodes, edges, 'expand', 'en');
    expect(promptBridge).toContain('AI Agents');
    expect(promptBridge).toContain('Return strictly JSON');

    const opml = buildExportOpml(nodes, edges, 'AI Board');
    const parsedOpml = parseOpmlToGraph(opml, 'b1');
    expect(parsedOpml.ok).toBe(true);
    if (parsedOpml.ok) {
      expect(parsedOpml.payload.nodes.map((n) => n.title)).toEqual(['AI Agents', 'Memory Store']);
      expect(parsedOpml.payload.edges).toHaveLength(1);
    }

    const mm = buildExportFreeMind(nodes, edges, 'AI Board');
    const parsedMm = parseFreeMindToGraph(mm, 'b1');
    expect(parsedMm.ok).toBe(true);
    if (parsedMm.ok) {
      expect(parsedMm.payload.nodes.map((n) => n.title)).toEqual(['AI Agents', 'Memory Store']);
      expect(parsedMm.payload.edges).toHaveLength(1);
    }

    const mermaidMindmap = `mindmap\n  root((Central Hub))\n    Research\n      NotebookLM\n    Inference\n      Ollama`;
    const parsedMermaid = parseMermaidToGraph(mermaidMindmap, 'b1');
    expect(parsedMermaid.ok).toBe(true);
    if (parsedMermaid.ok) {
      expect(parsedMermaid.payload.nodes.length).toBeGreaterThanOrEqual(5);
      expect(parsedMermaid.payload.edges.length).toBeGreaterThanOrEqual(4);
    }

    const nlmNotes = `Study Guide: LLM Routing\n* Router Design: Routes requests cleanly [1]\n- Caching Layer\n  - Semantic Cache`;
    const parsedNlm = parseNotebookLmToGraph(nlmNotes, 'b1');
    expect(parsedNlm.ok).toBe(true);
    if (parsedNlm.ok) {
      expect(parsedNlm.payload.nodes.length).toBeGreaterThanOrEqual(3);
    }

    const bridgeJson = parseExternalBridgeOutput(
      '```json\n{"nodes":[{"id":"a","title":"Planner"},{"id":"b","title":"Executor"}],"edges":[{"sourceId":"a","targetId":"b","type":"hierarchy"}]}\n```',
      'b1',
    );
    expect(bridgeJson.ok).toBe(true);
    if (bridgeJson.ok) {
      expect(bridgeJson.payload.nodes).toHaveLength(2);
      expect(bridgeJson.payload.edges).toHaveLength(1);
    }

    const boards: BoardData[] = [
      { id: 'b1', name: 'Board 1', color: '#38BDF8', createdAt: now, updatedAt: now },
      { id: 'b2', name: 'Deep Dive Board', color: '#818CF8', createdAt: now, updatedAt: now },
    ];
    const targetNode: NodeData = {
      id: 'b2-root',
      boardId: 'b2',
      title: 'Deep Dive Board',
      color: '#818CF8',
      tags: [],
      position2D: { x: 0, y: 0 },
      createdAt: now,
      updatedAt: now,
    };
    const portalBridges = computeCrossBoardBridges(boards, [nodes[0], targetNode]);
    expect(portalBridges.some((b) => b.sourceNodeId === 'n-root' && b.targetNodeId === 'b2-root' && b.reason.includes('Mindmap'))).toBe(true);
  });

  it('throws AiProviderError transparently on external failure unless forceLocal is true and marks notebooklm as bridge-only', async () => {
    installMemoryStorage();
    const notebookPreset = AI_PROVIDER_PRESETS.find((p) => p.id === 'notebooklm');
    expect(notebookPreset?.isBridgeOnly).toBe(true);

    updateProviderConfig('chatgpt', { apiKey: 'sk-bad', model: 'gpt-4o-mini' });
    setActiveAiProvider('chatgpt');

    globalThis.fetch = (async () => new Response('unauthorized', { status: 401 })) as typeof fetch;

    const now = Date.now();
    const sampleNodes: NodeData[] = [
      {
        id: 'n1',
        title: 'Frontend Cache',
        description: 'Uses Redis and IndexedDB caching',
        color: '#38BDF8',
        tags: ['cache'],
        position2D: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n2',
        title: 'API Cache',
        description: 'Response caching layer',
        color: '#22C55E',
        tags: ['cache'],
        position2D: { x: 250, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
    ];

    await expect(generateGraphFromText('Topic A. Topic B.', { locale: 'en' })).rejects.toBeInstanceOf(
      AiProviderError,
    );
    await expect(
      expandNodeIdeas(sampleNodes[0], sampleNodes, 'brainstorm', 'en'),
    ).rejects.toBeInstanceOf(AiProviderError);
    await expect(discoverHiddenRelations(sampleNodes, [], 'en')).rejects.toBeInstanceOf(
      AiProviderError,
    );
    await expect(askGraphQuestion('How does caching work?', sampleNodes, [], 'en')).rejects.toBeInstanceOf(
      AiProviderError,
    );

    // Explicit forceLocal fallback succeeds without calling fetch
    const localGen = await generateGraphFromText('Topic A. Topic B.', {
      locale: 'en',
      forceLocal: true,
    });
    expect(localGen.nodes.length).toBeGreaterThanOrEqual(2);

    const localIdeas = await expandNodeIdeas(sampleNodes[0], sampleNodes, 'brainstorm', 'en', {
      forceLocal: true,
    });
    expect(localIdeas).toHaveLength(4);

    const localRels = await discoverHiddenRelations(sampleNodes, [], 'en', { forceLocal: true });
    expect(localRels.length).toBeGreaterThanOrEqual(1);

    const localQa = await askGraphQuestion('How does caching work?', sampleNodes, [], 'en', [], {
      forceLocal: true,
    });
    expect(localQa.citedNodeIds).toContain('n1');
  });
});

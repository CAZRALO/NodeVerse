import {
  DEFAULT_BOARD_ID,
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GroupData,
  type NodeData,
} from '../types/graph';
import { computeDagreLayout } from './autoLayout';
import { parseMarkdownOutlineToGraph } from './exportImport';

export type AiProviderMode = 'local' | 'gemini' | 'openai';

export interface AiConfig {
  provider: AiProviderMode;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const AI_CONFIG_KEY = 'nodeverse_ai_config_v1';

export function getDefaultAiConfig(): AiConfig {
  return {
    provider: 'local',
    apiKey: '',
    model: 'gemini-2.5-flash',
    baseUrl: 'https://api.openai.com/v1',
  };
}

export function loadAiConfig(): AiConfig {
  const def = getDefaultAiConfig();
  try {
    if (typeof localStorage === 'undefined') return def;
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<AiConfig>;
    return {
      provider:
        parsed.provider === 'gemini' || parsed.provider === 'openai' || parsed.provider === 'local'
          ? parsed.provider
          : 'local',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model: typeof parsed.model === 'string' && parsed.model ? parsed.model : def.model,
      baseUrl: typeof parsed.baseUrl === 'string' && parsed.baseUrl ? parsed.baseUrl : def.baseUrl,
    };
  } catch {
    return def;
  }
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
    }
  } catch {
    // ignore storage errors
  }
}

async function callLlmJson(prompt: string, cfg: AiConfig): Promise<string> {
  if (cfg.provider === 'gemini') {
    if (!cfg.apiKey.trim()) throw new Error('Gemini API key is required.');
    const model = cfg.model.trim() || 'gemini-2.5-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey.trim())}`;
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

  if (cfg.provider === 'openai') {
    const base = cfg.baseUrl.replace(/\/+$/, '') || 'https://api.openai.com/v1';
    const model = cfg.model.trim() || 'gpt-4o-mini';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.apiKey.trim()) {
      headers.Authorization = `Bearer ${cfg.apiKey.trim()}`;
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

  throw new Error('Local provider does not call external LLM.');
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
  options: { locale: 'vi' | 'en'; mode?: 'mindmap' | 'concept'; boardId?: string },
): Promise<{ nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] }> {
  const clean = rawText.trim();
  if (!clean) {
    throw new Error(options.locale === 'vi' ? 'Vui lòng nhập nội dung văn bản.' : 'Please enter source text.');
  }

  const cfg = loadAiConfig();
  const boardId = options.boardId ?? DEFAULT_BOARD_ID;

  if (cfg.provider !== 'local') {
    try {
      const prompt = `Convert the following text into a structured mindmap & knowledge graph in ${options.locale === 'vi' ? 'Vietnamese' : 'English'}.
Return JSON with shape:
{
  "nodes": [{ "id": "n1", "title": "Short title", "description": "Optional note", "tags": ["tag1"], "group": "Optional group name", "icon": "Optional single emoji" }],
  "edges": [{ "sourceId": "n1", "targetId": "n2", "type": "hierarchy" | "relation", "label": "optional relation label" }]
}
Text:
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
    } catch {
      // Fall back cleanly to local heuristic engine if API fails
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
  const bodySegments = paragraphs.length > 1 ? paragraphs.slice(1) : clean.split(/[,;]+/).slice(0, 6);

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
): Promise<ExpandedIdeaItem[]> {
  const cfg = loadAiConfig();
  if (cfg.provider !== 'local') {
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
    } catch {
      // fallback to local templates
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
): Promise<SuggestedRelation[]> {
  if (nodes.length < 2) return [];
  const existingPairs = new Set<string>();
  for (const e of edges) {
    existingPairs.add(`${e.sourceId}->${e.targetId}`);
    existingPairs.add(`${e.targetId}->${e.sourceId}`);
  }

  const cfg = loadAiConfig();
  if (cfg.provider !== 'local') {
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
        if (filtered.length > 0) return filtered.slice(0, 6);
      }
    } catch {
      // fallback to local similarity scoring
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
}

export async function askGraphQuestion(
  question: string,
  nodes: NodeData[],
  edges: EdgeData[],
  locale: 'vi' | 'en',
): Promise<GraphAnswerResult> {
  const qTokens = tokenize(question).filter((w) => !STOP_WORDS.has(w));
  const scored = nodes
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
    .slice(0, 6)
    .map((s) => s.node);

  const cfg = loadAiConfig();
  if (cfg.provider !== 'local' && topNodes.length > 0) {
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
        const validIds = new Set(nodes.map((n) => n.id));
        return {
          answer: parsed.answer,
          citedNodeIds: Array.isArray(parsed.citedNodeIds)
            ? parsed.citedNodeIds.filter((id) => validIds.has(id))
            : topNodes.map((n) => n.id),
        };
      }
    } catch {
      // fall back to local synthesis
    }
  }

  if (topNodes.length === 0) {
    return {
      answer:
        locale === 'vi'
          ? 'Bảng hiện tại chưa có node nào để phân tích.'
          : 'The current board has no nodes to analyze.',
      citedNodeIds: [],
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

  return {
    answer: `${intro}\n\n${lines.join('\n')}`,
    citedNodeIds: topNodes.map((n) => n.id),
  };
}

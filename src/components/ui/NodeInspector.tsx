import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CornerDownRight,
  Eye,
  Folder,
  GitFork,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { NODE_COLOR_PALETTE, type NodeData, type NodeStatus } from '../../types/graph';
import { computeNodeConnections } from '../../utils/graphGeometry';
import { BasicMarkdown } from '../../utils/markdown';
import { navigateToGraphNode } from '../../utils/nodeNavigation';
import { isValidHttpsOrLocalUrl, sanitizeHexColor } from '../../utils/validation';

const CURATED_ICONS = ['💡', '🎯', '📌', '🚀', '📚', '⚙️', '🔥', '✅'] as const;

export function NodeInspector({ node }: { node: NodeData }): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';

  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const switchBoard = useGraphStore((s) => s.switchBoard);
  const viewMode = useGraphStore((s) => s.viewMode);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const updateNode = useGraphStore((s) => s.updateNode);
  const addNode = useGraphStore((s) => s.addNode);
  const addEdge = useGraphStore((s) => s.addEdge);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const focusNodeIn3D = useGraphStore((s) => s.focusNodeIn3D);

  const [tagInput, setTagInput] = useState('');
  const [noteTab, setNoteTab] = useState<'edit' | 'preview'>('edit');
  const [urlError, setUrlError] = useState<string | null>(null);

  const connections = useMemo(
    () => computeNodeConnections(node.id, nodes, edges),
    [node.id, nodes, edges],
  );

  const navigateToNode = (targetId: string) => {
    navigateToGraphNode(targetId, true);
  };

  const handleAddTag = () => {
    const clean = tagInput.trim().replace(/^#/, '');
    if (!clean) return;
    if (!node.tags.includes(clean)) {
      updateNode(node.id, { tags: [...node.tags, clean] });
    }
    setTagInput('');
  };

  const handleToggleCheckbox = (lineIdx: number) => {
    if (readOnlyPreview) return;
    const lines = (node.description ?? '').split(/\r?\n/);
    const line = lines[lineIdx];
    if (!line) return;
    if (/^\s*[-*]\s+\[\s\]\s+/.test(line)) {
      lines[lineIdx] = line.replace(/\[\s\]/, '[x]');
    } else if (/^\s*[-*]\s+\[[xX]\]\s+/.test(line)) {
      lines[lineIdx] = line.replace(/\[[xX]\]/, '[ ]');
    }
    updateNode(node.id, { description: lines.join('\n') });
  };

  const handleWikilinkClick = (title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const existing = nodes.find((n) => n.title.trim().toLowerCase() === clean.toLowerCase());
    if (existing) {
      navigateToNode(existing.id);
      return;
    }
    if (readOnlyPreview) return;
    const created = addNode(
      { x: node.position2D.x + 280, y: node.position2D.y + 60 },
      { title: clean, color: node.color },
    );
    addEdge(node.id, created.id, { type: 'relation', direction: 'forward', label: 'wikilink' });
  };

  const handleUrlChange = (val: string) => {
    const trimmed = val.trim();
    if (!trimmed) {
      setUrlError(null);
      updateNode(node.id, { url: undefined });
      return;
    }
    if (!isValidHttpsOrLocalUrl(trimmed)) {
      setUrlError(isVi ? 'URL phải bắt đầu bằng https:// hoặc http://' : 'URL must start with https:// or http://');
      updateNode(node.id, { url: trimmed });
      return;
    }
    setUrlError(null);
    updateNode(node.id, { url: trimmed });
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="node-title-input" className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.nodeInspector.titleLabel}
        </label>
        <input
          id="node-title-input"
          type="text"
          disabled={Boolean(readOnlyPreview)}
          value={node.title}
          onChange={(e) => updateNode(node.id, { title: e.target.value })}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-sm font-medium text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none disabled:opacity-60"
        />
      </div>

      {/* Icon & Status row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
            {isVi ? 'Biểu tượng' : 'Icon'}
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {CURATED_ICONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                disabled={Boolean(readOnlyPreview)}
                onClick={() => updateNode(node.id, { icon: node.icon === emoji ? undefined : emoji })}
                className={`flex h-7 w-7 items-center justify-center rounded-lg border text-sm transition ${
                  node.icon === emoji
                    ? 'border-[var(--nv-accent)] bg-sky-500/15'
                    : 'border-[var(--nv-border)] bg-[var(--nv-surface)] hover:bg-[var(--nv-hover)]'
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="node-status-select" className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
            {isVi ? 'Trạng thái' : 'Status'}
          </label>
          <select
            id="node-status-select"
            disabled={Boolean(readOnlyPreview)}
            value={node.status ?? 'none'}
            onChange={(e) => updateNode(node.id, { status: e.target.value as NodeStatus })}
            className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          >
            <option value="none">{isVi ? 'Không đặt' : 'None'}</option>
            <option value="todo">{isVi ? 'Cần làm (Todo)' : 'To do'}</option>
            <option value="in-progress">{isVi ? 'Đang làm (In progress)' : 'In progress'}</option>
            <option value="done">{isVi ? 'Hoàn thành (Done)' : 'Done'}</option>
          </select>
        </div>
      </div>

      {/* Color Picker */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.nodeInspector.colorLabel}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {NODE_COLOR_PALETTE.map((color) => {
            const active = node.color.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={color}
                type="button"
                disabled={Boolean(readOnlyPreview)}
                onClick={() => updateNode(node.id, { color })}
                aria-label={t.nodeInspector.selectColorAria(color)}
                aria-pressed={active}
                style={{ backgroundColor: color }}
                className={`h-6 w-6 rounded-full transition ${
                  active
                    ? 'scale-110 ring-2 ring-[var(--nv-text)] ring-offset-2 ring-offset-[var(--nv-surface)]'
                    : 'opacity-80 hover:opacity-100'
                }`}
              />
            );
          })}
          <label className="ml-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-1 text-[11px] text-[var(--nv-text-muted)] hover:border-[var(--nv-border-strong)]">
            <span>{t.nodeInspector.customColor}</span>
            <input
              type="color"
              disabled={Boolean(readOnlyPreview)}
              value={sanitizeHexColor(node.color)}
              onChange={(e) => updateNode(node.id, { color: e.target.value })}
              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              aria-label={t.nodeInspector.customColorAria}
            />
          </label>
        </div>
      </div>

      {/* External URL */}
      <div>
        <label htmlFor="node-url-input" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--nv-text-muted)]">
          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
          {isVi ? 'Liên kết URL' : 'Reference URL'}
        </label>
        <input
          id="node-url-input"
          type="url"
          disabled={Boolean(readOnlyPreview)}
          value={node.url ?? ''}
          placeholder="https://..."
          onChange={(e) => handleUrlChange(e.target.value)}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
        />
        {urlError && <p className="mt-1 text-[11px] text-rose-500">{urlError}</p>}
      </div>

      {/* Group assignment */}
      <div>
        <label htmlFor="node-group-select" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--nv-text-muted)]">
          <Folder className="h-3.5 w-3.5" aria-hidden="true" />
          {t.nodeInspector.groupLabel}
        </label>
        <select
          id="node-group-select"
          disabled={Boolean(readOnlyPreview)}
          value={node.groupId ?? ''}
          onChange={(e) => updateNode(node.id, { groupId: e.target.value || null })}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
        >
          <option value="">{t.nodeInspector.noGroup}</option>
          {groups.map((grp) => (
            <option key={grp.id} value={grp.id}>
              {grp.name}
            </option>
          ))}
        </select>
      </div>

      {/* Mindmap Portal (cross-board link) */}
      <div>
        <label htmlFor="node-portal-select" className="mb-1.5 flex items-center justify-between gap-1.5 text-xs font-medium text-[var(--nv-text-muted)]">
          <span className="flex items-center gap-1.5">
            <GitFork className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
            {isVi ? 'Liên kết Mindmap khác (Portal)' : 'Link to Mindmap (Portal)'}
          </span>
          {node.linkedBoardId && boards.some((b) => b.id === node.linkedBoardId) && (
            <button
              type="button"
              onClick={() => void switchBoard(node.linkedBoardId!)}
              className="text-[11px] font-semibold text-indigo-400 hover:underline"
            >
              {isVi ? 'Mở ngay ↗' : 'Open ↗'}
            </button>
          )}
        </label>
        <select
          id="node-portal-select"
          disabled={Boolean(readOnlyPreview)}
          value={node.linkedBoardId ?? ''}
          onChange={(e) => updateNode(node.id, { linkedBoardId: e.target.value || undefined })}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-indigo-500 focus:outline-none"
        >
          <option value="">{isVi ? '— Không liên kết mindmap —' : '— No mindmap portal —'}</option>
          {boards
            .filter((b) => b.id !== activeBoardId)
            .map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
        </select>
      </div>

      {/* Tags */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.nodeInspector.tagsLabel}
        </span>
        <div className="flex gap-1.5">
          <input
            type="text"
            disabled={Boolean(readOnlyPreview)}
            value={tagInput}
            placeholder={t.nodeInspector.tagPlaceholder}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddTag();
              }
            }}
            className="min-w-0 flex-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          />
          <button
            type="button"
            disabled={Boolean(readOnlyPreview)}
            onClick={handleAddTag}
            aria-label={t.nodeInspector.addTagAria}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {node.tags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {node.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2 py-0.5 font-mono text-[11px] text-[var(--nv-text)]"
              >
                #{tag}
                {!readOnlyPreview && (
                  <button
                    type="button"
                    onClick={() =>
                      updateNode(node.id, { tags: node.tags.filter((tg) => tg !== tag) })
                    }
                    aria-label={t.nodeInspector.removeTagAria(tag)}
                    className="text-[var(--nv-text-muted)] hover:text-rose-500"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Markdown description */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-medium text-[var(--nv-text-muted)]">
            {t.nodeInspector.notesLabel}
          </span>
          <div className="inline-flex rounded-lg border border-[var(--nv-border)] bg-[var(--nv-muted)] p-0.5">
            <button
              type="button"
              onClick={() => setNoteTab('edit')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                noteTab === 'edit'
                  ? 'bg-[var(--nv-surface)] text-[var(--nv-text)] shadow-sm'
                  : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
              }`}
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              {t.nodeInspector.tabEdit}
            </button>
            <button
              type="button"
              onClick={() => setNoteTab('preview')}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                noteTab === 'preview'
                  ? 'bg-[var(--nv-surface)] text-[var(--nv-text)] shadow-sm'
                  : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
              }`}
            >
              <Eye className="h-3 w-3" aria-hidden="true" />
              {t.nodeInspector.tabPreview}
            </button>
          </div>
        </div>

        {noteTab === 'edit' ? (
          <textarea
            rows={5}
            disabled={Boolean(readOnlyPreview)}
            value={node.description ?? ''}
            placeholder={t.nodeInspector.notesPlaceholder}
            onChange={(e) => updateNode(node.id, { description: e.target.value })}
            className="nexus-scroll w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 text-xs leading-relaxed text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          />
        ) : (
          <div className="nexus-scroll min-h-[104px] max-h-48 overflow-y-auto rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3">
            <BasicMarkdown
              content={node.description}
              emptyLabel={t.nodeInspector.emptyMarkdown}
              onToggleCheckbox={handleToggleCheckbox}
              onWikilinkClick={handleWikilinkClick}
            />
          </div>
        )}
      </div>

      {/* Obsidian-style Connections & Backlinks */}
      <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]/45 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nv-text)]">
            <Link2 className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
            {t.studio.connectionsTitle}
          </span>
          <span className="font-mono text-[10px] text-[var(--nv-text-subtle)]">
            {connections.incoming.length +
              connections.outgoing.length +
              connections.wikilinkBacklinks.length}
          </span>
        </div>

        {connections.incoming.length === 0 &&
        connections.outgoing.length === 0 &&
        connections.wikilinkBacklinks.length === 0 &&
        connections.wikilinkTargets.length === 0 ? (
          <p className="text-[11px] text-[var(--nv-text-subtle)]">{t.studio.noConnections}</p>
        ) : (
          <div className="space-y-2.5 text-[11px]">
            {connections.incoming.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-subtle)]">
                  {t.studio.incomingEdges}
                </div>
                <div className="flex flex-wrap gap-1">
                  {connections.incoming.map(({ edge, node: src }) => (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => navigateToNode(src.id)}
                      className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-0.5 text-[var(--nv-text)] transition hover:border-[var(--nv-accent)]"
                    >
                      <ArrowLeft className="h-2.5 w-2.5 shrink-0 text-[var(--nv-text-muted)]" />
                      <span
                        style={{ backgroundColor: src.color }}
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                      />
                      <span className="truncate">{src.title}</span>
                      {edge.label && (
                        <span className="truncate text-[10px] text-[var(--nv-text-subtle)]">
                          · {edge.label}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {connections.outgoing.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-subtle)]">
                  {t.studio.outgoingEdges}
                </div>
                <div className="flex flex-wrap gap-1">
                  {connections.outgoing.map(({ edge, node: tgt }) => (
                    <button
                      key={edge.id}
                      type="button"
                      onClick={() => navigateToNode(tgt.id)}
                      className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-0.5 text-[var(--nv-text)] transition hover:border-[var(--nv-accent)]"
                    >
                      <span
                        style={{ backgroundColor: tgt.color }}
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                      />
                      <span className="truncate">{tgt.title}</span>
                      {edge.label && (
                        <span className="truncate text-[10px] text-[var(--nv-text-subtle)]">
                          · {edge.label}
                        </span>
                      )}
                      <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[var(--nv-text-muted)]" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {connections.wikilinkBacklinks.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-subtle)]">
                  {t.studio.wikilinkBacklinks}
                </div>
                <div className="flex flex-wrap gap-1">
                  {connections.wikilinkBacklinks.map((src) => (
                    <button
                      key={src.id}
                      type="button"
                      onClick={() => navigateToNode(src.id)}
                      className="inline-flex max-w-full items-center gap-1 rounded-lg border border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] px-2 py-0.5 font-medium text-[var(--nv-pressed-text)] transition hover:brightness-105"
                    >
                      <span className="truncate">[[{src.title}]]</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {connections.wikilinkTargets.length > 0 && (
              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-subtle)]">
                  {t.studio.wikilinkRefs}
                </div>
                <div className="flex flex-wrap gap-1">
                  {connections.wikilinkTargets.map((ref) => (
                    <button
                      key={ref.title}
                      type="button"
                      onClick={() => handleWikilinkClick(ref.title)}
                      className={`inline-flex max-w-full items-center gap-1 rounded-lg border px-2 py-0.5 transition ${
                        ref.node
                          ? 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-accent)] hover:border-[var(--nv-accent)]'
                          : 'border-dashed border-[var(--nv-border-strong)] bg-transparent text-[var(--nv-text-muted)] hover:border-[var(--nv-accent)] hover:text-[var(--nv-accent)]'
                      }`}
                    >
                      <span className="truncate">[[{ref.title}]]</span>
                      {!ref.node && (
                        <span className="text-[9px] opacity-75">({t.studio.unlinkedBadge})</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Actions */}
      {!readOnlyPreview && (
        <div className="border-t border-[var(--nv-border)] pt-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => addChildNode(node.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:border-emerald-500/60 hover:bg-emerald-500/10 hover:text-[var(--nv-emerald)]"
            >
              <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
              {t.nodeInspector.addChild}
            </button>

            <button
              type="button"
              onClick={() => addSiblingNode(node.id)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-2 text-xs font-medium text-[var(--nv-text)] transition hover:border-sky-500/60 hover:bg-sky-500/10 hover:text-[var(--nv-accent)]"
            >
              <CornerDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              {t.nodeInspector.addSibling}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(
                new CustomEvent('nv-open-ai', { detail: { tab: 'expand', nodeId: node.id } }),
              );
            }}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-purple-500/35 bg-purple-500/10 py-2 text-xs font-medium text-[var(--nv-studio)] transition hover:bg-purple-500/18"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            {isVi ? 'Mở rộng ý tưởng với AI' : 'Expand with AI'}
          </button>

          {viewMode === '3d' && (
            <button
              type="button"
              onClick={() => focusNodeIn3D(node.id)}
              className="mt-2 w-full rounded-xl border border-sky-500/40 bg-sky-500/10 py-2 text-xs font-medium text-[var(--nv-accent)] hover:bg-sky-500/20"
            >
              {t.nodeInspector.flyToNode}
            </button>
          )}

          <button
            type="button"
            onClick={() => deleteNodes([node.id])}
            className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2 text-xs font-medium text-rose-500 transition hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t.nodeInspector.deleteNode}
          </button>
        </div>
      )}
    </div>
  );
}

import React, { useState } from 'react';
import { CornerDownRight, Eye, Folder, GitFork, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE, type NodeData } from '../../types/graph';
import { BasicMarkdown } from '../../utils/markdown';
import { sanitizeHexColor } from '../../utils/validation';

export function NodeInspector({ node }: { node: NodeData }): React.ReactElement {
  const t = useI18n();
  const groups = useGraphStore((s) => s.groups);
  const viewMode = useGraphStore((s) => s.viewMode);
  const updateNode = useGraphStore((s) => s.updateNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const focusNodeIn3D = useGraphStore((s) => s.focusNodeIn3D);

  const [tagInput, setTagInput] = useState('');
  const [noteTab, setNoteTab] = useState<'edit' | 'preview'>('edit');

  const handleAddTag = () => {
    const clean = tagInput.trim().replace(/^#/, '');
    if (!clean) return;
    if (!node.tags.includes(clean)) {
      updateNode(node.id, { tags: [...node.tags, clean] });
    }
    setTagInput('');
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
          value={node.title}
          onChange={(e) => updateNode(node.id, { title: e.target.value })}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-sm font-medium text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
        />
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
              value={sanitizeHexColor(node.color)}
              onChange={(e) => updateNode(node.id, { color: e.target.value })}
              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
              aria-label={t.nodeInspector.customColorAria}
            />
          </label>
        </div>
      </div>

      {/* Group assignment */}
      <div>
        <label htmlFor="node-group-select" className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[var(--nv-text-muted)]">
          <Folder className="h-3.5 w-3.5" aria-hidden="true" />
          {t.nodeInspector.groupLabel}
        </label>
        <select
          id="node-group-select"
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

      {/* Tags */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.nodeInspector.tagsLabel}
        </span>
        <div className="flex gap-1.5">
          <input
            type="text"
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
            value={node.description ?? ''}
            placeholder={t.nodeInspector.notesPlaceholder}
            onChange={(e) => updateNode(node.id, { description: e.target.value })}
            className="nexus-scroll w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-2.5 text-xs leading-relaxed text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
          />
        ) : (
          <div className="nexus-scroll min-h-[104px] max-h-48 overflow-y-auto rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3">
            <BasicMarkdown content={node.description} emptyLabel={t.nodeInspector.emptyMarkdown} />
          </div>
        )}
      </div>

      {/* Quick Actions */}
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
    </div>
  );
}

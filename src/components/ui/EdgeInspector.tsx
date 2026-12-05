import React from 'react';
import { ArrowLeftRight, ArrowRight, Minus, Scissors } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE, type EdgeData, type EdgeDirection, type EdgeType } from '../../types/graph';

export function EdgeInspector({ edge }: { edge: EdgeData }): React.ReactElement {
  const t = useI18n();
  const nodes = useGraphStore((s) => s.nodes);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const updateEdge = useGraphStore((s) => s.updateEdge);
  const deleteEdge = useGraphStore((s) => s.deleteEdge);
  const isReadOnly = Boolean(readOnlyPreview);

  const sourceTitle = nodes.find((n) => n.id === edge.sourceId)?.title ?? edge.sourceId;
  const targetTitle = nodes.find((n) => n.id === edge.targetId)?.title ?? edge.targetId;

  const setType = (type: EdgeType) => updateEdge(edge.id, { type });
  const setDirection = (direction: EdgeDirection) => updateEdge(edge.id, { direction });

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3 text-xs">
        <div className="text-[var(--nv-text-muted)]">{t.edgeInspector.connectionLabel}</div>
        <div className="mt-1 font-semibold text-[var(--nv-text)]">
          {sourceTitle} <span className="text-[var(--nv-accent)]">→</span> {targetTitle}
        </div>
      </div>

      <div>
        <label htmlFor="edge-label-input" className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.edgeInspector.labelField}
        </label>
        <input
          id="edge-label-input"
          type="text"
          disabled={isReadOnly}
          value={edge.label ?? ''}
          placeholder={t.edgeInspector.labelPlaceholder}
          onChange={(e) => updateEdge(edge.id, { label: e.target.value })}
          className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-sm text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none disabled:opacity-60"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {t.edgeInspector.quickLabels.map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={isReadOnly}
              onClick={() => updateEdge(edge.id, { label: preset })}
              className="rounded-full border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2.5 py-0.5 text-[11px] text-[var(--nv-text-muted)] hover:border-[var(--nv-accent)] hover:text-[var(--nv-text)] disabled:opacity-50"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Edge Type */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.edgeInspector.styleLabel}
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={isReadOnly}
            aria-pressed={edge.type === 'hierarchy'}
            onClick={() => setType('hierarchy')}
            className={`rounded-xl border px-3 py-2 text-xs font-medium transition disabled:opacity-50 ${
              edge.type === 'hierarchy'
                ? 'border-sky-500 bg-sky-500/15 text-[var(--nv-accent)]'
                : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            {t.edgeInspector.styleHierarchy}
          </button>
          <button
            type="button"
            disabled={isReadOnly}
            aria-pressed={edge.type === 'relation'}
            onClick={() => setType('relation')}
            className={`rounded-xl border border-dashed px-3 py-2 text-xs font-medium transition disabled:opacity-50 ${
              edge.type === 'relation'
                ? 'border-purple-500 bg-purple-500/15 text-purple-500'
                : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            {t.edgeInspector.styleRelation}
          </button>
        </div>
      </div>

      {/* Direction */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.edgeInspector.directionLabel}
        </span>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            disabled={isReadOnly}
            aria-pressed={edge.direction === 'none'}
            onClick={() => setDirection('none')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium disabled:opacity-50 ${
              edge.direction === 'none'
                ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            {t.edgeInspector.dirNone}
          </button>
          <button
            type="button"
            disabled={isReadOnly}
            aria-pressed={edge.direction === 'forward'}
            onClick={() => setDirection('forward')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium disabled:opacity-50 ${
              edge.direction === 'forward'
                ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            {t.edgeInspector.dirForward}
          </button>
          <button
            type="button"
            disabled={isReadOnly}
            aria-pressed={edge.direction === 'both'}
            onClick={() => setDirection('both')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium disabled:opacity-50 ${
              edge.direction === 'both'
                ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            {t.edgeInspector.dirBoth}
          </button>
        </div>
      </div>

      {/* Edge Color */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
          {t.edgeInspector.colorLabel}
        </span>
        <div className="flex flex-wrap gap-2">
          {NODE_COLOR_PALETTE.map((color) => {
            const active = (edge.color ?? '').toLowerCase() === color.toLowerCase();
            return (
              <button
                key={color}
                type="button"
                disabled={isReadOnly}
                onClick={() => updateEdge(edge.id, { color })}
                aria-label={t.edgeInspector.selectColorAria(color)}
                style={{ backgroundColor: color }}
                className={`h-6 w-6 rounded-full transition disabled:opacity-50 ${
                  active
                    ? 'scale-110 ring-2 ring-[var(--nv-text)] ring-offset-2 ring-offset-[var(--nv-surface)]'
                    : 'opacity-80 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      {!isReadOnly && (
        <div className="border-t border-[var(--nv-border)] pt-3">
          <button
            type="button"
            onClick={() => deleteEdge(edge.id)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 py-2 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20"
          >
            <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            {t.edgeInspector.disconnectBtn}
          </button>
        </div>
      )}
    </div>
  );
}

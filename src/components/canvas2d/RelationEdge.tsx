import React, { memo, useEffect, useId, useRef, useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import type { EdgeCurveStyle } from '../../store/useSettingsStore';
import type { EdgeData } from '../../types/graph';

export interface RelationFlowEdgeData extends Record<string, unknown> {
  edge: EdgeData;
  sourceColor: string;
  targetColor: string;
  targetDepth?: number;
  curveStyle: EdgeCurveStyle;
  isDimmed: boolean;
  isHighlighted: boolean;
  isReadOnly?: boolean;
}

export type RelationFlowEdge = Edge<RelationFlowEdgeData, 'relationEdge'>;

function RelationEdgeComponent({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  selected,
  markerEnd,
  markerStart,
}: EdgeProps<RelationFlowEdge>): React.ReactElement {
  const edge = data?.edge;
  const sourceColor = data?.sourceColor ?? '#38BDF8';
  const targetColor = data?.targetColor ?? '#0EA5E9';
  const targetDepth = data?.targetDepth ?? 1;
  const curveStyle = data?.curveStyle ?? 'organic';
  const isDimmed = Boolean(data?.isDimmed);
  const isHighlighted = Boolean(data?.isHighlighted);
  const isReadOnly = Boolean(data?.isReadOnly);

  const t = useI18n();
  const reactId = useId();
  const gradId = `nv-grad-${reactId.replace(/[:]/g, '')}`;
  const updateEdge = useGraphStore((s) => s.updateEdge);
  const deleteEdge = useGraphStore((s) => s.deleteEdge);
  const selectEdge = useGraphStore((s) => s.selectEdge);

  const [editingLabel, setEditingLabel] = useState(false);
  const [draftLabel, setDraftLabel] = useState(edge?.label ?? '');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftLabel(edge?.label ?? '');
  }, [edge?.label]);

  useEffect(() => {
    if (editingLabel && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingLabel]);

  const isHierarchy = edge?.type === 'hierarchy';
  const solidStroke = selected
    ? '#10B981'
    : edge?.color || (isHierarchy ? targetColor : '#A855F7');

  const hasVectorSpan = Math.hypot(targetX - sourceX, targetY - sourceY) >= 1;
  const useGradient = isHierarchy && !selected && !edge?.color && hasVectorSpan;

  const [edgePath, labelX, labelY] =
    isHierarchy && curveStyle === 'step'
      ? getSmoothStepPath({
          sourceX,
          sourceY,
          sourcePosition,
          targetX,
          targetY,
          targetPosition,
          borderRadius: 20,
        })
      : getBezierPath({
          sourceX,
          sourceY,
          sourcePosition,
          targetX,
          targetY,
          targetPosition,
          curvature: isHierarchy ? 0.42 : 0.28,
        });

  const baseHierarchyWidth = targetDepth <= 1 ? 3.1 : targetDepth === 2 ? 2.15 : 1.55;

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    if (edge && trimmed !== (edge.label ?? '')) {
      updateEdge(id, { label: trimmed });
    }
    setEditingLabel(false);
  };

  const showPill =
    Boolean(edge?.label?.trim()) || (Boolean(selected) && !isReadOnly) || editingLabel;
  const activeFlow = !isHierarchy && (selected || isHighlighted);

  return (
    <>
      {useGradient && (
        <defs>
          <linearGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            x1={sourceX}
            y1={sourceY}
            x2={targetX}
            y2={targetY}
          >
            <stop offset="0%" stopColor={sourceColor} />
            <stop offset="100%" stopColor={targetColor} />
          </linearGradient>
        </defs>
      )}

      {(selected || isHighlighted) && !isDimmed && (
        <path
          d={edgePath}
          fill="none"
          stroke={solidStroke}
          strokeWidth={8}
          strokeOpacity={0.22}
          strokeLinecap="round"
        />
      )}

      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        markerStart={markerStart}
        className={activeFlow ? 'nv-edge-flow' : undefined}
        style={{
          stroke: useGradient ? `url(#${gradId})` : solidStroke,
          strokeWidth: selected
            ? isHierarchy
              ? baseHierarchyWidth + 0.8
              : 2.6
            : isHighlighted
              ? isHierarchy
                ? baseHierarchyWidth + 0.4
                : 2.3
              : isHierarchy
                ? baseHierarchyWidth
                : 1.65,
          strokeDasharray: isHierarchy ? undefined : '6 4',
          strokeLinecap: 'round',
          opacity: isDimmed ? 0.16 : selected || isHighlighted ? 1 : isHierarchy ? 0.86 : 0.78,
          transition: 'opacity 150ms ease, stroke-width 150ms ease',
        }}
      />

      {showPill && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: isDimmed ? 'none' : 'all',
              opacity: isDimmed ? 0.25 : 1,
            }}
            className="nodrag nopan flex items-center gap-1"
          >
            {editingLabel ? (
              <input
                ref={inputRef}
                type="text"
                value={draftLabel}
                placeholder={t.edgeInspector.labelPlaceholder}
                onChange={(e) => setDraftLabel(e.target.value)}
                onBlur={commitLabel}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitLabel();
                  }
                  if (e.key === 'Escape') {
                    setDraftLabel(edge?.label ?? '');
                    setEditingLabel(false);
                  }
                }}
                className="w-36 rounded-full border border-emerald-500 bg-[var(--nv-surface)] px-2.5 py-0.5 text-center text-[11px] font-medium text-[var(--nv-text)] shadow-md focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectEdge(id, true);
                  if (!isReadOnly) setEditingLabel(true);
                }}
                title={t.canvas2d.editEdgeLabelTooltip}
                style={{ borderColor: selected ? '#10B981' : `${solidStroke}66` }}
                className="inline-flex items-center gap-1.5 rounded-full border bg-[var(--nv-surface)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--nv-text)] shadow-[var(--nv-shadow-sm)] transition hover:border-[var(--nv-accent)]"
              >
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: solidStroke }}
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                />
                {edge?.label?.trim() ? edge.label : t.canvas2d.addLabelPill}
              </button>
            )}

            {selected && !isReadOnly && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteEdge(id);
                }}
                title={t.canvas2d.disconnectTooltip}
                aria-label={t.canvas2d.disconnectAria}
                className="flex h-5 w-5 items-center justify-center rounded-full border border-rose-500/70 bg-rose-500/15 text-rose-500 shadow-sm transition hover:bg-rose-600 hover:text-white"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const RelationEdge = memo(RelationEdgeComponent);

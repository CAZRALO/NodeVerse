import React, { memo, useEffect, useRef, useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getSmoothStepPath,
  type Edge,
  type EdgeProps,
} from '@xyflow/react';
import { X } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import type { EdgeData } from '../../types/graph';

export interface RelationFlowEdgeData extends Record<string, unknown> {
  edge: EdgeData;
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
  const strokeColor = selected ? '#22C55E' : edge?.color || (isHierarchy ? '#38BDF8' : '#A855F7');

  const [edgePath, labelX, labelY] = isHierarchy
    ? getSmoothStepPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
        borderRadius: 16,
      })
    : getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
      });

  const commitLabel = () => {
    const trimmed = draftLabel.trim();
    if (edge && trimmed !== (edge.label ?? '')) {
      updateEdge(id, { label: trimmed });
    }
    setEditingLabel(false);
  };

  const showPill = Boolean(edge?.label?.trim()) || selected || editingLabel;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        markerStart={markerStart}
        style={{
          stroke: strokeColor,
          strokeWidth: selected ? 2.6 : isHierarchy ? 2 : 1.8,
          strokeDasharray: isHierarchy ? undefined : '6 4',
          opacity: selected ? 1 : 0.88,
        }}
      />

      {showPill && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
            }}
            className="nodrag nopan flex items-center gap-1"
          >
            {editingLabel ? (
              <input
                ref={inputRef}
                type="text"
                value={draftLabel}
                placeholder="Tên liên kết..."
                onChange={(e) => setDraftLabel(e.target.value)}
                onBlur={commitLabel}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') commitLabel();
                  if (e.key === 'Escape') {
                    setDraftLabel(edge?.label ?? '');
                    setEditingLabel(false);
                  }
                }}
                className="w-32 rounded-full border border-emerald-400 bg-slate-900 px-2.5 py-0.5 text-center text-[11px] font-medium text-slate-100 shadow-lg focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  selectEdge(id, true);
                  setEditingLabel(true);
                }}
                title="Bấm để sửa nhãn mối quan hệ"
                style={{ borderColor: selected ? '#22C55E' : `${strokeColor}77` }}
                className="rounded-full border bg-[#0F172A]/95 px-2.5 py-0.5 text-[11px] font-medium text-slate-200 shadow-md backdrop-blur-sm transition hover:border-sky-400 hover:text-white"
              >
                {edge?.label?.trim() ? edge.label : '+ Nhãn'}
              </button>
            )}

            {selected && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteEdge(id);
                }}
                title="Tách rời liên kết (Delete)"
                aria-label="Cắt liên kết"
                className="flex h-5 w-5 items-center justify-center rounded-full border border-rose-500/70 bg-rose-950/90 text-rose-300 shadow-md transition hover:bg-rose-600 hover:text-white"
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

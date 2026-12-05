import React, { memo, useEffect, useRef, useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { FileText, Plus } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import type { NodeData } from '../../types/graph';

export interface MindFlowNodeData extends Record<string, unknown> {
  node: NodeData;
  isSearchMatch: boolean;
  isDimmed: boolean;
}

export type MindFlowNode = Node<MindFlowNodeData, 'mindNode'>;

const HANDLE_CLS =
  '!h-2.5 !w-2.5 !rounded-full !border-2 !border-[#0F172A] !bg-sky-400 opacity-0 transition-opacity group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100 hover:!scale-125';

function MindNodeComponent({ id, data, selected }: NodeProps<MindFlowNode>): React.ReactElement {
  const { node, isSearchMatch, isDimmed } = data;
  const isEditing = useGraphStore((s) => s.editingNodeId === id);
  const setEditingNodeId = useGraphStore((s) => s.setEditingNodeId);
  const updateNode = useGraphStore((s) => s.updateNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);

  const [draftTitle, setDraftTitle] = useState(node.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(node.title);
  }, [node.title]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== node.title) {
      updateNode(id, { title: trimmed });
    } else {
      setDraftTitle(node.title);
    }
    setEditingNodeId(null);
  };

  const hasNotes = Boolean(node.description && node.description.trim().length > 0);
  const visibleTags = node.tags.slice(0, 3);
  const extraTags = node.tags.length - visibleTags.length;

  return (
    <div
      data-selected={selected ? 'true' : 'false'}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditingNodeId(id);
      }}
      style={{
        borderColor: selected ? node.color : isSearchMatch ? '#22C55E' : `${node.color}55`,
        boxShadow: selected
          ? `0 0 0 2px ${node.color}55, 0 12px 28px rgba(0, 0, 0, 0.55)`
          : isSearchMatch
            ? '0 0 0 2px rgba(34, 197, 94, 0.55), 0 8px 24px rgba(0, 0, 0, 0.45)'
            : '0 6px 18px rgba(0, 0, 0, 0.35)',
      }}
      className={`group/node relative w-[216px] rounded-xl border bg-[#1B2336]/95 px-3 py-2.5 backdrop-blur-md transition-[opacity,box-shadow,border-color] duration-150 ${
        isDimmed ? 'opacity-35' : 'opacity-100'
      }`}
    >
      {/* Left accent stripe */}
      <div
        aria-hidden="true"
        style={{ backgroundColor: node.color }}
        className="absolute inset-y-2 left-0 w-1 rounded-r-full"
      />

      {/* 4 directional handles (ConnectionMode.Loose supports source->source n-n links) */}
      <Handle id="top" type="source" position={Position.Top} className={HANDLE_CLS} />
      <Handle id="right" type="source" position={Position.Right} className={HANDLE_CLS} />
      <Handle id="bottom" type="source" position={Position.Bottom} className={HANDLE_CLS} />
      <Handle id="left" type="source" position={Position.Left} className={HANDLE_CLS} />

      <div className="pl-2">
        <div className="flex items-start justify-between gap-1.5">
          {isEditing ? (
            <input
              ref={inputRef}
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') {
                  commitTitle();
                } else if (e.key === 'Escape') {
                  setDraftTitle(node.title);
                  setEditingNodeId(null);
                }
              }}
              aria-label="Sửa tiêu đề node"
              className="nodrag nowheel w-full rounded bg-slate-900/90 px-1.5 py-0.5 text-sm font-semibold text-slate-50 ring-1 ring-sky-400 focus:outline-none"
            />
          ) : (
            <div className="min-w-0 flex-1 text-sm font-semibold leading-snug text-slate-100 break-words">
              {node.title}
            </div>
          )}

          {hasNotes && !isEditing && (
            <span
              title="Có ghi chú Markdown"
              className="mt-0.5 shrink-0 text-slate-400"
              aria-label="Có ghi chú"
            >
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
        </div>

        {visibleTags.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="rounded-md bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 ring-1 ring-slate-700/80"
              >
                #{tag}
              </span>
            ))}
            {extraTags > 0 && (
              <span className="rounded-md bg-slate-800/70 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                +{extraTags}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Quick add child node button */}
      {!isEditing && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            addChildNode(id);
          }}
          title="Thêm nhánh con (Tab)"
          aria-label={`Thêm nhánh con cho ${node.title}`}
          className="nodrag absolute -right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-600 bg-slate-900 text-slate-300 opacity-0 shadow-md transition-all hover:border-emerald-400 hover:bg-emerald-500/20 hover:text-emerald-300 group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export const MindNode = memo(MindNodeComponent);

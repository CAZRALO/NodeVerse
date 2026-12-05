import React, { memo, useEffect, useRef, useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Layers, Ungroup } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { COLLAPSED_GROUP_HEIGHT, COLLAPSED_GROUP_WIDTH, type GroupData } from '../../types/graph';

export interface GroupFlowNodeData extends Record<string, unknown> {
  group: GroupData;
  memberCount: number;
}

export type GroupFlowNode = Node<GroupFlowNodeData, 'groupNode'>;

const COLLAPSED_HANDLE_CLS =
  '!h-2.5 !w-2.5 !rounded-full !border-2 !border-[#0F172A] !bg-emerald-400';

function GroupNodeComponent({ data, selected }: NodeProps<GroupFlowNode>): React.ReactElement {
  const { group, memberCount } = data;
  const updateGroup = useGraphStore((s) => s.updateGroup);
  const toggleGroupCollapsed = useGraphStore((s) => s.toggleGroupCollapsed);
  const ungroup = useGraphStore((s) => s.ungroup);
  const selectGroup = useGraphStore((s) => s.selectGroup);

  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(group.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftName(group.name);
  }, [group.name]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const commitName = () => {
    const trimmed = draftName.trim();
    if (trimmed && trimmed !== group.name) {
      updateGroup(group.id, { name: trimmed });
    } else {
      setDraftName(group.name);
    }
    setEditing(false);
  };

  if (group.collapsed) {
    return (
      <div
        onDoubleClick={(e) => {
          e.stopPropagation();
          toggleGroupCollapsed(group.id);
        }}
        style={{
          width: COLLAPSED_GROUP_WIDTH,
          height: COLLAPSED_GROUP_HEIGHT,
          borderColor: selected ? '#22C55E' : group.color,
          boxShadow: selected
            ? '0 0 0 2px rgba(34, 197, 94, 0.45), 0 12px 30px rgba(0, 0, 0, 0.55)'
            : `0 8px 24px ${group.color}25`,
        }}
        className="relative flex flex-col justify-between rounded-2xl border-2 bg-[#162033]/95 p-3 backdrop-blur-md"
      >
        <Handle id="top" type="source" position={Position.Top} className={COLLAPSED_HANDLE_CLS} />
        <Handle id="right" type="source" position={Position.Right} className={COLLAPSED_HANDLE_CLS} />
        <Handle id="bottom" type="source" position={Position.Bottom} className={COLLAPSED_HANDLE_CLS} />
        <Handle id="left" type="source" position={Position.Left} className={COLLAPSED_HANDLE_CLS} />

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              style={{ backgroundColor: group.color }}
              className="h-2.5 w-2.5 shrink-0 rounded-full"
            />
            <span className="truncate text-sm font-semibold text-slate-100">{group.name}</span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleGroupCollapsed(group.id);
            }}
            title="Mở rộng nhóm"
            aria-label={`Mở rộng nhóm ${group.name}`}
            className="nodrag flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-slate-200 hover:bg-emerald-500/20 hover:text-emerald-300"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            {memberCount} node đã thu gọn
          </span>
          <span className="font-mono text-[10px] uppercase text-slate-500">Nhóm</span>
        </div>
      </div>
    );
  }

  const width = group.dimensions2D?.width ?? 420;
  const height = group.dimensions2D?.height ?? 260;

  return (
    <div
      style={{
        width,
        height,
        borderColor: selected ? '#22C55E' : `${group.color}88`,
        backgroundColor: `${group.color}14`,
      }}
      className="relative rounded-2xl border-2 border-dashed transition-colors"
    >
      {/* Header bar */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          selectGroup(group.id, true);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditing(true);
        }}
        style={{ backgroundColor: `${group.color}24` }}
        className="flex items-center justify-between gap-2 rounded-t-[14px] border-b border-white/10 px-3 py-2"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span
            style={{ backgroundColor: group.color }}
            className="h-2.5 w-2.5 shrink-0 rounded-full"
          />
          {editing ? (
            <input
              ref={inputRef}
              type="text"
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') commitName();
                if (e.key === 'Escape') {
                  setDraftName(group.name);
                  setEditing(false);
                }
              }}
              aria-label="Sửa tên nhóm"
              className="nodrag nowheel w-40 rounded bg-slate-950/90 px-1.5 py-0.5 text-xs font-semibold text-white ring-1 ring-sky-400 focus:outline-none"
            />
          ) : (
            <span className="truncate text-xs font-semibold tracking-wide text-slate-100">
              {group.name}
            </span>
          )}
          <span className="rounded-full bg-slate-900/75 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            {memberCount}
          </span>
        </div>

        <div className="nodrag flex items-center gap-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleGroupCollapsed(group.id);
            }}
            title="Thu gọn nhóm"
            aria-label={`Thu gọn nhóm ${group.name}`}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900/70 text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              ungroup(group.id);
            }}
            title="Bỏ nhóm"
            aria-label={`Bỏ nhóm ${group.name}`}
            className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-900/70 text-slate-300 transition hover:bg-rose-950 hover:text-rose-300"
          >
            <Ungroup className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export const GroupNode = memo(GroupNodeComponent);

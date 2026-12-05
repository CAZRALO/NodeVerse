import React, { memo, useEffect, useRef, useState } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { ChevronDown, ChevronRight, Layers, Ungroup } from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { COLLAPSED_GROUP_HEIGHT, COLLAPSED_GROUP_WIDTH, type GroupData } from '../../types/graph';

export interface GroupFlowNodeData extends Record<string, unknown> {
  group: GroupData;
  memberCount: number;
}

export type GroupFlowNode = Node<GroupFlowNodeData, 'groupNode'>;

const COLLAPSED_HANDLE_CLS =
  '!h-2.5 !w-2.5 !rounded-full !border-2 !border-[var(--nv-surface)] !bg-[var(--nv-emerald)]';

function GroupNodeComponent({ data, selected }: NodeProps<GroupFlowNode>): React.ReactElement {
  const { group, memberCount } = data;
  const t = useI18n();
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const updateGroup = useGraphStore((s) => s.updateGroup);
  const toggleGroupCollapsed = useGraphStore((s) => s.toggleGroupCollapsed);
  const ungroup = useGraphStore((s) => s.ungroup);
  const selectGroup = useGraphStore((s) => s.selectGroup);
  const isReadOnly = Boolean(readOnlyPreview);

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
        className="relative"
        style={{ width: COLLAPSED_GROUP_WIDTH, height: COLLAPSED_GROUP_HEIGHT }}
      >
        <div
          aria-hidden="true"
          style={{ borderColor: `${group.color}44` }}
          className="pointer-events-none absolute inset-x-3 -bottom-2.5 -z-20 h-4 rounded-b-2xl border bg-[var(--nv-surface)] opacity-55"
        />
        <div
          aria-hidden="true"
          style={{ borderColor: `${group.color}66` }}
          className="pointer-events-none absolute inset-x-1.5 -bottom-1.5 -z-10 h-4 rounded-b-2xl border bg-[var(--nv-surface)] opacity-80"
        />
        <div
          onDoubleClick={(e) => {
            e.stopPropagation();
            toggleGroupCollapsed(group.id);
          }}
          style={{
            width: COLLAPSED_GROUP_WIDTH,
            height: COLLAPSED_GROUP_HEIGHT,
            borderColor: selected ? 'var(--nv-emerald)' : group.color,
            backgroundColor: 'var(--nv-surface)',
            backgroundImage: `linear-gradient(155deg var(--in-oklab), ${group.color}1c 0%, transparent 62%)`,
            boxShadow: selected
              ? `var(--nv-inner-highlight), 0 0 0 2px ${group.color}44, var(--nv-shadow-md)`
              : 'var(--nv-inner-highlight), var(--nv-shadow-md)',
          }}
          className="relative flex flex-col justify-between rounded-2xl border-2 p-3"
        >
          <Handle id="top" type="source" position={Position.Top} className={COLLAPSED_HANDLE_CLS} />
          <Handle id="right" type="source" position={Position.Right} className={COLLAPSED_HANDLE_CLS} />
          <Handle id="bottom" type="source" position={Position.Bottom} className={COLLAPSED_HANDLE_CLS} />
          <Handle id="left" type="source" position={Position.Left} className={COLLAPSED_HANDLE_CLS} />

          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                style={{ backgroundColor: group.color }}
                className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white/30"
              />
              <span className="truncate text-sm font-semibold text-[var(--nv-text)]">
                {group.name}
              </span>
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleGroupCollapsed(group.id);
              }}
              title={t.canvas2d.expandGroup}
              aria-label={t.canvas2d.expandGroupAria(group.name)}
              className="nodrag flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--nv-muted)] text-[var(--nv-text)] transition hover:bg-emerald-500/20 hover:text-[var(--nv-emerald)]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[var(--nv-text-muted)]">
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              {t.canvas2d.collapsedCount(memberCount)}
            </span>
            <span className="font-mono text-[10px] uppercase text-[var(--nv-text-subtle)]">
              {t.canvas2d.groupBadge}
            </span>
          </div>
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
        borderWidth: '1.5px',
        borderStyle: selected ? 'solid' : 'dashed',
        borderColor: selected ? 'var(--nv-emerald)' : `${group.color}66`,
        backgroundColor: 'var(--nv-group-bg)',
        backgroundImage: `linear-gradient(180deg var(--in-oklab), ${group.color}10 0%, ${group.color}06 100%)`,
        boxShadow: selected
          ? `var(--nv-inner-highlight), 0 0 0 2px ${group.color}38, var(--nv-shadow-md)`
          : `var(--nv-inner-highlight), var(--nv-shadow-sm)`,
      }}
      className="relative rounded-2xl transition-colors"
    >
      {/* Header bar */}
      <div
        onClick={(e) => {
          e.stopPropagation();
          selectGroup(group.id, true);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (!isReadOnly) setEditing(true);
        }}
        style={{
          backgroundColor: 'var(--nv-group-header-bg)',
          backgroundImage: `linear-gradient(90deg var(--in-oklab), ${group.color}1a 0%, transparent 72%)`,
          borderBottomColor: `${group.color}2e`,
        }}
        className="flex items-center justify-between gap-2 rounded-t-[15px] border-b px-3 py-2"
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
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                if (e.key === 'Enter') {
                  e.preventDefault();
                  commitName();
                }
                if (e.key === 'Escape') {
                  setDraftName(group.name);
                  setEditing(false);
                }
              }}
              aria-label={t.canvas2d.editGroupNameAria}
              className="nodrag nowheel w-40 rounded-lg bg-[var(--nv-surface)] px-2 py-0.5 text-xs font-semibold text-[var(--nv-text)] ring-1 ring-[var(--nv-accent)] focus:outline-none"
            />
          ) : (
            <span className="truncate text-xs font-semibold tracking-wide text-[var(--nv-text)]">
              {group.name}
            </span>
          )}
          <span className="rounded-full bg-[var(--nv-chrome)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--nv-text-muted)]">
            {memberCount}
          </span>
        </div>

        {!isReadOnly && (
          <div className="nodrag flex items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleGroupCollapsed(group.id);
              }}
              title={t.canvas2d.collapseGroup}
              aria-label={t.canvas2d.collapseGroupAria(group.name)}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--nv-chrome)] text-[var(--nv-text-muted)] transition hover:text-[var(--nv-text)]"
            >
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                ungroup(group.id);
              }}
              title={t.canvas2d.ungroup}
              aria-label={t.canvas2d.ungroupAria(group.name)}
              className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--nv-chrome)] text-[var(--nv-text-muted)] transition hover:bg-rose-500/20 hover:text-rose-500"
            >
              <Ungroup className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export const GroupNode = memo(GroupNodeComponent);

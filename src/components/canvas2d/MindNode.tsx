import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Handle, NodeToolbar, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  CornerDownRight,
  Crosshair,
  FileText,
  GitBranch,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE, type NodeData } from '../../types/graph';
import { stripMarkdownExcerpt } from '../../utils/graphGeometry';

export interface MindFlowNodeData extends Record<string, unknown> {
  node: NodeData;
  isSearchMatch: boolean;
  isDimmed: boolean;
  isRoot: boolean;
  depth: number;
  childCount: number;
  connectionCount: number;
  singleSelected: boolean;
  isFocusTarget: boolean;
  onToggleFocus: (id: string) => void;
}

export type MindFlowNode = Node<MindFlowNodeData, 'mindNode'>;

const HANDLE_CLS =
  '!h-2.5 !w-2.5 !rounded-full !border-2 !border-[var(--nv-surface)] !bg-[var(--nv-accent)] opacity-0 transition-opacity group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100 hover:!scale-125';

function MindNodeComponent({ id, data, selected }: NodeProps<MindFlowNode>): React.ReactElement {
  const {
    node,
    isSearchMatch,
    isDimmed,
    isRoot,
    depth,
    childCount,
    connectionCount,
    singleSelected,
    isFocusTarget,
    onToggleFocus,
  } = data;
  const t = useI18n();
  const isEditing = useGraphStore((s) => s.editingNodeId === id);
  const setEditingNodeId = useGraphStore((s) => s.setEditingNodeId);
  const updateNode = useGraphStore((s) => s.updateNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);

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

  const excerpt = useMemo(() => stripMarkdownExcerpt(node.description, 68), [node.description]);
  const hasNotes = Boolean(node.description && node.description.trim().length > 0);
  const visibleTags = node.tags.slice(0, 3);
  const extraTags = node.tags.length - visibleTags.length;

  const widthClass = isRoot ? 'w-[252px]' : depth <= 1 ? 'w-[228px]' : 'w-[216px]';
  const paddingClass = isRoot ? 'px-4 py-3.5' : depth <= 1 ? 'px-3.5 py-3' : 'px-3 py-2.5';
  const borderWidth = isRoot ? 2 : 1;

  return (
    <>
      <NodeToolbar
        isVisible={Boolean(selected && singleSelected && !isEditing)}
        position={Position.Top}
        offset={10}
      >
        <div
          role="toolbar"
          aria-label={t.canvas2d.nodeToolbarAria}
          className="nodrag nopan flex items-center gap-1 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] px-2 py-1 shadow-xl backdrop-blur-xl"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addChildNode(id);
            }}
            title={t.toolbar.addChildTooltip}
            className="inline-flex h-7 items-center gap-1 rounded-xl px-2 text-[11px] font-semibold text-[var(--nv-emerald)] transition hover:bg-[var(--nv-hover)]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.canvas2d.quickChild}</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              addSiblingNode(id);
            }}
            title={t.nodeInspector.addSibling}
            className="inline-flex h-7 items-center gap-1 rounded-xl px-2 text-[11px] font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
          >
            <CornerDownRight className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
            <span>{t.canvas2d.quickSibling}</span>
          </button>

          <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 border-l border-[var(--nv-border)]" />

          <div className="flex items-center gap-1 px-0.5">
            {NODE_COLOR_PALETTE.slice(0, 5).map((swatch) => {
              const active = node.color.toLowerCase() === swatch.toLowerCase();
              return (
                <button
                  key={swatch}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    updateNode(id, { color: swatch });
                  }}
                  aria-label={t.nodeInspector.selectColorAria(swatch)}
                  title={t.nodeInspector.selectColorAria(swatch)}
                  style={{ backgroundColor: swatch }}
                  className={`h-3.5 w-3.5 rounded-full transition hover:scale-125 ${
                    active ? 'ring-2 ring-[var(--nv-text)] ring-offset-1 ring-offset-[var(--nv-surface)]' : ''
                  }`}
                />
              );
            })}
          </div>

          <span role="separator" aria-orientation="vertical" className="mx-0.5 h-4 border-l border-[var(--nv-border)]" />

          <button
            type="button"
            aria-pressed={isFocusTarget}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFocus(id);
            }}
            title={t.canvas2d.quickFocus}
            aria-label={t.canvas2d.quickFocus}
            className="flex h-7 w-7 items-center justify-center rounded-xl border border-transparent text-[var(--nv-text-muted)] transition hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
          >
            <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setEditingNodeId(id);
            }}
            title={t.canvas2d.quickRename}
            aria-label={t.canvas2d.quickRename}
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--nv-text-muted)] transition hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteNodes([id]);
            }}
            title={t.canvas2d.quickDelete}
            aria-label={t.canvas2d.quickDelete}
            className="flex h-7 w-7 items-center justify-center rounded-xl text-rose-500 transition hover:bg-rose-500/15"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </NodeToolbar>

      <div
        data-selected={selected ? 'true' : 'false'}
        data-root={isRoot ? 'true' : 'false'}
        onDoubleClick={(e) => {
          e.stopPropagation();
          setEditingNodeId(id);
        }}
        style={{
          borderWidth,
          borderColor: selected ? node.color : isSearchMatch ? 'var(--nv-emerald)' : `${node.color}66`,
          background: isRoot
            ? `linear-gradient(145deg, ${node.color}1c 0%, var(--nv-surface) 64%)`
            : 'var(--nv-surface)',
          boxShadow: selected
            ? `0 0 0 2px ${node.color}44, 0 12px 28px ${node.color}26, var(--nv-shadow-md)`
            : isSearchMatch
              ? '0 0 0 2px rgba(16, 185, 129, 0.45), var(--nv-shadow-md)'
              : isRoot
                ? `0 6px 22px ${node.color}1f, var(--nv-shadow-md)`
                : 'var(--nv-shadow-sm)',
        }}
        className={`group/node relative ${widthClass} rounded-2xl border ${paddingClass} transition-[opacity,box-shadow,border-color,transform] duration-150 hover:-translate-y-0.5 ${
          isDimmed ? 'opacity-25' : 'opacity-100'
        }`}
      >
        {/* Top bar for Root node, left accent stripe for branches */}
        {isRoot ? (
          <div
            aria-hidden="true"
            style={{ backgroundColor: node.color }}
            className="absolute inset-x-4 top-0 h-[3px] rounded-b-full"
          />
        ) : (
          <div
            aria-hidden="true"
            style={{ backgroundColor: node.color }}
            className={`absolute inset-y-2.5 left-0 rounded-r-full ${depth <= 1 ? 'w-1.5' : 'w-1'}`}
          />
        )}

        {/* 4 directional handles (ConnectionMode.Loose supports n-n links) */}
        <Handle id="top" type="source" position={Position.Top} className={HANDLE_CLS} />
        <Handle id="right" type="source" position={Position.Right} className={HANDLE_CLS} />
        <Handle id="bottom" type="source" position={Position.Bottom} className={HANDLE_CLS} />
        <Handle id="left" type="source" position={Position.Left} className={HANDLE_CLS} />

        <div className={isRoot ? '' : 'pl-2'}>
          {isRoot && !isEditing && (
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span
                style={{ color: node.color, borderColor: `${node.color}44`, backgroundColor: `${node.color}16` }}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
              >
                <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                {t.canvas2d.rootBadge}
              </span>
            </div>
          )}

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
                aria-label={t.canvas2d.editNodeTitleAria}
                className="nodrag nowheel w-full rounded-lg bg-[var(--nv-muted)] px-2 py-0.5 text-sm font-semibold text-[var(--nv-text)] ring-1 ring-[var(--nv-accent)] focus:outline-none"
              />
            ) : (
              <div
                className={`min-w-0 flex-1 break-words leading-snug text-[var(--nv-text)] ${
                  isRoot ? 'text-[15px] font-bold' : depth <= 1 ? 'text-sm font-semibold' : 'text-[13px] font-semibold'
                }`}
              >
                {node.title}
              </div>
            )}

            {hasNotes && !isEditing && (
              <span
                title={t.canvas2d.hasNotesTitle}
                className="mt-0.5 shrink-0 text-[var(--nv-text-muted)]"
                aria-label={t.canvas2d.hasNotesAria}
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
          </div>

          {excerpt && !isEditing && (
            <p className="mt-1 line-clamp-1 text-[11px] leading-relaxed text-[var(--nv-text-muted)]">
              {excerpt}
            </p>
          )}

          {(visibleTags.length > 0 || childCount > 0 || connectionCount > 0) && !isEditing && (
            <div className="mt-2 flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 flex-wrap gap-1">
                {visibleTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-[var(--nv-border)] bg-[var(--nv-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--nv-text-muted)]"
                  >
                    #{tag}
                  </span>
                ))}
                {extraTags > 0 && (
                  <span className="rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--nv-text-subtle)]">
                    +{extraTags}
                  </span>
                )}
              </div>

              {(childCount > 0 || connectionCount > 0) && (
                <div className="flex shrink-0 items-center gap-1 text-[10px] font-mono text-[var(--nv-text-subtle)]">
                  {childCount > 0 && (
                    <span
                      title={t.canvas2d.childrenCountTooltip(childCount)}
                      className="inline-flex items-center gap-0.5 rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5"
                    >
                      <GitBranch className="h-2.5 w-2.5" aria-hidden="true" />
                      {childCount}
                    </span>
                  )}
                  {connectionCount > childCount && (
                    <span
                      title={t.canvas2d.linksCountTooltip(connectionCount)}
                      className="inline-flex items-center gap-0.5 rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5"
                    >
                      <Link2 className="h-2.5 w-2.5" aria-hidden="true" />
                      {connectionCount}
                    </span>
                  )}
                </div>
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
            title={t.toolbar.addChildTooltip}
            aria-label={t.canvas2d.addChildAria(node.title)}
            className="nodrag absolute -right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-[var(--nv-border-strong)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] opacity-0 shadow-sm transition-all hover:border-[var(--nv-emerald)] hover:text-[var(--nv-emerald)] group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </>
  );
}

export const MindNode = memo(MindNodeComponent);

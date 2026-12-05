import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Handle, NodeToolbar, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  CheckCircle2,
  Circle,
  Clock3,
  CornerDownRight,
  Crosshair,
  ExternalLink,
  Eye,
  FileText,
  GitBranch,
  Link2,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { NODE_COLOR_PALETTE, type NodeData, type NodeStatus } from '../../types/graph';
import { stripMarkdownExcerpt } from '../../utils/graphGeometry';
import { sanitizeHexColor } from '../../utils/validation';

export interface MindFlowNodeData extends Record<string, unknown> {
  node: NodeData;
  isSearchMatch: boolean;
  isDimmed: boolean;
  isRoot: boolean;
  depth: number;
  childCount: number;
  connectionCount: number;
  hiddenDescendantCount?: number;
  singleSelected: boolean;
  isFocusTarget: boolean;
  isDropTarget?: boolean;
  isStudyMasked?: boolean;
  isReadOnly?: boolean;
  onToggleFocus: (id: string) => void;
  onAiExpand?: (id: string) => void;
  onRevealStudy?: (id: string) => void;
}

export type MindFlowNode = Node<MindFlowNodeData, 'mindNode'>;

const HANDLE_CLS =
  '!h-2.5 !w-2.5 !rounded-full !border-2 !border-[var(--nv-surface)] !bg-[var(--nv-accent)] opacity-0 transition-opacity group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100 hover:!scale-125';

function nextNodeStatus(cur?: NodeStatus): NodeStatus {
  if (!cur || cur === 'none') return 'todo';
  if (cur === 'todo') return 'in-progress';
  if (cur === 'in-progress') return 'done';
  return 'none';
}

function MindNodeComponent({ id, data, selected }: NodeProps<MindFlowNode>): React.ReactElement {
  const {
    node,
    isSearchMatch,
    isDimmed,
    isRoot,
    depth,
    childCount,
    connectionCount,
    hiddenDescendantCount = 0,
    singleSelected,
    isFocusTarget,
    isDropTarget = false,
    isStudyMasked = false,
    isReadOnly = false,
    onToggleFocus,
    onAiExpand,
    onRevealStudy,
  } = data;
  const t = useI18n();
  const isVi = useSettingsStore((s) => s.locale) === 'vi';
  const nodeDensity = useSettingsStore((s) => s.nodeDensity);
  const mindmapStyle = useSettingsStore((s) => s.mindmapStyle);
  const isCompact = nodeDensity === 'compact';
  const isBranchStyle = mindmapStyle === 'branch';
  const safeColor = sanitizeHexColor(node.color, '#38BDF8');
  const isEditing = useGraphStore((s) => s.editingNodeId === id);
  const setEditingNodeId = useGraphStore((s) => s.setEditingNodeId);
  const updateNode = useGraphStore((s) => s.updateNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const toggleSubtreeCollapse = useGraphStore((s) => s.toggleSubtreeCollapse);
  const boards = useGraphStore((s) => s.boards);
  const switchBoard = useGraphStore((s) => s.switchBoard);

  const linkedBoard = useMemo(
    () => (node.linkedBoardId ? boards.find((b) => b.id === node.linkedBoardId) : undefined),
    [boards, node.linkedBoardId],
  );

  const [draftTitle, setDraftTitle] = useState(node.title);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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
  const visibleTags = node.tags.slice(0, isCompact ? 2 : 3);
  const extraTags = node.tags.length - visibleTags.length;

  const widthClass = isCompact
    ? isRoot
      ? 'w-fit min-w-[144px] max-w-[252px]'
      : depth <= 1
        ? 'w-fit min-w-[112px] max-w-[224px]'
        : 'w-fit min-w-[92px] max-w-[208px]'
    : isRoot
      ? 'w-fit min-w-[164px] max-w-[280px]'
      : depth <= 1
        ? 'w-fit min-w-[132px] max-w-[252px]'
        : 'w-fit min-w-[108px] max-w-[236px]';
  const paddingClass = isCompact
    ? isRoot
      ? 'px-3.5 py-2.5'
      : 'px-3 py-1.5'
    : isRoot
      ? 'px-4 py-3'
      : depth <= 1
        ? 'px-3.5 py-2.5'
        : 'px-3 py-2';
  const radiusClass = isBranchStyle
    ? isRoot
      ? 'rounded-full'
      : depth <= 1
        ? 'rounded-2xl'
        : 'rounded-lg'
    : isRoot
      ? 'rounded-[20px]'
      : depth <= 1
        ? 'rounded-2xl'
        : 'rounded-xl';
  const isLeafTier = !isRoot && depth >= 2;
  const isClassicLeafBranch = isBranchStyle && isLeafTier;
  const borderWidth = isClassicLeafBranch ? 0 : isRoot ? 2 : depth <= 1 ? 1.5 : 1;
  const showFooterBadges =
    (!isCompact || Boolean(selected)) &&
    (!isClassicLeafBranch || Boolean(selected) || visibleTags.length > 0) &&
    (visibleTags.length > 0 ||
      ((childCount > 0 || connectionCount > 0) && (!isLeafTier || Boolean(selected))));

  const nodeStatus = node.status ?? 'none';

  return (
    <>
      <NodeToolbar
        isVisible={Boolean(selected && singleSelected && !isEditing && !isReadOnly && !isStudyMasked)}
        position={Position.Top}
        offset={10}
      >
        <div
          role="toolbar"
          aria-label={t.canvas2d.nodeToolbarAria}
          className="nv-pill-dock nv-pop-in nodrag nopan flex items-center gap-1 rounded-full px-2.5 py-1"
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

          <div className="flex items-center gap-0.5 px-0.5">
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
                  className="nv-swatch-btn inline-flex h-6 w-6 items-center justify-center rounded-full transition hover:bg-[var(--nv-hover)]"
                >
                  <span
                    style={{ backgroundColor: swatch }}
                    className={`h-3.5 w-3.5 rounded-full transition group-hover:scale-110 ${
                      active ? 'scale-110 ring-[1.5px] ring-[var(--nv-text)] ring-offset-2 ring-offset-[var(--nv-surface)]' : ''
                    }`}
                  />
                </button>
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
              onAiExpand?.(id);
            }}
            title="AI Expand"
            aria-label="AI Expand"
            className="flex h-7 w-7 items-center justify-center rounded-xl text-[var(--nv-studio)] transition hover:bg-purple-500/12"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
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
        onClick={(e) => {
          if (isStudyMasked) {
            e.stopPropagation();
            onRevealStudy?.(id);
          }
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          if (isStudyMasked) {
            onRevealStudy?.(id);
            return;
          }
          if (!isReadOnly) setEditingNodeId(id);
        }}
        style={{
          borderWidth,
          borderColor: selected
            ? safeColor
            : isSearchMatch
              ? 'var(--nv-emerald)'
              : isClassicLeafBranch
                ? 'transparent'
                : isLeafTier
                  ? 'var(--nv-border)'
                  : `${safeColor}5c`,
          borderBottomWidth: isClassicLeafBranch ? 2 : undefined,
          borderBottomColor: isClassicLeafBranch ? (selected ? safeColor : `${safeColor}cc`) : undefined,
          backgroundColor: isClassicLeafBranch
            ? selected
              ? 'var(--nv-surface)'
              : 'transparent'
            : 'var(--nv-surface)',
          backgroundImage: isRoot
            ? `linear-gradient(135deg var(--in-oklab), ${safeColor}1c 0%, transparent 62%)`
            : depth <= 1
              ? `linear-gradient(145deg var(--in-oklab), ${safeColor}12 0%, transparent 68%)`
              : isClassicLeafBranch && selected
                ? `linear-gradient(145deg var(--in-oklab), ${safeColor}14 0%, transparent 80%)`
                : 'none',
          boxShadow: selected
            ? `var(--nv-inner-highlight), 0 0 0 2px ${safeColor}3d, 0 12px 26px ${safeColor}1f, var(--nv-shadow-md)`
            : isSearchMatch
              ? 'var(--nv-inner-highlight), 0 0 0 2px rgba(12, 138, 91, 0.42), var(--nv-shadow-md)'
              : isRoot
                ? `var(--nv-inner-highlight), 0 8px 22px ${safeColor}18, var(--nv-shadow-md)`
                : isClassicLeafBranch
                  ? 'none'
                  : isLeafTier
                    ? 'var(--nv-shadow-sm)'
                    : 'var(--nv-inner-highlight), var(--nv-shadow-sm)',
        }}
        className={`group/node relative ${widthClass} ${radiusClass} ${isClassicLeafBranch ? 'hover:bg-[var(--nv-hover)]' : 'border'} ${paddingClass} transition-[opacity,box-shadow,border-color,background-color] duration-150 ${isClassicLeafBranch ? '' : 'hover:shadow-[var(--nv-shadow-md)]'} ${
          isDropTarget ? 'nv-drop-target' : ''
        } ${isDimmed ? 'opacity-25' : 'opacity-100'}`}
      >
        {/* Top bar for Root node, tapered branch stripe for sub-levels */}
        {isRoot ? (
          <div
            aria-hidden="true"
            style={{ backgroundColor: safeColor }}
            className="absolute inset-x-5 top-0 h-[3px] rounded-b-full"
          />
        ) : !isClassicLeafBranch ? (
          <div
            aria-hidden="true"
            style={{ backgroundColor: safeColor }}
            className={`absolute inset-y-2.5 left-0 rounded-r-full ${
              depth <= 1 ? 'w-1.5 opacity-95' : 'w-[3px] opacity-80'
            }`}
          />
        ) : null}

        {/* 4 directional handles (ConnectionMode.Loose supports n-n links) */}
        <Handle id="top" type="source" position={Position.Top} className={HANDLE_CLS} />
        <Handle id="right" type="source" position={Position.Right} className={HANDLE_CLS} />
        <Handle id="bottom" type="source" position={Position.Bottom} className={HANDLE_CLS} />
        <Handle id="left" type="source" position={Position.Left} className={HANDLE_CLS} />

        <div className={isRoot || isClassicLeafBranch ? '' : 'pl-2'}>
          {isDropTarget && (
            <div className="mb-1 flex items-center justify-center">
              <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                {isVi ? 'Thả để gắn làm nhánh con' : 'Drop to reparent'}
              </span>
            </div>
          )}
          {isRoot && !isEditing && (
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span
                style={{
                  borderColor: `${safeColor}4d`,
                  backgroundColor: 'var(--nv-surface)',
                  backgroundImage: `linear-gradient(90deg, ${safeColor}18, ${safeColor}0a)`,
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text)]"
              >
                <Sparkles className="h-2.5 w-2.5" style={{ color: safeColor }} aria-hidden="true" />
                {t.canvas2d.rootBadge}
              </span>
            </div>
          )}

          <div className={`flex items-start justify-between gap-1.5 ${isStudyMasked ? 'select-none blur-sm' : ''}`}>
            {nodeStatus !== 'none' && !isEditing && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!isReadOnly) updateNode(id, { status: nextNodeStatus(node.status) });
                }}
                title={nodeStatus}
                className="nodrag mt-0.5 shrink-0 transition hover:scale-110"
              >
                {nodeStatus === 'done' ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                ) : nodeStatus === 'in-progress' ? (
                  <Clock3 className="h-4 w-4 text-amber-500" />
                ) : (
                  <Circle className="h-4 w-4 text-[var(--nv-text-muted)]" />
                )}
              </button>
            )}

            {isEditing ? (
              <textarea
                ref={inputRef}
                rows={1}
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    commitTitle();
                  } else if (e.key === 'Tab') {
                    e.preventDefault();
                    commitTitle();
                    addChildNode(id);
                  } else if (e.key === 'Escape') {
                    setDraftTitle(node.title);
                    setEditingNodeId(null);
                  }
                }}
                aria-label={t.canvas2d.editNodeTitleAria}
                className="nv-inline-textarea nodrag nowheel rounded-lg bg-[var(--nv-muted)] px-2 py-0.5 text-sm font-semibold leading-snug text-[var(--nv-text)] ring-1 ring-[var(--nv-accent)] focus:outline-none"
              />
            ) : (
              <div
                className={`min-w-0 flex-1 break-words leading-snug text-[var(--nv-text)] ${
                  isRoot ? 'text-[15px] font-bold' : depth <= 1 ? 'text-sm font-semibold' : 'text-[13px] font-semibold'
                } ${nodeStatus === 'done' ? 'line-through decoration-emerald-500/60 opacity-80' : ''}`}
              >
                {node.icon && <span className="mr-1.5 inline-block">{node.icon}</span>}
                {node.title}
              </div>
            )}

            <div className="flex shrink-0 items-center gap-1">
              {node.url && !isEditing && (
                <a
                  href={node.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title={node.url}
                  className="nodrag mt-0.5 text-[var(--nv-accent)] opacity-80 hover:opacity-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
              {hasNotes && !isEditing && (
                <span
                  title={t.canvas2d.hasNotesTitle}
                  className="mt-0.5 text-[var(--nv-text-muted)]"
                  aria-label={t.canvas2d.hasNotesAria}
                >
                  <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              )}
            </div>
          </div>

          {isStudyMasked && !isEditing && (
            <div className="mt-1.5 flex items-center justify-center">
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-500">
                <Eye className="h-3 w-3" aria-hidden="true" />
                {isVi ? 'Nhấn để mở' : 'Click to reveal'}
              </span>
            </div>
          )}

          {excerpt && !isEditing && (!isCompact || Boolean(selected)) && (
            <p className={`mt-1 line-clamp-1 text-[11px] leading-relaxed text-[var(--nv-text-muted)] ${isStudyMasked ? 'select-none blur-sm' : ''}`}>
              {excerpt}
            </p>
          )}

          {linkedBoard && !isEditing && (
            <div className="mt-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  void switchBoard(linkedBoard.id);
                }}
                title={isVi ? `Mở Mindmap: ${linkedBoard.name}` : `Open Mindmap: ${linkedBoard.name}`}
                className="nodrag inline-flex max-w-full items-center gap-1 rounded-md border border-indigo-500/35 bg-indigo-500/12 px-2 py-0.5 text-[10px] font-semibold text-indigo-400 transition hover:bg-indigo-500/20"
              >
                <span aria-hidden="true">↗</span>
                <span className="truncate">{linkedBoard.name}</span>
              </button>
            </div>
          )}

          {showFooterBadges && !isEditing && (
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

        {/* Subtree collapse/expand pill (top-right) & quick add child (bottom-right), keeping midpoint Handles unobstructed */}
        {!isEditing && !isReadOnly && (
          <>
            {childCount > 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSubtreeCollapse(id);
                }}
                title={
                  node.collapsed
                    ? isVi
                      ? 'Mở nhánh con'
                      : 'Expand subtree'
                    : isVi
                      ? 'Thu gọn nhánh con'
                      : 'Collapse subtree'
                }
                className={`nodrag absolute -right-2 -top-2 z-10 flex h-5 min-w-[22px] items-center justify-center rounded-full border px-1 font-mono text-[10px] font-bold shadow-sm transition ${
                  node.collapsed
                    ? 'border-sky-500 bg-sky-500 text-white'
                    : 'border-[var(--nv-border-strong)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] opacity-0 hover:border-[var(--nv-accent)] hover:text-[var(--nv-accent)] group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100'
                }`}
              >
                {node.collapsed ? `+${hiddenDescendantCount || childCount}` : <Minus className="h-3 w-3" />}
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                addChildNode(id);
              }}
              title={t.toolbar.addChildTooltip}
              aria-label={t.canvas2d.addChildAria(node.title)}
              className="nodrag absolute -bottom-3 right-2.5 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-[var(--nv-border-strong)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] opacity-0 shadow-sm transition-all hover:border-[var(--nv-emerald)] hover:text-[var(--nv-emerald)] group-hover/node:opacity-100 group-data-[selected=true]/node:opacity-100"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </>
  );
}

export const MindNode = memo(MindNodeComponent);

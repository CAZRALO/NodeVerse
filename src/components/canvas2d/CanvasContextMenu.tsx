import React, { useEffect, useRef } from 'react';
import {
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  ArrowLeftRight,
  Clipboard,
  Copy,
  CopyPlus,
  CornerDownRight,
  Crosshair,
  FolderMinus,
  GitFork,
  Maximize2,
  Minus,
  Network,
  Pencil,
  Play,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { LayoutDirection } from '../../types/graph';

export type ContextMenuTarget =
  | { kind: 'pane'; x: number; y: number; flowPos: { x: number; y: number } }
  | { kind: 'node'; x: number; y: number; nodeId: string }
  | { kind: 'edge'; x: number; y: number; edgeId: string };

interface CanvasContextMenuProps {
  target: ContextMenuTarget | null;
  onClose: () => void;
  onFitView: () => void;
  onOpenAiExpand?: (nodeId: string) => void;
  onApplyAutoLayout?: (direction: LayoutDirection) => void;
}

export function CanvasContextMenu({
  target,
  onClose,
  onFitView,
  onOpenAiExpand,
  onApplyAutoLayout,
}: CanvasContextMenuProps): React.ReactElement | null {
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';
  const menuRef = useRef<HTMLDivElement>(null);

  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const clipboard = useGraphStore((s) => s.clipboard);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);

  const addNode = useGraphStore((s) => s.addNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const setEditingNodeId = useGraphStore((s) => s.setEditingNodeId);
  const copySelectedNodes = useGraphStore((s) => s.copySelectedNodes);
  const pasteClipboard = useGraphStore((s) => s.pasteClipboard);
  const duplicateNodes = useGraphStore((s) => s.duplicateNodes);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const toggleSubtreeCollapse = useGraphStore((s) => s.toggleSubtreeCollapse);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const setSelectedNodes = useGraphStore((s) => s.setSelectedNodes);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const startPresentation = useGraphStore((s) => s.startPresentation);
  const updateEdge = useGraphStore((s) => s.updateEdge);
  const deleteEdge = useGraphStore((s) => s.deleteEdge);
  const selectEdge = useGraphStore((s) => s.selectEdge);

  useEffect(() => {
    if (!target) return;
    const handleDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', handleDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('mousedown', handleDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [target, onClose]);

  if (!target) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const menuW = 224;
  const menuH = target.kind === 'node' ? 350 : 210;
  const left = Math.max(8, Math.min(target.x, vw - menuW - 12));
  const top = Math.max(8, Math.min(target.y, vh - menuH - 12));

  const itemCls =
    'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)] disabled:opacity-40';

  const nodeObj = target.kind === 'node' ? nodes.find((n) => n.id === target.nodeId) : undefined;
  const hasChildren =
    target.kind === 'node'
      ? edges.some((e) => e.sourceId === target.nodeId && e.type === 'hierarchy')
      : false;
  const edgeObj = target.kind === 'edge' ? edges.find((e) => e.id === target.edgeId) : undefined;

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left, top, width: menuW }}
      className="nv-glass-panel nv-pop-in fixed z-50 rounded-2xl p-1.5"
    >
      {target.kind === 'pane' && (
        <>
          {!readOnlyPreview && (
            <button
              type="button"
              onClick={() => {
                addNode(target.flowPos);
                onClose();
              }}
              className={itemCls}
            >
              <Plus className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
              {isVi ? 'Thêm node tại đây' : 'Add node here'}
            </button>
          )}
          {!readOnlyPreview && clipboard && clipboard.nodes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                pasteClipboard();
                onClose();
              }}
              className={itemCls}
            >
              <Clipboard className="h-3.5 w-3.5 text-[var(--nv-accent)]" />
              {isVi ? 'Dán node' : 'Paste nodes'}
            </button>
          )}
          <div className="my-1 border-t border-[var(--nv-border)]" />
          {!readOnlyPreview && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (onApplyAutoLayout) onApplyAutoLayout('BALANCED');
                  else applyAutoLayout('BALANCED');
                  onClose();
                }}
                className={itemCls}
              >
                <Network className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
                {isVi ? 'Mindmap Cân đối 2 bên' : 'Balanced Mindmap'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onApplyAutoLayout) onApplyAutoLayout('LR');
                  else applyAutoLayout('LR');
                  onClose();
                }}
                className={itemCls}
              >
                <AlignHorizontalSpaceAround className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" />
                {isVi ? 'Dàn trang Ngang (LR)' : 'Auto-Layout LR'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (onApplyAutoLayout) onApplyAutoLayout('TB');
                  else applyAutoLayout('TB');
                  onClose();
                }}
                className={itemCls}
              >
                <AlignVerticalSpaceAround className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" />
                {isVi ? 'Dàn trang Dọc (TB)' : 'Auto-Layout TB'}
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onFitView();
              onClose();
            }}
            className={itemCls}
          >
            <Maximize2 className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" />
            {isVi ? 'Vừa màn hình' : 'Fit to screen'}
          </button>
        </>
      )}

      {target.kind === 'node' && nodeObj && (
        <>
          {!readOnlyPreview && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingNodeId(nodeObj.id);
                  onClose();
                }}
                className={itemCls}
              >
                <Pencil className="h-3.5 w-3.5 text-[var(--nv-accent)]" />
                {isVi ? 'Đổi tên (F2)' : 'Rename (F2)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  addChildNode(nodeObj.id);
                  onClose();
                }}
                className={itemCls}
              >
                <GitFork className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
                {isVi ? 'Thêm nhánh con (Tab)' : 'Add child (Tab)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  addSiblingNode(nodeObj.id);
                  onClose();
                }}
                className={itemCls}
              >
                <CornerDownRight className="h-3.5 w-3.5 text-[var(--nv-accent)]" />
                {isVi ? 'Thêm nhánh ngang (Enter)' : 'Add sibling (Enter)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  duplicateNodes([nodeObj.id]);
                  onClose();
                }}
                className={itemCls}
              >
                <CopyPlus className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" />
                {isVi ? 'Nhân bản (Ctrl+D)' : 'Duplicate (Ctrl+D)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedNodes([nodeObj.id]);
                  copySelectedNodes();
                  onClose();
                }}
                className={itemCls}
              >
                <Copy className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" />
                {isVi ? 'Sao chép (Ctrl+C)' : 'Copy (Ctrl+C)'}
              </button>
              {hasChildren && (
                <button
                  type="button"
                  onClick={() => {
                    toggleSubtreeCollapse(nodeObj.id);
                    onClose();
                  }}
                  className={itemCls}
                >
                  {nodeObj.collapsed ? (
                    <Plus className="h-3.5 w-3.5 text-sky-400" />
                  ) : (
                    <Minus className="h-3.5 w-3.5 text-sky-400" />
                  )}
                  {nodeObj.collapsed
                    ? isVi
                      ? 'Mở nhánh con'
                      : 'Expand subtree'
                    : isVi
                      ? 'Thu gọn nhánh con'
                      : 'Collapse subtree'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onOpenAiExpand?.(nodeObj.id);
                  onClose();
                }}
                className={itemCls}
              >
                <Wand2 className="h-3.5 w-3.5 text-purple-400" />
                {isVi ? 'Mở rộng ý tưởng với AI' : 'Expand with AI'}
              </button>
            </>
          )}

          <div className="my-1 border-t border-[var(--nv-border)]" />
          <button
            type="button"
            onClick={() => {
              selectSingleNode(nodeObj.id, true);
              onClose();
            }}
            className={itemCls}
          >
            <Crosshair className="h-3.5 w-3.5 text-[var(--nv-accent)]" />
            {isVi ? 'Xem chi tiết' : 'Inspect details'}
          </button>
          <button
            type="button"
            onClick={() => {
              startPresentation(nodeObj.id);
              onClose();
            }}
            className={itemCls}
          >
            <Play className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
            {isVi ? 'Thuyết trình từ đây' : 'Present from here'}
          </button>

          {!readOnlyPreview && (
            <>
              <div className="my-1 border-t border-[var(--nv-border)]" />
              <button
                type="button"
                onClick={() => {
                  deleteNodes([nodeObj.id]);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-rose-500 transition hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isVi ? 'Xóa node' : 'Delete node'}
              </button>
            </>
          )}
        </>
      )}

      {target.kind === 'edge' && edgeObj && (
        <>
          <button
            type="button"
            onClick={() => {
              selectEdge(edgeObj.id, true);
              onClose();
            }}
            className={itemCls}
          >
            <Pencil className="h-3.5 w-3.5 text-[var(--nv-accent)]" />
            {isVi ? 'Sửa nhãn liên kết' : 'Edit edge label'}
          </button>
          {!readOnlyPreview && (
            <>
              <button
                type="button"
                onClick={() => {
                  updateEdge(edgeObj.id, {
                    type: edgeObj.type === 'hierarchy' ? 'relation' : 'hierarchy',
                  });
                  onClose();
                }}
                className={itemCls}
              >
                <FolderMinus className="h-3.5 w-3.5 text-purple-400" />
                {edgeObj.type === 'hierarchy'
                  ? isVi
                    ? 'Đổi thành Móc nối chéo'
                    : 'Switch to Cross-Relation'
                  : isVi
                    ? 'Đổi thành Nhánh Mindmap'
                    : 'Switch to Hierarchy'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextDir =
                    edgeObj.direction === 'forward'
                      ? 'both'
                      : edgeObj.direction === 'both'
                        ? 'none'
                        : 'forward';
                  updateEdge(edgeObj.id, { direction: nextDir });
                  onClose();
                }}
                className={itemCls}
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[var(--nv-emerald)]" />
                {isVi ? 'Đổi chiều mũi tên' : 'Cycle arrow direction'}
              </button>
              <div className="my-1 border-t border-[var(--nv-border)]" />
              <button
                type="button"
                onClick={() => {
                  deleteEdge(edgeObj.id);
                  onClose();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-xs font-medium text-rose-500 transition hover:bg-rose-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isVi ? 'Cắt dây liên kết' : 'Disconnect edge'}
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

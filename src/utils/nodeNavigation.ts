import { useGraphStore } from '../store/useGraphStore';

export const FOCUS_NODE_2D_EVENT = 'nv-focus-node-2d';

/**
 * Selects and smoothly focuses a node in the active 2D or 3D viewport.
 */
export function navigateToGraphNode(nodeId: string, openInspector = true): void {
  const { viewMode, focusNodeIn3D, selectSingleNode } = useGraphStore.getState();
  if (viewMode === '3d') {
    focusNodeIn3D(nodeId);
    return;
  }
  selectSingleNode(nodeId, openInspector);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<{ nodeId: string }>(FOCUS_NODE_2D_EVENT, { detail: { nodeId } }));
  }
}

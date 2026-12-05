import { useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useGraphStore } from '../store/useGraphStore';
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from '../types/graph';

let staggerSeq = 0;

/**
 * Creates a new node centered in the current visible canvas pane with a subtle monotonic stagger
 * so repeated clicks never stack nodes directly on top of each other even after deletions.
 */
export function useAddNodeAtCenter(): () => void {
  const { screenToFlowPosition } = useReactFlow();
  const addNode = useGraphStore((s) => s.addNode);

  return useCallback(() => {
    const state = useGraphStore.getState();
    if (state.readOnlyPreview) return;

    const staggerIdx = staggerSeq % 6;
    staggerSeq = (staggerSeq + 1) % 6;
    const offset = (staggerIdx - 2.5) * 24;

    if (state.viewMode === '2d' && typeof window !== 'undefined') {
      const flowEl = typeof document !== 'undefined' ? document.querySelector('.react-flow') : null;
      const rect = flowEl?.getBoundingClientRect();
      const centerX = rect && rect.width > 0 ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const centerY = rect && rect.height > 0 ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const flowCenter = screenToFlowPosition({
        x: centerX + offset,
        y: centerY + offset,
      });
      addNode({
        x: flowCenter.x - DEFAULT_NODE_WIDTH / 2,
        y: flowCenter.y - DEFAULT_NODE_HEIGHT / 2,
      });
      return;
    }

    const created = addNode({
      x: 240 + staggerIdx * 32,
      y: 200 + staggerIdx * 32,
    });
    if (state.viewMode === '3d') {
      useGraphStore.getState().focusNodeIn3D(created.id);
      useGraphStore.getState().selectSingleNode(created.id, true);
    }
  }, [screenToFlowPosition, addNode]);
}

import { useCallback } from 'react';
import { useReactFlow } from '@xyflow/react';
import { useGraphStore } from '../store/useGraphStore';
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from '../types/graph';

/**
 * Creates a new node centered in the current viewport with a subtle stagger
 * so repeated clicks never stack nodes directly on top of each other.
 */
export function useAddNodeAtCenter(): () => void {
  const { screenToFlowPosition } = useReactFlow();
  const addNode = useGraphStore((s) => s.addNode);

  return useCallback(() => {
    const state = useGraphStore.getState();
    const staggerIdx = state.nodes.length % 6;
    const offset = (staggerIdx - 2.5) * 24;

    if (state.viewMode === '2d' && typeof window !== 'undefined') {
      const flowCenter = screenToFlowPosition({
        x: window.innerWidth / 2 + offset,
        y: window.innerHeight / 2 + offset,
      });
      addNode({
        x: flowCenter.x - DEFAULT_NODE_WIDTH / 2,
        y: flowCenter.y - DEFAULT_NODE_HEIGHT / 2,
      });
      return;
    }

    addNode({
      x: 240 + staggerIdx * 32,
      y: 200 + staggerIdx * 32,
    });
  }, [screenToFlowPosition, addNode]);
}

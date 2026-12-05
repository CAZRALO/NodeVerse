export type ViewMode = '2d' | '3d' | 'forum';
export type NodeStatus = 'none' | 'todo' | 'in-progress' | 'done';

export const DEFAULT_BOARD_ID = 'board-default';

export interface BoardData {
  id: string;
  name: string;
  description?: string;
  color: string;
  icon?: string;
  createdAt: number;
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}

export interface NodeData {
  id: string;
  boardId?: string;
  title: string;
  description?: string;
  color: string;
  tags: string[];
  groupId?: string | null;
  icon?: string;
  status?: NodeStatus;
  url?: string;
  linkedBoardId?: string;
  collapsed?: boolean;
  position2D: { x: number; y: number };
  createdAt: number;
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}

export type EdgeType = 'hierarchy' | 'relation';
export type EdgeDirection = 'none' | 'forward' | 'both';

export interface EdgeData {
  id: string;
  boardId?: string;
  sourceId: string;
  targetId: string;
  label?: string;
  type: EdgeType;
  direction: EdgeDirection;
  color?: string;
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}

export interface GroupData {
  id: string;
  boardId?: string;
  name: string;
  color: string;
  collapsed: boolean;
  position2D?: { x: number; y: number };
  dimensions2D?: { width: number; height: number };
  updatedAt: number;
  syncStatus?: 'synced' | 'dirty' | 'deleted';
}

export type LayoutDirection = 'LR' | 'TB' | 'BALANCED';

export interface GraphExportPayload {
  version: number;
  exportedAt: string;
  app: 'nodeverse' | 'nexus-mind';
  board?: Partial<BoardData>;
  boards?: BoardData[];
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}

export type SyncState = 'local' | 'idle' | 'syncing' | 'synced' | 'offline' | 'error';

export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export const NODE_COLOR_PALETTE = [
  '#38BDF8', // Sky
  '#22C55E', // Emerald
  '#A855F7', // Purple
  '#F59E0B', // Amber
  '#F43F5E', // Rose
  '#14B8A6', // Teal
  '#6366F1', // Indigo
  '#EC4899', // Pink
] as const;

export const DEFAULT_NODE_WIDTH = 224;
export const DEFAULT_NODE_HEIGHT = 76;
export const COLLAPSED_GROUP_WIDTH = 232;
export const COLLAPSED_GROUP_HEIGHT = 86;

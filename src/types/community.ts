import type { EdgeData, GroupData, NodeData } from './graph';

export type AuthProviderMode = 'supabase' | 'local';

export interface UserAccount {
  id: string;
  email: string;
  displayName: string;
  handle: string;
  avatarColor: string;
  bio?: string;
  provider: AuthProviderMode;
  createdAt: number;
  updatedAt: number;
}

export interface LocalUserRecord {
  id: string;
  email: string;
  handle: string;
  displayName: string;
  avatarColor: string;
  bio?: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: number;
  updatedAt: number;
}

export interface MindmapSnapshot {
  nodes: NodeData[];
  edges: EdgeData[];
  groups: GroupData[];
}

export type ForumCategory =
  | 'all'
  | 'tech'
  | 'business'
  | 'study'
  | 'creative'
  | 'personal';

export interface ForumPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarColor: string;
  title: string;
  summary: string;
  category: Exclude<ForumCategory, 'all'>;
  tags: string[];
  snapshot: MindmapSnapshot;
  nodeCount: number;
  edgeCount: number;
  groupCount: number;
  likes: string[];
  cloneCount: number;
  commentCount: number;
  createdAt: number;
  updatedAt: number;
}

export interface ForumComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatarColor: string;
  content: string;
  createdAt: number;
}

export type SharePermission = 'view' | 'edit';

export interface SharedMindmapRecord {
  id: string;
  shareCode: string;
  ownerId: string;
  ownerName: string;
  ownerHandle: string;
  ownerAvatarColor: string;
  recipientEmail?: string;
  recipientHandle?: string;
  permission: SharePermission;
  title: string;
  message?: string;
  snapshot: MindmapSnapshot;
  createdAt: number;
  expiresAt?: number;
}

export interface PortableShareEnvelope {
  v: 1;
  code?: string;
  title: string;
  authorName: string;
  authorHandle: string;
  message?: string;
  permission: SharePermission;
  createdAt: number;
  snapshot: MindmapSnapshot;
}

export interface IncomingSharePreview {
  title: string;
  authorName: string;
  authorHandle: string;
  message?: string;
  permission: SharePermission;
  code?: string;
  snapshot: MindmapSnapshot;
  createdAt: number;
}

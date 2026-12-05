import type { EdgeData, GroupData, NodeData } from './graph';

export type AuthProviderMode = 'supabase' | 'local';

export type UserRole = 'guest' | 'user' | 'admin';
export type AccountRole = Exclude<UserRole, 'guest'>;

export interface UserAccount {
  id: string;
  email: string;
  displayName: string;
  handle: string;
  avatarColor: string;
  bio?: string;
  role: AccountRole;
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
  role?: AccountRole;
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
  authorRole?: AccountRole;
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
  authorRole?: AccountRole;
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

export function getUserRole(user: UserAccount | null | undefined): UserRole {
  return user ? user.role : 'guest';
}

export function isAdminUser(user: UserAccount | null | undefined): boolean {
  return user?.role === 'admin';
}

export function canPublishForumPost(user: UserAccount | null | undefined): boolean {
  return Boolean(user);
}

export function canInteractForum(user: UserAccount | null | undefined): boolean {
  return Boolean(user);
}

export function canDeleteForumPost(
  user: UserAccount | null | undefined,
  post: Pick<ForumPost, 'authorId'>,
): boolean {
  return Boolean(user && (user.role === 'admin' || user.id === post.authorId));
}

export function canDeleteForumComment(
  user: UserAccount | null | undefined,
  comment: Pick<ForumComment, 'authorId'>,
): boolean {
  return Boolean(user && (user.role === 'admin' || user.id === comment.authorId));
}

export function canManageUserRoles(user: UserAccount | null | undefined): boolean {
  return Boolean(user && user.role === 'admin' && user.provider === 'local');
}

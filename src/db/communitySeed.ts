import type { ForumPost, MindmapSnapshot } from '../types/community';
import { ensureDefaultAdminAccount } from './authService';
import { localDb } from './localDb';

const LEGACY_FAKE_POST_IDS = new Set([
  'post-seed-ai-2026',
  'post-seed-saas-gtm',
  'post-seed-zettelkasten',
]);

function isLegacyFakePost(post: ForumPost): boolean {
  return (
    LEGACY_FAKE_POST_IDS.has(post.id) ||
    post.id.startsWith('post-seed-') ||
    post.authorId.startsWith('seed-')
  );
}

async function purgeLegacyFakeForumData(): Promise<void> {
  const purgedMeta = await localDb.meta.get('forum_fake_purged_v1');
  const existingPosts = await localDb.forumPosts.toArray();
  const existingComments = await localDb.forumComments.toArray();

  const fakePosts = existingPosts.filter(isLegacyFakePost);
  const fakePostIds = new Set(fakePosts.map((p) => p.id));

  const fakeCommentIds = existingComments
    .filter(
      (c) =>
        c.id.startsWith('cmt-seed-') ||
        c.authorId.startsWith('seed-') ||
        fakePostIds.has(c.postId),
    )
    .map((c) => c.id);

  const postsWithFakeLikes = existingPosts.filter(
    (p) => !fakePostIds.has(p.id) && p.likes.some((uid) => uid.startsWith('seed-')),
  );

  const needsPurge =
    !purgedMeta ||
    fakePosts.length > 0 ||
    fakeCommentIds.length > 0 ||
    postsWithFakeLikes.length > 0;

  if (!needsPurge) return;

  await localDb.transaction(
    'rw',
    localDb.forumPosts,
    localDb.forumComments,
    localDb.meta,
    async () => {
      if (fakePosts.length > 0) {
        await localDb.forumPosts.bulkDelete(fakePosts.map((p) => p.id));
      }
      if (fakeCommentIds.length > 0) {
        await localDb.forumComments.bulkDelete(fakeCommentIds);
      }
      if (postsWithFakeLikes.length > 0) {
        await localDb.forumPosts.bulkPut(
          postsWithFakeLikes.map((p) => ({
            ...p,
            likes: p.likes.filter((uid) => !uid.startsWith('seed-')),
          })),
        );
      }
      await localDb.meta.delete('forum_seeded_v1');
      await localDb.meta.put({ key: 'forum_fake_purged_v1', value: 'true' });
    },
  );
}

function buildAdminPost(
  admin: {
    id: string;
    displayName: string;
    handle: string;
    avatarColor: string;
  },
  spec: {
    id: string;
    title: string;
    summary: string;
    category: ForumPost['category'];
    tags: string[];
    createdAt: number;
    snapshot: MindmapSnapshot;
  },
): ForumPost {
  return {
    id: spec.id,
    authorId: admin.id,
    authorName: admin.displayName,
    authorHandle: admin.handle,
    authorAvatarColor: admin.avatarColor,
    authorRole: 'admin',
    title: spec.title,
    summary: spec.summary,
    category: spec.category,
    tags: spec.tags,
    snapshot: spec.snapshot,
    nodeCount: spec.snapshot.nodes.length,
    edgeCount: spec.snapshot.edges.length,
    groupCount: spec.snapshot.groups.length,
    likes: [],
    cloneCount: 0,
    commentCount: 0,
    createdAt: spec.createdAt,
    updatedAt: spec.createdAt,
  };
}

export async function seedForumIfNeeded(): Promise<void> {
  const admin = await ensureDefaultAdminAccount();
  await purgeLegacyFakeForumData();

  const adminSeeded = await localDb.meta.get('forum_admin_seeded_v1');
  if (adminSeeded) return;

  const base = Date.now() - 1000 * 60 * 60 * 6;

  const adminPosts: ForumPost[] = [
    buildAdminPost(admin, {
      id: 'post-admin-nodeverse-guide',
      title: 'Hướng dẫn làm chủ NodeVerse (2D, 3D & Multi-Board)',
      summary:
        'Bản đồ tổng quan chính thức do Admin biên soạn giúp bạn làm quen nhanh với canvas 2D, đồ thị tri thức 3D, cổng liên kết Multi-Board và trợ lý AI.',
      category: 'study',
      tags: ['nodeverse', 'guide', 'mindmap', '3d-graph'],
      createdAt: base,
      snapshot: {
        groups: [
          {
            id: 'g-nv-2d',
            name: 'Tư duy 2D & Cấu trúc',
            color: '#38BDF8',
            collapsed: false,
            position2D: { x: 290, y: 60 },
            dimensions2D: { width: 580, height: 230 },
            updatedAt: base,
          },
          {
            id: 'g-nv-3d',
            name: 'Không gian 3D & Kết nối',
            color: '#A855F7',
            collapsed: false,
            position2D: { x: 290, y: 330 },
            dimensions2D: { width: 580, height: 230 },
            updatedAt: base,
          },
        ],
        nodes: [
          {
            id: 'n-nv-root',
            title: 'Làm chủ NodeVerse',
            description: 'Hệ thống ghi chú không gian kết hợp Mindmap 2D và Knowledge Graph 3D.',
            color: '#6366F1',
            tags: ['core', 'admin'],
            groupId: null,
            position2D: { x: 20, y: 245 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-nodes',
            title: 'Tạo nhánh & Phím tắt',
            description: 'Tab tạo node con, Enter tạo node anh em, Space mở nhanh Command Palette.',
            color: '#38BDF8',
            tags: ['shortcuts'],
            groupId: 'g-nv-2d',
            position2D: { x: 320, y: 115 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-groups',
            title: 'Nhóm chủ đề & Collapse',
            description: 'Gom cụm node vào Group, thu gọn nhánh phụ để tập trung khi trình chiếu.',
            color: '#0EA5E9',
            tags: ['groups'],
            groupId: 'g-nv-2d',
            position2D: { x: 600, y: 100 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-layout',
            title: 'Auto-Layout & Lasso',
            description: 'Sắp xếp cây tự động với Dagre và chọn nhiều node bằng vùng kéo Lasso.',
            color: '#22C55E',
            tags: ['layout'],
            groupId: 'g-nv-2d',
            position2D: { x: 600, y: 205 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-3dview',
            title: 'Đồ thị 3D & Universe',
            description: 'Quan sát cụm tri thức dưới dạng quả cầu 3D và cầu nối giữa nhiều Board.',
            color: '#A855F7',
            tags: ['3d', 'universe'],
            groupId: 'g-nv-3d',
            position2D: { x: 320, y: 390 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-portal',
            title: 'Portal & Wikilinks [[...]]',
            description: 'Liên kết chéo giữa các Board bằng cổng chuyển tiếp hoặc cú pháp wikilink.',
            color: '#EC4899',
            tags: ['multiboard'],
            groupId: 'g-nv-3d',
            position2D: { x: 600, y: 375 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-ai',
            title: 'AI Studio & Connectors',
            description: 'Sinh sơ đồ từ prompt, tóm tắt nhánh và nhập/xuất OPML, FreeMind, Mermaid.',
            color: '#14B8A6',
            tags: ['ai', 'export'],
            groupId: 'g-nv-3d',
            position2D: { x: 600, y: 480 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-nv-sync',
            title: 'Local-First & Cloud Sync',
            description: 'Lưu tức thì trên IndexedDB, hỗ trợ sao lưu Google Drive, OneDrive hoặc Supabase.',
            color: '#F59E0B',
            tags: ['sync', 'backup'],
            groupId: null,
            position2D: { x: 30, y: 65 },
            createdAt: base,
            updatedAt: base,
          },
        ],
        edges: [
          { id: 'e-nv-1', sourceId: 'n-nv-root', targetId: 'n-nv-sync', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-2', sourceId: 'n-nv-root', targetId: 'n-nv-nodes', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-3', sourceId: 'n-nv-nodes', targetId: 'n-nv-groups', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-4', sourceId: 'n-nv-nodes', targetId: 'n-nv-layout', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-5', sourceId: 'n-nv-root', targetId: 'n-nv-3dview', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-6', sourceId: 'n-nv-3dview', targetId: 'n-nv-portal', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-7', sourceId: 'n-nv-3dview', targetId: 'n-nv-ai', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-nv-x1', sourceId: 'n-nv-groups', targetId: 'n-nv-3dview', label: 'tạo cụm cầu 3D', type: 'relation', direction: 'forward', color: '#A855F7', updatedAt: base },
          { id: 'e-nv-x2', sourceId: 'n-nv-ai', targetId: 'n-nv-layout', label: 'tự căn chỉnh', type: 'relation', direction: 'forward', color: '#14B8A6', updatedAt: base },
        ],
      },
    }),
    buildAdminPost(admin, {
      id: 'post-admin-system-design',
      title: 'Kiến trúc Hệ thống Web Hiện đại (System Design)',
      summary:
        'Khung thiết kế hệ thống phân tán chuẩn mực từ lớp biên (CDN, API Gateway), bộ nhớ đệm, hàng đợi bất đồng bộ tới quan sát hệ thống (Observability).',
      category: 'tech',
      tags: ['system-design', 'architecture', 'backend', 'cloud'],
      createdAt: base + 1800_000,
      snapshot: {
        groups: [
          {
            id: 'g-sd-edge',
            name: 'Giao tiếp & Hiệu năng',
            color: '#0EA5E9',
            collapsed: false,
            position2D: { x: 290, y: 60 },
            dimensions2D: { width: 580, height: 230 },
            updatedAt: base,
          },
          {
            id: 'g-sd-data',
            name: 'Dữ liệu & Vận hành',
            color: '#22C55E',
            collapsed: false,
            position2D: { x: 290, y: 330 },
            dimensions2D: { width: 580, height: 230 },
            updatedAt: base,
          },
        ],
        nodes: [
          {
            id: 'n-sd-root',
            title: 'Modern Web Architecture',
            description: 'Cân bằng giữa độ trễ thấp, tính sẵn sàng cao và khả năng mở rộng ngang.',
            color: '#6366F1',
            tags: ['system'],
            groupId: null,
            position2D: { x: 20, y: 245 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-gateway',
            title: 'CDN & API Gateway',
            description: 'TLS termination, rate limiting, routing và xác thực JWT tại lớp biên.',
            color: '#0EA5E9',
            tags: ['edge', 'security'],
            groupId: 'g-sd-edge',
            position2D: { x: 320, y: 120 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-cache',
            title: 'Multi-Layer Caching',
            description: 'Browser Cache, Edge Cache và Redis Cache-Aside giảm tải truy vấn DB.',
            color: '#38BDF8',
            tags: ['redis', 'cache'],
            groupId: 'g-sd-edge',
            position2D: { x: 600, y: 100 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-queue',
            title: 'Async Queue & Workers',
            description: 'Tách tác vụ nặng sang Message Broker (Kafka/RabbitMQ) với retry & DLQ.',
            color: '#EC4899',
            tags: ['async', 'queue'],
            groupId: 'g-sd-edge',
            position2D: { x: 600, y: 205 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-db',
            title: 'Primary DB & Read Replicas',
            description: 'Phân tách đọc/ghi, đánh index hợp lý và chiến lược sharding khi tăng trưởng.',
            color: '#22C55E',
            tags: ['postgres', 'database'],
            groupId: 'g-sd-data',
            position2D: { x: 320, y: 390 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-obs',
            title: 'Logs, Metrics & Traces',
            description: 'OpenTelemetry theo dõi độ trễ p95/p99, tỷ lệ lỗi và cảnh báo SLA.',
            color: '#14B8A6',
            tags: ['observability'],
            groupId: 'g-sd-data',
            position2D: { x: 600, y: 375 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-resilience',
            title: 'Circuit Breaker & Failover',
            description: 'Cô lập lỗi dịch vụ phụ thuộc, graceful degradation và sao lưu đa vùng.',
            color: '#F59E0B',
            tags: ['reliability'],
            groupId: 'g-sd-data',
            position2D: { x: 600, y: 480 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-sd-cicd',
            title: 'CI/CD & Canary Rollout',
            description: 'Kiểm thử tự động, triển khai từng phần trăm lưu lượng và rollback nhanh.',
            color: '#A855F7',
            tags: ['devops'],
            groupId: null,
            position2D: { x: 30, y: 65 },
            createdAt: base,
            updatedAt: base,
          },
        ],
        edges: [
          { id: 'e-sd-1', sourceId: 'n-sd-root', targetId: 'n-sd-cicd', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-2', sourceId: 'n-sd-root', targetId: 'n-sd-gateway', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-3', sourceId: 'n-sd-gateway', targetId: 'n-sd-cache', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-4', sourceId: 'n-sd-gateway', targetId: 'n-sd-queue', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-5', sourceId: 'n-sd-root', targetId: 'n-sd-db', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-6', sourceId: 'n-sd-db', targetId: 'n-sd-obs', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-7', sourceId: 'n-sd-db', targetId: 'n-sd-resilience', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-sd-x1', sourceId: 'n-sd-cache', targetId: 'n-sd-db', label: 'giảm tải đọc', type: 'relation', direction: 'forward', color: '#22C55E', updatedAt: base },
          { id: 'e-sd-x2', sourceId: 'n-sd-queue', targetId: 'n-sd-resilience', label: 'chống quá tải', type: 'relation', direction: 'both', color: '#F59E0B', updatedAt: base },
        ],
      },
    }),
    buildAdminPost(admin, {
      id: 'post-admin-product-strategy',
      title: 'Khung Chiến lược Sản phẩm & OKR Theo Quý',
      summary:
        'Mẫu mindmap chuẩn giúp đội ngũ sản phẩm liên kết tầm nhìn, chân dung người dùng, mục tiêu OKR và kế hoạch thực thi theo từng quý.',
      category: 'business',
      tags: ['product', 'okr', 'strategy', 'roadmap'],
      createdAt: base + 3600_000,
      snapshot: {
        groups: [
          {
            id: 'g-ps-discovery',
            name: 'Khám phá & Định vị',
            color: '#F59E0B',
            collapsed: false,
            position2D: { x: 290, y: 70 },
            dimensions2D: { width: 560, height: 215 },
            updatedAt: base,
          },
          {
            id: 'g-ps-delivery',
            name: 'Thực thi & Tăng trưởng',
            color: '#14B8A6',
            collapsed: false,
            position2D: { x: 290, y: 325 },
            dimensions2D: { width: 560, height: 220 },
            updatedAt: base,
          },
        ],
        nodes: [
          {
            id: 'n-ps-root',
            title: 'Product Strategy & OKR',
            description: 'Kết nối bài toán người dùng với kết quả kinh doanh đo lường được.',
            color: '#22C55E',
            tags: ['strategy'],
            groupId: null,
            position2D: { x: 20, y: 245 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-ps-icp',
            title: 'Phân khúc & Nỗi đau lõi',
            description: 'Xác định rõ đối tượng hưởng lợi lớn nhất và tần suất vấn đề.',
            color: '#F59E0B',
            tags: ['discovery', 'ux'],
            groupId: 'g-ps-discovery',
            position2D: { x: 320, y: 135 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-ps-value',
            title: 'Giá trị khác biệt (UVP)',
            description: 'Lý do người dùng chọn sản phẩm của bạn thay vì giải pháp thay thế.',
            color: '#EC4899',
            tags: ['positioning'],
            groupId: 'g-ps-discovery',
            position2D: { x: 590, y: 135 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-ps-okr',
            title: 'Mục tiêu & Key Results',
            description: 'Tối đa 3 Objective mỗi quý gắn với chỉ số Activation và Retention.',
            color: '#14B8A6',
            tags: ['okr', 'metrics'],
            groupId: 'g-ps-delivery',
            position2D: { x: 320, y: 390 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-ps-roadmap',
            title: 'Now / Next / Later Roadmap',
            description: 'Ưu tiên theo tác động (Impact) và chi phí thực hiện (Effort).',
            color: '#38BDF8',
            tags: ['roadmap'],
            groupId: 'g-ps-delivery',
            position2D: { x: 590, y: 370 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-ps-loop',
            title: 'Vòng lặp phản hồi thực tế',
            description: 'Phân tích hành vi sử dụng, phỏng vấn sau phát hành và tinh chỉnh.',
            color: '#6366F1',
            tags: ['feedback'],
            groupId: 'g-ps-delivery',
            position2D: { x: 590, y: 475 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-ps-align',
            title: 'Đồng bộ liên phòng ban',
            description: 'Product, Engineering, Design và Marketing dùng chung một bản đồ mục tiêu.',
            color: '#A855F7',
            tags: ['teamwork'],
            groupId: null,
            position2D: { x: 30, y: 65 },
            createdAt: base,
            updatedAt: base,
          },
        ],
        edges: [
          { id: 'e-ps-1', sourceId: 'n-ps-root', targetId: 'n-ps-align', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-ps-2', sourceId: 'n-ps-root', targetId: 'n-ps-icp', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-ps-3', sourceId: 'n-ps-icp', targetId: 'n-ps-value', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-ps-4', sourceId: 'n-ps-root', targetId: 'n-ps-okr', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-ps-5', sourceId: 'n-ps-okr', targetId: 'n-ps-roadmap', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-ps-6', sourceId: 'n-ps-okr', targetId: 'n-ps-loop', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-ps-x1', sourceId: 'n-ps-value', targetId: 'n-ps-okr', label: 'định hướng chỉ số', type: 'relation', direction: 'forward', color: '#14B8A6', updatedAt: base },
          { id: 'e-ps-x2', sourceId: 'n-ps-loop', targetId: 'n-ps-icp', label: 'cập nhật insight', type: 'relation', direction: 'forward', color: '#F59E0B', updatedAt: base },
        ],
      },
    }),
    buildAdminPost(admin, {
      id: 'post-admin-pkm-workflow',
      title: 'Quy trình Học sâu & Kho Tri Thức Cá Nhân (PKM)',
      summary:
        'Biến thông tin rời rạc thành mạng lưới ghi chú có tính kết nối cao: Thu thập nhanh, chưng cất ý nguyên tử, liên kết chéo và tạo đầu ra thực tế.',
      category: 'personal',
      tags: ['pkm', 'learning', 'zettelkasten', 'productivity'],
      createdAt: base + 5400_000,
      snapshot: {
        groups: [
          {
            id: 'g-pkm-input',
            name: 'Nạp & Xử lý thông tin',
            color: '#38BDF8',
            collapsed: false,
            position2D: { x: 290, y: 70 },
            dimensions2D: { width: 560, height: 215 },
            updatedAt: base,
          },
          {
            id: 'g-pkm-output',
            name: 'Liên kết & Ứng dụng',
            color: '#A855F7',
            collapsed: false,
            position2D: { x: 290, y: 325 },
            dimensions2D: { width: 560, height: 220 },
            updatedAt: base,
          },
        ],
        nodes: [
          {
            id: 'n-pkm-root',
            title: 'Personal Knowledge System',
            description: 'Học chủ động bằng cách diễn giải lại và kết nối khái niệm.',
            color: '#A855F7',
            tags: ['pkm'],
            groupId: null,
            position2D: { x: 20, y: 245 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-pkm-inbox',
            title: 'Capture & Inbox nhanh',
            description: 'Ghi nhận ý tưởng, trích dẫn sách và câu hỏi ngay khi nảy sinh.',
            color: '#38BDF8',
            tags: ['capture'],
            groupId: 'g-pkm-input',
            position2D: { x: 320, y: 135 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-pkm-distill',
            title: 'Diễn giải & Chưng cất',
            description: 'Viết lại bằng ngôn ngữ của mình theo nguyên tắc 1 node = 1 ý rõ ràng.',
            color: '#14B8A6',
            tags: ['feynman'],
            groupId: 'g-pkm-input',
            position2D: { x: 590, y: 135 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-pkm-evergreen',
            title: 'Ghi chú nguyên tử (Evergreen)',
            description: 'Các khái niệm bền vững có thể tái sử dụng trong nhiều dự án khác nhau.',
            color: '#22C55E',
            tags: ['evergreen'],
            groupId: 'g-pkm-output',
            position2D: { x: 320, y: 390 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-pkm-moc',
            title: 'Bản đồ chủ đề (MOC)',
            description: 'Dùng Group và Portal liên kết các ghi chú rời thành bức tranh tổng thể.',
            color: '#EC4899',
            tags: ['moc'],
            groupId: 'g-pkm-output',
            position2D: { x: 590, y: 370 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-pkm-create',
            title: 'Sản phẩm & Chia sẻ',
            description: 'Chuyển hóa ghi chú thành bài viết, bài giảng hoặc kế hoạch hành động.',
            color: '#F59E0B',
            tags: ['output'],
            groupId: 'g-pkm-output',
            position2D: { x: 590, y: 475 },
            createdAt: base,
            updatedAt: base,
          },
          {
            id: 'n-pkm-review',
            title: 'Rà soát định kỳ hàng tuần',
            description: 'Dọn dẹp inbox, nối liên kết mới và kiểm tra tiến độ mục tiêu học tập.',
            color: '#6366F1',
            tags: ['habit'],
            groupId: null,
            position2D: { x: 30, y: 65 },
            createdAt: base,
            updatedAt: base,
          },
        ],
        edges: [
          { id: 'e-pkm-1', sourceId: 'n-pkm-root', targetId: 'n-pkm-review', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-pkm-2', sourceId: 'n-pkm-root', targetId: 'n-pkm-inbox', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-pkm-3', sourceId: 'n-pkm-inbox', targetId: 'n-pkm-distill', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-pkm-4', sourceId: 'n-pkm-root', targetId: 'n-pkm-evergreen', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-pkm-5', sourceId: 'n-pkm-evergreen', targetId: 'n-pkm-moc', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-pkm-6', sourceId: 'n-pkm-evergreen', targetId: 'n-pkm-create', type: 'hierarchy', direction: 'forward', updatedAt: base },
          { id: 'e-pkm-x1', sourceId: 'n-pkm-distill', targetId: 'n-pkm-evergreen', label: 'tích lũy vào kho', type: 'relation', direction: 'forward', color: '#22C55E', updatedAt: base },
          { id: 'e-pkm-x2', sourceId: 'n-pkm-moc', targetId: 'n-pkm-create', label: 'tạo dàn ý nhanh', type: 'relation', direction: 'forward', color: '#EC4899', updatedAt: base },
        ],
      },
    }),
  ];

  await localDb.transaction('rw', localDb.forumPosts, localDb.meta, async () => {
    await localDb.forumPosts.bulkPut(adminPosts);
    await localDb.meta.put({ key: 'forum_admin_seeded_v1', value: 'true' });
  });
}

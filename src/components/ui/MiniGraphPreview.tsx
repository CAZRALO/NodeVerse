import React, { memo, useMemo } from 'react';
import type { MindmapSnapshot } from '../../types/community';
import { computeNodeHierarchyMeta } from '../../utils/graphGeometry';

interface MiniGraphPreviewProps {
  snapshot: MindmapSnapshot;
  height?: number;
  className?: string;
  label?: string;
}

const VIEW_W = 280;
const VIEW_H = 140;
const PAD_X = 24;
const PAD_Y = 20;

export const MiniGraphPreview = memo(function MiniGraphPreview({
  snapshot,
  height = 136,
  className = '',
  label = 'Mindmap preview',
}: MiniGraphPreviewProps): React.ReactElement {
  const layout = useMemo(() => {
    const activeNodes = snapshot.nodes.filter((n) => n.syncStatus !== 'deleted');
    const activeEdges = snapshot.edges.filter((e) => e.syncStatus !== 'deleted');
    if (activeNodes.length === 0) return null;

    const meta = computeNodeHierarchyMeta(activeNodes, activeEdges);

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of activeNodes) {
      if (n.position2D.x < minX) minX = n.position2D.x;
      if (n.position2D.x > maxX) maxX = n.position2D.x;
      if (n.position2D.y < minY) minY = n.position2D.y;
      if (n.position2D.y > maxY) maxY = n.position2D.y;
    }

    const spanX = Math.max(120, maxX - minX);
    const spanY = Math.max(80, maxY - minY);
    const scaleX = (VIEW_W - PAD_X * 2) / spanX;
    const scaleY = (VIEW_H - PAD_Y * 2) / spanY;
    const scale = Math.min(scaleX, scaleY);

    const offsetX = (VIEW_W - spanX * scale) / 2;
    const offsetY = (VIEW_H - spanY * scale) / 2;

    const posMap = new Map<string, { x: number; y: number; color: string; isRoot: boolean }>();
    for (const n of activeNodes) {
      posMap.set(n.id, {
        x: offsetX + (n.position2D.x - minX) * scale,
        y: offsetY + (n.position2D.y - minY) * scale,
        color: n.color || '#38BDF8',
        isRoot: Boolean(meta.get(n.id)?.isRoot),
      });
    }

    return { activeNodes, activeEdges, posMap };
  }, [snapshot]);

  return (
    <div
      style={{ height }}
      className={`relative w-full overflow-hidden rounded-xl border border-[var(--nv-border)] bg-[var(--nv-canvas)] ${className}`}
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={label}
        className="h-full w-full"
      >
        <defs>
          <radialGradient id="nv-mini-glow" cx="50%" cy="50%" r="65%">
            <stop offset="0%" stopColor="var(--nv-accent)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--nv-accent)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width={VIEW_W} height={VIEW_H} fill="url(#nv-mini-glow)" />

        {layout &&
          layout.activeEdges.map((edge) => {
            const s = layout.posMap.get(edge.sourceId);
            const t = layout.posMap.get(edge.targetId);
            if (!s || !t) return null;
            const cx = (s.x + t.x) / 2;
            const cy = s.y;
            const isHierarchy = edge.type === 'hierarchy';
            const stroke = edge.color || (isHierarchy ? t.color : '#A855F7');
            return (
              <path
                key={edge.id}
                d={`M ${s.x.toFixed(1)} ${s.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${t.x.toFixed(1)} ${t.y.toFixed(1)}`}
                fill="none"
                stroke={stroke}
                strokeWidth={isHierarchy ? 1.5 : 1.15}
                strokeOpacity={isHierarchy ? 0.65 : 0.45}
                strokeDasharray={isHierarchy ? undefined : '3 3'}
                strokeLinecap="round"
              />
            );
          })}

        {layout &&
          layout.activeNodes.map((n) => {
            const pt = layout.posMap.get(n.id);
            if (!pt) return null;
            const w = pt.isRoot ? 20 : 14;
            const h = pt.isRoot ? 9 : 6.5;
            return (
              <g key={n.id}>
                {pt.isRoot && (
                  <rect
                    x={pt.x - w / 2 - 2.5}
                    y={pt.y - h / 2 - 2.5}
                    width={w + 5}
                    height={h + 5}
                    rx={5}
                    fill={pt.color}
                    fillOpacity={0.22}
                  />
                )}
                <rect
                  x={pt.x - w / 2}
                  y={pt.y - h / 2}
                  width={w}
                  height={h}
                  rx={3.2}
                  fill="var(--nv-surface)"
                  stroke={pt.color}
                  strokeWidth={pt.isRoot ? 1.8 : 1.25}
                />
                <circle cx={pt.x - w / 2 + 3.2} cy={pt.y} r={1.3} fill={pt.color} />
              </g>
            );
          })}
      </svg>
    </div>
  );
});

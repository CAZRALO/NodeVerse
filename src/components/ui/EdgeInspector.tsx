import React from 'react';
import { ArrowLeftRight, ArrowRight, Minus, Scissors } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { NODE_COLOR_PALETTE, type EdgeData, type EdgeDirection, type EdgeType } from '../../types/graph';

const QUICK_LABELS = ['tác động đến', 'thuộc về', 'phụ thuộc', 'hỗ trợ', 'mở rộng'];

export function EdgeInspector({ edge }: { edge: EdgeData }): React.ReactElement {
  const nodes = useGraphStore((s) => s.nodes);
  const updateEdge = useGraphStore((s) => s.updateEdge);
  const deleteEdge = useGraphStore((s) => s.deleteEdge);

  const sourceTitle = nodes.find((n) => n.id === edge.sourceId)?.title ?? edge.sourceId;
  const targetTitle = nodes.find((n) => n.id === edge.targetId)?.title ?? edge.targetId;

  const setType = (type: EdgeType) => updateEdge(edge.id, { type });
  const setDirection = (direction: EdgeDirection) => updateEdge(edge.id, { direction });

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-xs">
        <div className="text-slate-400">Kết nối từ → đến</div>
        <div className="mt-1 font-semibold text-slate-100">
          {sourceTitle} <span className="text-sky-400">→</span> {targetTitle}
        </div>
      </div>

      <div>
        <label htmlFor="edge-label-input" className="mb-1.5 block text-xs font-medium text-slate-400">
          Nhãn mối quan hệ
        </label>
        <input
          id="edge-label-input"
          type="text"
          value={edge.label ?? ''}
          placeholder="VD: tác động đến, thuộc về..."
          onChange={(e) => updateEdge(edge.id, { label: e.target.value })}
          className="w-full rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 text-sm text-slate-100 focus:border-sky-400 focus:outline-none"
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {QUICK_LABELS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => updateEdge(edge.id, { label: preset })}
              className="rounded-full border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-[11px] text-slate-300 hover:border-sky-400 hover:text-white"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>

      {/* Edge Type */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-400">Kiểu nét dây nối</span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={edge.type === 'hierarchy'}
            onClick={() => setType('hierarchy')}
            className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
              edge.type === 'hierarchy'
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            Nét liền (Mindmap)
          </button>
          <button
            type="button"
            aria-pressed={edge.type === 'relation'}
            onClick={() => setType('relation')}
            className={`rounded-xl border border-dashed px-3 py-2 text-xs font-medium transition ${
              edge.type === 'relation'
                ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            Nét đứt (Chéo)
          </button>
        </div>
      </div>

      {/* Direction */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-400">Hướng mũi tên</span>
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            aria-pressed={edge.direction === 'none'}
            onClick={() => setDirection('none')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium ${
              edge.direction === 'none'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            Không
          </button>
          <button
            type="button"
            aria-pressed={edge.direction === 'forward'}
            onClick={() => setDirection('forward')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium ${
              edge.direction === 'forward'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            1 chiều
          </button>
          <button
            type="button"
            aria-pressed={edge.direction === 'both'}
            onClick={() => setDirection('both')}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-xs font-medium ${
              edge.direction === 'both'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
            }`}
          >
            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            2 chiều
          </button>
        </div>
      </div>

      {/* Edge Color */}
      <div>
        <span className="mb-1.5 block text-xs font-medium text-slate-400">Màu dây nối</span>
        <div className="flex flex-wrap gap-2">
          {NODE_COLOR_PALETTE.map((color) => {
            const active = (edge.color ?? '').toLowerCase() === color.toLowerCase();
            return (
              <button
                key={color}
                type="button"
                onClick={() => updateEdge(edge.id, { color })}
                aria-label={`Chọn màu dây ${color}`}
                style={{ backgroundColor: color }}
                className={`h-6 w-6 rounded-full transition ${
                  active ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0F172A]' : 'opacity-80 hover:opacity-100'
                }`}
              />
            );
          })}
        </div>
      </div>

      <div className="border-t border-slate-800 pt-3">
        <button
          type="button"
          onClick={() => deleteEdge(edge.id)}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/30"
        >
          <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
          Cắt liên kết (Delete)
        </button>
      </div>
    </div>
  );
}

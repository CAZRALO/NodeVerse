import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { BasicMarkdown } from '../../utils/markdown';

export function PresentationHud(): React.ReactElement | null {
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';

  const presentationMode = useGraphStore((s) => s.presentationMode);
  const presentationOrder = useGraphStore((s) => s.presentationOrder);
  const presentationIndex = useGraphStore((s) => s.presentationIndex);
  const nodes = useGraphStore((s) => s.nodes);
  const stepPresentation = useGraphStore((s) => s.stepPresentation);
  const stopPresentation = useGraphStore((s) => s.stopPresentation);

  const [autoPlay, setAutoPlay] = useState(false);

  useEffect(() => {
    if (!presentationMode || !autoPlay) return;
    const timer = window.setInterval(() => {
      const state = useGraphStore.getState();
      if (state.presentationIndex >= state.presentationOrder.length - 1) {
        setAutoPlay(false);
      } else {
        state.stepPresentation(1);
      }
    }, 3500);
    return () => window.clearInterval(timer);
  }, [presentationMode, autoPlay]);

  useEffect(() => {
    if (!presentationMode) {
      setAutoPlay(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        stepPresentation(1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPresentation(-1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        stopPresentation();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentationMode, stepPresentation, stopPresentation]);

  if (!presentationMode || presentationOrder.length === 0) return null;

  const currentId = presentationOrder[presentationIndex];
  const currentNode = nodes.find((n) => n.id === currentId);
  if (!currentNode) return null;

  return (
    <div className="pointer-events-auto absolute bottom-5 left-1/2 z-40 w-[min(92vw,520px)] -translate-x-1/2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] p-4 shadow-2xl backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              style={{ backgroundColor: currentNode.color }}
              className="h-2.5 w-2.5 shrink-0 rounded-full"
            />
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[var(--nv-accent)]">
              {isVi ? 'Trình chiếu' : 'Slide'} {presentationIndex + 1} / {presentationOrder.length}
            </span>
          </div>
          <h3 className="mt-1 truncate text-base font-bold text-[var(--nv-text)]">
            {currentNode.icon ? `${currentNode.icon} ` : ''}
            {currentNode.title}
          </h3>
        </div>

        <button
          type="button"
          onClick={stopPresentation}
          aria-label={isVi ? 'Thoát trình chiếu' : 'Exit presentation'}
          className="rounded-xl p-1.5 text-[var(--nv-text-muted)] transition hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {currentNode.description && (
        <div className="nexus-scroll mt-2 max-h-28 overflow-y-auto rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] px-3 py-2">
          <BasicMarkdown content={currentNode.description} />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--nv-muted)]">
          <div
            style={{
              width: `${Math.round(((presentationIndex + 1) / presentationOrder.length) * 100)}%`,
            }}
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-500 transition-all"
          />
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => stepPresentation(-1)}
            disabled={presentationIndex === 0}
            aria-label={isVi ? 'Trước' : 'Previous'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)] disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setAutoPlay((v) => !v)}
            aria-label={autoPlay ? 'Pause' : 'Play'}
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-accent)] transition hover:bg-[var(--nv-hover)]"
          >
            {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => stepPresentation(1)}
            disabled={presentationIndex >= presentationOrder.length - 1}
            aria-label={isVi ? 'Tiếp' : 'Next'}
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-500 text-white transition hover:bg-sky-600 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

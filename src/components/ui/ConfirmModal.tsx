import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { NativeModal } from './NativeModal';

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive = true,
  onConfirm,
  onCancel,
}: ConfirmModalProps): React.ReactElement {
  return (
    <NativeModal
      open={open}
      onClose={onCancel}
      title={title}
      maxWidthClass="max-w-md"
      autoFocusClose={false}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3">
          {destructive && (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-500">
              <AlertTriangle className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
          )}
          <p className="text-xs leading-relaxed text-[var(--nv-text-muted)]">{description}</p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--nv-border)] pt-3">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold text-white transition ${
              destructive
                ? 'bg-[var(--nv-destructive)] hover:brightness-110'
                : 'bg-[var(--nv-accent)] hover:brightness-110'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </NativeModal>
  );
}

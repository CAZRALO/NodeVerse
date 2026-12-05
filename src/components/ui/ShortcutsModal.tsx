import React from 'react';
import { useI18n } from '../../i18n/translations';
import { NativeModal } from './NativeModal';

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  const t = useI18n();

  return (
    <NativeModal open={open} onClose={onClose} title={t.shortcutsModal.title}>
      <div className="space-y-3">
        <ul className="divide-y divide-[var(--nv-border)] rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]">
          {t.shortcutsModal.items.map((item) => (
            <li
              key={item.key}
              className="flex flex-col justify-between gap-1 px-4 py-2.5 sm:flex-row sm:items-center"
            >
              <span className="text-xs text-[var(--nv-text)]">{item.desc}</span>
              <kbd className="font-mono-heading w-fit shrink-0 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 py-1 text-[11px] font-semibold text-[var(--nv-accent)]">
                {item.key}
              </kbd>
            </li>
          ))}
        </ul>

        <p className="text-xs leading-relaxed text-[var(--nv-text-muted)]">
          {t.shortcutsModal.footer}
        </p>
      </div>
    </NativeModal>
  );
}

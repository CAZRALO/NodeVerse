import { useEffect, type RefObject } from 'react';

/**
 * Fallback roving-tabindex navigation for role="toolbar" when native HTML `focusgroup`
 * is unsupported by the browser (per modern-web-guidance `toolbar`).
 */
export function useToolbarRoving(toolbarRef: RefObject<HTMLDivElement | null>): void {
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar) return;
    if ('focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>('button[type="button"]'));

    const initTabStops = () => {
      const items = getItems();
      const hasZero = items.some((b) => b.tabIndex === 0);
      items.forEach((b, idx) => {
        if (!hasZero) {
          b.tabIndex = idx === 0 ? 0 : -1;
        } else if (b.tabIndex !== 0) {
          b.tabIndex = -1;
        }
      });
    };

    initTabStops();

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || target.tagName !== 'BUTTON') return;
      const items = getItems();
      if (!items.includes(target as HTMLButtonElement)) return;
      items.forEach((b) => {
        b.tabIndex = b === target ? 0 : -1;
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const items = getItems();
      if (items.length === 0) return;

      const vertical = bar.getAttribute('aria-orientation') === 'vertical';
      const rtl = getComputedStyle(bar).direction === 'rtl';
      const steps: Record<string, number> = vertical
        ? { ArrowDown: 1, ArrowUp: -1 }
        : { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 };

      const currentIdx = items.indexOf(document.activeElement as HTMLButtonElement);
      if (currentIdx === -1) return;

      let nextIdx = -1;
      if (e.key in steps) {
        nextIdx = (currentIdx + steps[e.key] + items.length) % items.length;
      } else if (e.key === 'Home') {
        nextIdx = 0;
      } else if (e.key === 'End') {
        nextIdx = items.length - 1;
      }

      if (nextIdx >= 0) {
        e.preventDefault();
        items.forEach((b, idx) => {
          b.tabIndex = idx === nextIdx ? 0 : -1;
        });
        items[nextIdx].focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, [toolbarRef]);
}

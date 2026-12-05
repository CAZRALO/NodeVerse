import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TRANSLATIONS } from '../../i18n/translations';

const storageMap = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => storageMap.get(k) ?? null,
    setItem: (k: string, v: string) => storageMap.set(k, v),
    removeItem: (k: string) => storageMap.delete(k),
    clear: () => storageMap.clear(),
  },
  configurable: true,
});

const metaTag = {
  content: 'light dark',
  setAttribute: vi.fn((_attr: string, val: string) => {
    metaTag.content = val;
  }),
};

const themeColorTag = {
  content: '#131417',
  setAttribute: vi.fn((_attr: string, val: string) => {
    themeColorTag.content = val;
  }),
};

const docEl = { lang: 'vi' };

Object.defineProperty(globalThis, 'document', {
  value: {
    documentElement: docEl,
    querySelector: vi.fn((sel: string) =>
      sel.includes('color-scheme')
        ? metaTag
        : sel.includes('theme-color')
          ? themeColorTag
          : null,
    ),
  },
  configurable: true,
});

let systemPrefersDark = true;
const mqListeners: Array<(e: { matches: boolean }) => void> = [];

Object.defineProperty(globalThis, 'window', {
  value: {
    matchMedia: vi.fn(() => ({
      get matches() {
        return systemPrefersDark;
      },
      addEventListener: (_ev: string, cb: (e: { matches: boolean }) => void) => {
        mqListeners.push(cb);
      },
      removeEventListener: vi.fn(),
    })),
    addEventListener: vi.fn(),
  },
  configurable: true,
});

function collectLeafKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe('useSettingsStore & VI/EN translations', () => {
  beforeEach(() => {
    storageMap.clear();
    metaTag.content = 'light dark';
    docEl.lang = 'vi';
    systemPrefersDark = true;
    mqListeners.length = 0;
  });

  it('implements dark-mode-toggle two-state semantics and preserves pinned overrides across OS changes', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');
    useSettingsStore.setState({
      locale: 'vi',
      themeOverride: null,
      resolvedTheme: 'dark',
    });
    useSettingsStore.getState().initSettings();

    // System is dark; toggling switches to light and pins 'light'
    useSettingsStore.getState().toggleTheme();
    expect(useSettingsStore.getState().resolvedTheme).toBe('light');
    expect(useSettingsStore.getState().themeOverride).toBe('light');
    expect(storageMap.get('color-scheme')).toBe('light');
    expect(metaTag.content).toBe('light');

    // OS switches to light; pinned override MUST be kept (not retroactively cleared)
    systemPrefersDark = false;
    mqListeners.forEach((cb) => cb({ matches: false }));
    expect(useSettingsStore.getState().themeOverride).toBe('light');
    expect(storageMap.get('color-scheme')).toBe('light');

    // Toggling to dark now differs from OS (light), so pins 'dark'
    useSettingsStore.getState().toggleTheme();
    expect(useSettingsStore.getState().resolvedTheme).toBe('dark');
    expect(useSettingsStore.getState().themeOverride).toBe('dark');
    expect(storageMap.get('color-scheme')).toBe('dark');
    expect(metaTag.content).toBe('dark');

    // Toggling back to light matches OS (light), so removes override and restores 'light dark'
    useSettingsStore.getState().toggleTheme();
    expect(useSettingsStore.getState().resolvedTheme).toBe('light');
    expect(useSettingsStore.getState().themeOverride).toBeNull();
    expect(storageMap.has('color-scheme')).toBe(false);
    expect(metaTag.content).toBe('light dark');
  });

  it('switches VI/EN locale and persists to localStorage + html[lang]', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');
    useSettingsStore.getState().setLocale('vi');
    expect(docEl.lang).toBe('vi');

    useSettingsStore.getState().toggleLocale();
    expect(useSettingsStore.getState().locale).toBe('en');
    expect(storageMap.get('nodeverse_locale')).toBe('en');
    expect(docEl.lang).toBe('en');
  });

  it('toggles 2D edge curve style and cycles canvas grid style with localStorage persistence', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');
    useSettingsStore.setState({ edgeCurveStyle: 'organic', canvasGridStyle: 'dots' });

    useSettingsStore.getState().toggleEdgeCurveStyle();
    expect(useSettingsStore.getState().edgeCurveStyle).toBe('step');
    expect(storageMap.get('nodeverse_edge_curve')).toBe('step');

    useSettingsStore.getState().cycleCanvasGridStyle();
    expect(useSettingsStore.getState().canvasGridStyle).toBe('lines');
    expect(storageMap.get('nodeverse_canvas_grid')).toBe('lines');

    useSettingsStore.getState().cycleCanvasGridStyle();
    expect(useSettingsStore.getState().canvasGridStyle).toBe('none');
    expect(storageMap.get('nodeverse_canvas_grid')).toBe('none');

    useSettingsStore.getState().cycleCanvasGridStyle();
    expect(useSettingsStore.getState().canvasGridStyle).toBe('dots');
  });

  it('persists vaultDrawerOpen toggle and updates rightStudioTab', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');
    useSettingsStore.setState({ vaultDrawerOpen: true, rightStudioTab: 'inspector' });

    useSettingsStore.getState().toggleVaultDrawer();
    expect(useSettingsStore.getState().vaultDrawerOpen).toBe(false);
    expect(storageMap.get('nodeverse_vault_drawer_open')).toBe('false');

    useSettingsStore.getState().setRightStudioTab('ai');
    expect(useSettingsStore.getState().rightStudioTab).toBe('ai');
  });

  it('persists nodeDensity, labels3DMode, preferredLayoutDirection, aiContextBoardIds, and syncs theme-color', async () => {
    const { useSettingsStore } = await import('../useSettingsStore');

    useSettingsStore.getState().setNodeDensity('compact');
    expect(useSettingsStore.getState().nodeDensity).toBe('compact');
    expect(storageMap.get('nodeverse_node_density')).toBe('compact');

    useSettingsStore.getState().toggleMindmapStyle();
    expect(useSettingsStore.getState().mindmapStyle).toBe('branch');
    expect(storageMap.get('nodeverse_mindmap_style')).toBe('branch');
    useSettingsStore.getState().toggleMindmapStyle();
    expect(useSettingsStore.getState().mindmapStyle).toBe('card');

    useSettingsStore.getState().setLabels3DMode('all');
    expect(useSettingsStore.getState().labels3DMode).toBe('all');
    expect(storageMap.get('nodeverse_3d_labels')).toBe('all');

    useSettingsStore.getState().setPreferredLayoutDirection('BALANCED');
    expect(useSettingsStore.getState().preferredLayoutDirection).toBe('BALANCED');
    expect(storageMap.get('nodeverse_layout_dir')).toBe('BALANCED');

    useSettingsStore.getState().setAiContextBoardIds(['b1', 'b2']);
    expect(useSettingsStore.getState().aiContextBoardIds).toEqual(['b1', 'b2']);

    useSettingsStore.setState({ resolvedTheme: 'dark', themeOverride: null });
    useSettingsStore.getState().toggleTheme();
    expect(themeColorTag.content).toBe('#F7F8FA');
    useSettingsStore.getState().toggleTheme();
    expect(themeColorTag.content).toBe('#131417');
  });

  it('has 100% key parity between Vietnamese and English translation dictionaries', () => {
    const viKeys = collectLeafKeys(TRANSLATIONS.vi as unknown as Record<string, unknown>);
    const enKeys = collectLeafKeys(TRANSLATIONS.en as unknown as Record<string, unknown>);
    expect(viKeys).toEqual(enKeys);
  });
});

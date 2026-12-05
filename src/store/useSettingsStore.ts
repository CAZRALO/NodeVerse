import { create } from 'zustand';

export type Locale = 'vi' | 'en';
export type ThemeScheme = 'light' | 'dark';
export type EdgeCurveStyle = 'organic' | 'step';
export type CanvasGridStyle = 'dots' | 'lines' | 'none';
export type RightStudioTab = 'inspector' | 'ai';

const COLOR_SCHEME_KEY = 'color-scheme';
const LOCALE_KEY = 'nodeverse_locale';
const EDGE_CURVE_KEY = 'nodeverse_edge_curve';
const CANVAS_GRID_KEY = 'nodeverse_canvas_grid';
const VAULT_DRAWER_KEY = 'nodeverse_vault_drawer_open';

export function getSystemTheme(): ThemeScheme {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  return 'dark';
}

function readStoredScheme(): ThemeScheme | null {
  try {
    const val = localStorage.getItem(COLOR_SCHEME_KEY);
    return val === 'light' || val === 'dark' ? val : null;
  } catch {
    return null;
  }
}

function readStoredLocale(): Locale {
  try {
    const val = localStorage.getItem(LOCALE_KEY);
    return val === 'en' || val === 'vi' ? val : 'vi';
  } catch {
    return 'vi';
  }
}

function readStoredEdgeCurve(): EdgeCurveStyle {
  try {
    const val = localStorage.getItem(EDGE_CURVE_KEY);
    return val === 'step' || val === 'organic' ? val : 'organic';
  } catch {
    return 'organic';
  }
}

function readStoredCanvasGrid(): CanvasGridStyle {
  try {
    const val = localStorage.getItem(CANVAS_GRID_KEY);
    return val === 'dots' || val === 'lines' || val === 'none' ? val : 'dots';
  } catch {
    return 'dots';
  }
}

function readStoredVaultDrawerOpen(): boolean {
  try {
    const val = localStorage.getItem(VAULT_DRAWER_KEY);
    if (val === 'false') return false;
    if (val === 'true') return true;
    return true;
  } catch {
    return true;
  }
}

function applyMetaColorScheme(override: ThemeScheme | null): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'light dark');
  }
}

function applyDocumentLang(locale: Locale): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = locale;
}

interface SettingsState {
  locale: Locale;
  themeOverride: ThemeScheme | null;
  resolvedTheme: ThemeScheme;
  edgeCurveStyle: EdgeCurveStyle;
  canvasGridStyle: CanvasGridStyle;
  vaultDrawerOpen: boolean;
  rightStudioTab: RightStudioTab;

  initSettings: () => void;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
  toggleTheme: () => void;
  setEdgeCurveStyle: (style: EdgeCurveStyle) => void;
  toggleEdgeCurveStyle: () => void;
  setCanvasGridStyle: (style: CanvasGridStyle) => void;
  cycleCanvasGridStyle: () => void;
  setVaultDrawerOpen: (open: boolean) => void;
  toggleVaultDrawer: () => void;
  setRightStudioTab: (tab: RightStudioTab) => void;
}

let settingsInitialized = false;

export const useSettingsStore = create<SettingsState>((set, get) => {
  const initialOverride = readStoredScheme();
  const initialResolved = initialOverride ?? getSystemTheme();
  const initialLocale = readStoredLocale();
  const initialEdgeCurve = readStoredEdgeCurve();
  const initialCanvasGrid = readStoredCanvasGrid();
  const initialVaultDrawerOpen = readStoredVaultDrawerOpen();

  return {
    locale: initialLocale,
    themeOverride: initialOverride,
    resolvedTheme: initialResolved,
    edgeCurveStyle: initialEdgeCurve,
    canvasGridStyle: initialCanvasGrid,
    vaultDrawerOpen: initialVaultDrawerOpen,
    rightStudioTab: 'inspector',

    initSettings: () => {
      const override = readStoredScheme();
      const resolved = override ?? getSystemTheme();
      const locale = readStoredLocale();
      const edgeCurveStyle = readStoredEdgeCurve();
      const canvasGridStyle = readStoredCanvasGrid();
      const vaultDrawerOpen = readStoredVaultDrawerOpen();
      applyMetaColorScheme(override);
      applyDocumentLang(locale);
      set({
        themeOverride: override,
        resolvedTheme: resolved,
        locale,
        edgeCurveStyle,
        canvasGridStyle,
        vaultDrawerOpen,
      });

      if (settingsInitialized || typeof window === 'undefined') return;
      settingsInitialized = true;

      if (typeof window.matchMedia === 'function') {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        mq.addEventListener('change', (e) => {
          // Only update resolved theme if user has NOT pinned an explicit override
          if (get().themeOverride === null) {
            set({ resolvedTheme: e.matches ? 'dark' : 'light' });
          }
        });
      }

      window.addEventListener('storage', (e) => {
        if (e.key === COLOR_SCHEME_KEY) {
          const nextOverride =
            e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null;
          applyMetaColorScheme(nextOverride);
          set({
            themeOverride: nextOverride,
            resolvedTheme: nextOverride ?? getSystemTheme(),
          });
        } else if (e.key === LOCALE_KEY) {
          const nextLocale: Locale = e.newValue === 'en' ? 'en' : 'vi';
          applyDocumentLang(nextLocale);
          set({ locale: nextLocale });
        } else if (e.key === EDGE_CURVE_KEY) {
          const nextCurve: EdgeCurveStyle = e.newValue === 'step' ? 'step' : 'organic';
          set({ edgeCurveStyle: nextCurve });
        } else if (e.key === CANVAS_GRID_KEY) {
          const nextGrid: CanvasGridStyle =
            e.newValue === 'lines' || e.newValue === 'none' ? e.newValue : 'dots';
          set({ canvasGridStyle: nextGrid });
        }
      });
    },

    setLocale: (locale) => {
      try {
        localStorage.setItem(LOCALE_KEY, locale);
      } catch {
        // Ignore storage errors
      }
      applyDocumentLang(locale);
      set({ locale });
    },

    toggleLocale: () => {
      const next: Locale = get().locale === 'vi' ? 'en' : 'vi';
      get().setLocale(next);
    },

    toggleTheme: () => {
      // Two-state toggle per modern-web-guidance `dark-mode-toggle`:
      // target = opposite of currently rendered scheme; if it matches system, remove stored key.
      const target: ThemeScheme = get().resolvedTheme === 'dark' ? 'light' : 'dark';
      const system = getSystemTheme();
      const nextOverride: ThemeScheme | null = target === system ? null : target;

      try {
        if (nextOverride === null) {
          localStorage.removeItem(COLOR_SCHEME_KEY);
        } else {
          localStorage.setItem(COLOR_SCHEME_KEY, nextOverride);
        }
      } catch {
        // Ignore storage errors; still apply in-memory & DOM meta
      }

      applyMetaColorScheme(nextOverride);
      set({
        themeOverride: nextOverride,
        resolvedTheme: target,
      });
    },

    setEdgeCurveStyle: (style) => {
      try {
        localStorage.setItem(EDGE_CURVE_KEY, style);
      } catch {
        // Ignore storage errors
      }
      set({ edgeCurveStyle: style });
    },

    toggleEdgeCurveStyle: () => {
      const next: EdgeCurveStyle = get().edgeCurveStyle === 'organic' ? 'step' : 'organic';
      get().setEdgeCurveStyle(next);
    },

    setCanvasGridStyle: (style) => {
      try {
        localStorage.setItem(CANVAS_GRID_KEY, style);
      } catch {
        // Ignore storage errors
      }
      set({ canvasGridStyle: style });
    },

    cycleCanvasGridStyle: () => {
      const current = get().canvasGridStyle;
      const next: CanvasGridStyle =
        current === 'dots' ? 'lines' : current === 'lines' ? 'none' : 'dots';
      get().setCanvasGridStyle(next);
    },

    setVaultDrawerOpen: (open) => {
      try {
        localStorage.setItem(VAULT_DRAWER_KEY, String(open));
      } catch {
        // Ignore storage errors
      }
      set({ vaultDrawerOpen: open });
    },

    toggleVaultDrawer: () => {
      get().setVaultDrawerOpen(!get().vaultDrawerOpen);
    },

    setRightStudioTab: (tab) => {
      set({ rightStudioTab: tab });
    },
  };
});

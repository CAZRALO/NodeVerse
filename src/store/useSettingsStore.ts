import { create } from 'zustand';
import type { LayoutDirection } from '../types/graph';

export type Locale = 'vi' | 'en';
export type ThemeScheme = 'light' | 'dark';
export type EdgeCurveStyle = 'organic' | 'step';
export type CanvasGridStyle = 'dots' | 'lines' | 'none';
export type RightStudioTab = 'inspector' | 'ai';
export type NodeDensity = 'comfortable' | 'compact';
export type MindmapStyle = 'card' | 'branch';
export type Labels3DMode = 'smart' | 'all' | 'off';

const COLOR_SCHEME_KEY = 'color-scheme';
const LOCALE_KEY = 'nodeverse_locale';
const EDGE_CURVE_KEY = 'nodeverse_edge_curve';
const CANVAS_GRID_KEY = 'nodeverse_canvas_grid';
const VAULT_DRAWER_KEY = 'nodeverse_vault_drawer_open';
const NODE_DENSITY_KEY = 'nodeverse_node_density';
const MINDMAP_STYLE_KEY = 'nodeverse_mindmap_style';
const LABELS_3D_KEY = 'nodeverse_3d_labels';
const LAYOUT_DIR_KEY = 'nodeverse_layout_dir';
const RIGHT_STUDIO_TAB_KEY = 'nodeverse_right_studio_tab';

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
    if (val === 'en' || val === 'vi') return val;
  } catch {
    // ignore storage errors
  }
  if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') {
    return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'vi';
  }
  return 'vi';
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
  } catch {
    // ignore storage errors
  }
  if (typeof window !== 'undefined' && typeof window.innerWidth === 'number') {
    return window.innerWidth >= 1536;
  }
  return true;
}

function readStoredNodeDensity(): NodeDensity {
  try {
    const val = localStorage.getItem(NODE_DENSITY_KEY);
    return val === 'compact' || val === 'comfortable' ? val : 'comfortable';
  } catch {
    return 'comfortable';
  }
}

function readStoredMindmapStyle(): MindmapStyle {
  try {
    const val = localStorage.getItem(MINDMAP_STYLE_KEY);
    return val === 'branch' || val === 'card' ? val : 'card';
  } catch {
    return 'card';
  }
}

function readStoredLabels3DMode(): Labels3DMode {
  try {
    const val = localStorage.getItem(LABELS_3D_KEY);
    return val === 'all' || val === 'off' || val === 'smart' ? val : 'smart';
  } catch {
    return 'smart';
  }
}

function readStoredLayoutDirection(): LayoutDirection {
  try {
    const val = localStorage.getItem(LAYOUT_DIR_KEY);
    return val === 'TB' || val === 'BALANCED' || val === 'LR' ? val : 'BALANCED';
  } catch {
    return 'BALANCED';
  }
}

function readStoredRightStudioTab(): RightStudioTab {
  try {
    const val = localStorage.getItem(RIGHT_STUDIO_TAB_KEY);
    return val === 'ai' || val === 'inspector' ? val : 'inspector';
  } catch {
    return 'inspector';
  }
}

function applyMetaColorScheme(override: ThemeScheme | null, resolved?: ThemeScheme): void {
  if (typeof document === 'undefined') return;
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) {
    meta.setAttribute('content', override ?? 'light dark');
  }
  const effectiveTheme = resolved ?? override ?? getSystemTheme();
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', effectiveTheme === 'dark' ? '#131417' : '#F7F8FA');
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
  rightStudioCollapsed: boolean;
  nodeDensity: NodeDensity;
  mindmapStyle: MindmapStyle;
  labels3DMode: Labels3DMode;
  preferredLayoutDirection: LayoutDirection;
  aiContextBoardIds: string[];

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
  setRightStudioCollapsed: (collapsed: boolean) => void;
  setNodeDensity: (density: NodeDensity) => void;
  toggleNodeDensity: () => void;
  setMindmapStyle: (style: MindmapStyle) => void;
  toggleMindmapStyle: () => void;
  setLabels3DMode: (mode: Labels3DMode) => void;
  cycleLabels3DMode: () => void;
  setPreferredLayoutDirection: (dir: LayoutDirection) => void;
  setAiContextBoardIds: (ids: string[]) => void;
}

let settingsInitialized = false;

export const useSettingsStore = create<SettingsState>((set, get) => {
  const initialOverride = readStoredScheme();
  const initialResolved = initialOverride ?? getSystemTheme();
  const initialLocale = readStoredLocale();
  const initialEdgeCurve = readStoredEdgeCurve();
  const initialCanvasGrid = readStoredCanvasGrid();
  const initialVaultDrawerOpen = readStoredVaultDrawerOpen();
  const initialNodeDensity = readStoredNodeDensity();
  const initialMindmapStyle = readStoredMindmapStyle();
  const initialLabels3DMode = readStoredLabels3DMode();
  const initialLayoutDir = readStoredLayoutDirection();
  const initialRightStudioTab = readStoredRightStudioTab();
  const initialRightStudioCollapsed =
    typeof window !== 'undefined' && typeof window.innerWidth === 'number'
      ? window.innerWidth < 1280
      : false;

  return {
    locale: initialLocale,
    themeOverride: initialOverride,
    resolvedTheme: initialResolved,
    edgeCurveStyle: initialEdgeCurve,
    canvasGridStyle: initialCanvasGrid,
    vaultDrawerOpen: initialVaultDrawerOpen,
    rightStudioTab: initialRightStudioTab,
    rightStudioCollapsed: initialRightStudioCollapsed,
    nodeDensity: initialNodeDensity,
    mindmapStyle: initialMindmapStyle,
    labels3DMode: initialLabels3DMode,
    preferredLayoutDirection: initialLayoutDir,
    aiContextBoardIds: [],

    initSettings: () => {
      const override = readStoredScheme();
      const resolved = override ?? getSystemTheme();
      const locale = readStoredLocale();
      const edgeCurveStyle = readStoredEdgeCurve();
      const canvasGridStyle = readStoredCanvasGrid();
      const vaultDrawerOpen = readStoredVaultDrawerOpen();
      const nodeDensity = readStoredNodeDensity();
      const mindmapStyle = readStoredMindmapStyle();
      const labels3DMode = readStoredLabels3DMode();
      const preferredLayoutDirection = readStoredLayoutDirection();
      const rightStudioTab = readStoredRightStudioTab();
      applyMetaColorScheme(override, resolved);
      applyDocumentLang(locale);
      set({
        themeOverride: override,
        resolvedTheme: resolved,
        locale,
        edgeCurveStyle,
        canvasGridStyle,
        vaultDrawerOpen,
        nodeDensity,
        mindmapStyle,
        labels3DMode,
        preferredLayoutDirection,
        rightStudioTab,
      });

      if (settingsInitialized || typeof window === 'undefined') return;
      settingsInitialized = true;

      if (typeof window.matchMedia === 'function') {
        const mq = window.matchMedia('(prefers-color-scheme: dark)');
        mq.addEventListener('change', (e) => {
          // Only update resolved theme if user has NOT pinned an explicit override
          if (get().themeOverride === null) {
            const nextResolved: ThemeScheme = e.matches ? 'dark' : 'light';
            applyMetaColorScheme(null, nextResolved);
            set({ resolvedTheme: nextResolved });
          }
        });
      }

      window.addEventListener('storage', (e) => {
        if (e.key === COLOR_SCHEME_KEY) {
          const nextOverride =
            e.newValue === 'light' || e.newValue === 'dark' ? e.newValue : null;
          const nextResolved = nextOverride ?? getSystemTheme();
          applyMetaColorScheme(nextOverride, nextResolved);
          set({
            themeOverride: nextOverride,
            resolvedTheme: nextResolved,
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
        } else if (e.key === VAULT_DRAWER_KEY) {
          set({ vaultDrawerOpen: e.newValue !== 'false' });
        } else if (e.key === NODE_DENSITY_KEY) {
          const nextDensity: NodeDensity = e.newValue === 'compact' ? 'compact' : 'comfortable';
          set({ nodeDensity: nextDensity });
        } else if (e.key === MINDMAP_STYLE_KEY) {
          const nextStyle: MindmapStyle = e.newValue === 'branch' ? 'branch' : 'card';
          set({ mindmapStyle: nextStyle });
        } else if (e.key === LABELS_3D_KEY) {
          const nextLabels: Labels3DMode =
            e.newValue === 'all' || e.newValue === 'off' ? e.newValue : 'smart';
          set({ labels3DMode: nextLabels });
        } else if (e.key === LAYOUT_DIR_KEY) {
          const nextDir: LayoutDirection =
            e.newValue === 'TB' || e.newValue === 'BALANCED' ? e.newValue : 'LR';
          set({ preferredLayoutDirection: nextDir });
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

      applyMetaColorScheme(nextOverride, target);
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
      try {
        localStorage.setItem(RIGHT_STUDIO_TAB_KEY, tab);
      } catch {
        // Ignore storage errors
      }
      set({ rightStudioTab: tab });
    },

    setRightStudioCollapsed: (collapsed) => {
      set({ rightStudioCollapsed: collapsed });
    },

    setNodeDensity: (density) => {
      try {
        localStorage.setItem(NODE_DENSITY_KEY, density);
      } catch {
        // Ignore storage errors
      }
      set({ nodeDensity: density });
    },

    toggleNodeDensity: () => {
      const next: NodeDensity = get().nodeDensity === 'comfortable' ? 'compact' : 'comfortable';
      get().setNodeDensity(next);
    },

    setMindmapStyle: (style) => {
      try {
        localStorage.setItem(MINDMAP_STYLE_KEY, style);
      } catch {
        // Ignore storage errors
      }
      set({ mindmapStyle: style });
    },

    toggleMindmapStyle: () => {
      const next: MindmapStyle = get().mindmapStyle === 'card' ? 'branch' : 'card';
      get().setMindmapStyle(next);
    },

    setLabels3DMode: (mode) => {
      try {
        localStorage.setItem(LABELS_3D_KEY, mode);
      } catch {
        // Ignore storage errors
      }
      set({ labels3DMode: mode });
    },

    cycleLabels3DMode: () => {
      const current = get().labels3DMode;
      const next: Labels3DMode =
        current === 'smart' ? 'all' : current === 'all' ? 'off' : 'smart';
      get().setLabels3DMode(next);
    },

    setPreferredLayoutDirection: (dir) => {
      try {
        localStorage.setItem(LAYOUT_DIR_KEY, dir);
      } catch {
        // Ignore storage errors
      }
      set({ preferredLayoutDirection: dir });
    },

    setAiContextBoardIds: (ids) => {
      set({ aiContextBoardIds: ids });
    },
  };
});

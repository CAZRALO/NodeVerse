import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { ReactFlowProvider } from '@xyflow/react';
import { AlertTriangle, X } from 'lucide-react';
import { Canvas2D } from './components/canvas2d/Canvas2D';
import { DesktopSidebar } from './components/layout/DesktopSidebar';
import { MobileBottomBar } from './components/layout/MobileBottomBar';
import { TabletFloatingBar } from './components/layout/TabletFloatingBar';
import { TopBar } from './components/layout/TopBar';
import { VaultDrawer } from './components/layout/VaultDrawer';
import type { AiModalTab } from './components/ui/AiAssistantModal';
import type { AiStudioTab } from './components/ui/AiStudioPanel';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { IncomingShareModal } from './components/ui/IncomingShareModal';
import { InspectorPanel } from './components/ui/InspectorPanel';
import { useI18n } from './i18n/translations';
import { useAuthStore } from './store/useAuthStore';
import { useCommunityStore } from './store/useCommunityStore';
import { useGraphStore } from './store/useGraphStore';
import { useSettingsStore } from './store/useSettingsStore';
import { useSyncStore } from './store/useSyncStore';
import { useMediaQuery } from './utils/useMediaQuery';

const Canvas3D = lazy(() =>
  import('./components/canvas3d/Canvas3D').then((m) => ({ default: m.Canvas3D })),
);
const ForumView = lazy(() =>
  import('./components/forum/ForumView').then((m) => ({ default: m.ForumView })),
);
const ExportImportModal = lazy(() =>
  import('./components/ui/ExportImportModal').then((m) => ({ default: m.ExportImportModal })),
);
const SyncModal = lazy(() =>
  import('./components/ui/SyncModal').then((m) => ({ default: m.SyncModal })),
);
const ShortcutsModal = lazy(() =>
  import('./components/ui/ShortcutsModal').then((m) => ({ default: m.ShortcutsModal })),
);
const AuthModal = lazy(() =>
  import('./components/ui/AuthModal').then((m) => ({ default: m.AuthModal })),
);
const ShareModal = lazy(() =>
  import('./components/ui/ShareModal').then((m) => ({ default: m.ShareModal })),
);
const AiAssistantModal = lazy(() =>
  import('./components/ui/AiAssistantModal').then((m) => ({ default: m.AiAssistantModal })),
);
const CommandPalette = lazy(() =>
  import('./components/ui/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);

export function App(): React.ReactElement {
  const t = useI18n();
  const { isDesktop } = useMediaQuery();
  const initSettings = useSettingsStore((s) => s.initSettings);
  const setRightStudioTab = useSettingsStore((s) => s.setRightStudioTab);
  const initialized = useGraphStore((s) => s.initialized);
  const viewMode = useGraphStore((s) => s.viewMode);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const dbError = useGraphStore((s) => s.dbError);
  const dismissDbError = useGraphStore((s) => s.dismissDbError);
  const statusAnnouncement = useGraphStore((s) => s.statusAnnouncement);
  const initFromDb = useGraphStore((s) => s.initFromDb);
  const initSync = useSyncStore((s) => s.initSync);

  const user = useAuthStore((s) => s.user);
  const authInitialized = useAuthStore((s) => s.initialized);
  const initAuth = useAuthStore((s) => s.initAuth);
  const initCommunity = useCommunityStore((s) => s.initCommunity);
  const checkUrlForIncomingShare = useCommunityStore((s) => s.checkUrlForIncomingShare);

  const [exportOpen, setExportOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiTab, setAiTab] = useState<AiModalTab>('generate');
  const [studioAiTab, setStudioAiTab] = useState<AiStudioTab>('ask');
  const [studioTriggerTick, setStudioTriggerTick] = useState(0);
  const [aiTargetNodeId, setAiTargetNodeId] = useState<string | null>(null);
  const [mobileVaultOpen, setMobileVaultOpen] = useState(false);
  const [publishPromptTick, setPublishPromptTick] = useState(0);

  const openAiAssistant = useCallback(
    (tab: AiModalTab = 'ask', nodeId?: string | null) => {
      setAiTargetNodeId(nodeId ?? null);
      if (isDesktop && viewMode !== 'forum' && tab !== 'connectors') {
        setStudioAiTab(tab);
        setStudioTriggerTick((v) => v + 1);
        setRightStudioTab('ai');
        return;
      }
      setAiTab(tab);
      setAiOpen(true);
    },
    [isDesktop, viewMode, setRightStudioTab],
  );

  useEffect(() => {
    initSettings();
    void initFromDb().then(() => initSync());
    void initAuth();
    void checkUrlForIncomingShare();

    const onHashChange = () => {
      void checkUrlForIncomingShare();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [initSettings, initFromDb, initSync, initAuth, checkUrlForIncomingShare]);

  useEffect(() => {
    if (!authInitialized) return;
    void initCommunity(user);
  }, [authInitialized, user, initCommunity]);

  // Global Ctrl/Cmd+K for Command Palette and custom 'nv-open-ai' event from NodeInspector
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (
          document.querySelector('dialog[open]') ||
          document.querySelector('[data-command-palette="open"]')
        ) {
          return;
        }
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        setHelpOpen((v) => !v);
      }
    };
    const onOpenAiEvt = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: AiModalTab; nodeId?: string }>).detail;
      openAiAssistant(detail?.tab ?? 'generate', detail?.nodeId ?? null);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('nv-open-ai', onOpenAiEvt);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('nv-open-ai', onOpenAiEvt);
    };
  }, [openAiAssistant]);

  const isForum = viewMode === 'forum';

  return (
    <ErrorBoundary fallbackTitle={t.errorBoundary.fallbackTitle}>
      <ReactFlowProvider>
        <div className="flex h-dvh w-screen flex-col overflow-hidden bg-[var(--nv-canvas)] text-[var(--nv-text)]">
        <TopBar
          onOpenExport={() => setExportOpen(true)}
          onOpenSync={() => setSyncOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
          onOpenShare={() => setShareOpen(true)}
          onOpenAuth={() => setAuthOpen(true)}
          onOpenAi={() => openAiAssistant('ask')}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onOpenMobileVault={() => setMobileVaultOpen(true)}
        />

        {dbError && (
          <div
            role="alert"
            className="flex items-center justify-between gap-2 border-b border-amber-500/40 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-700 dark:text-amber-200"
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
              {dbError}
            </span>
            <button
              type="button"
              onClick={dismissDbError}
              aria-label={t.app.closeMemoryWarning}
              className="rounded p-1 hover:bg-amber-500/20"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {!isForum && (
            <>
              <DesktopSidebar
                onOpenExport={() => setExportOpen(true)}
                onOpenSync={() => setSyncOpen(true)}
                onOpenAi={() => openAiAssistant('ask')}
              />
              <VaultDrawer
                mobileOpen={mobileVaultOpen}
                onCloseMobile={() => setMobileVaultOpen(false)}
              />
            </>
          )}

          <main className="relative min-w-0 flex-1 overflow-hidden">
            {!initialized ? (
              <div className="flex h-full w-full items-center justify-center text-sm text-[var(--nv-text-muted)]">
                {t.app.loadingDb}
              </div>
            ) : isForum ? (
              <ErrorBoundary
                fallbackTitle={t.errorBoundary.fallbackTitle}
                onResetTo2D={() => setViewMode('2d')}
              >
                <Suspense
                  fallback={
                    <div className="flex h-full w-full items-center justify-center bg-[var(--nv-canvas)] text-sm text-[var(--nv-text-muted)]">
                      {t.app.loadingDb}
                    </div>
                  }
                >
                  <ForumView
                    onOpenAuth={() => setAuthOpen(true)}
                    publishPromptTick={publishPromptTick}
                  />
                </Suspense>
              </ErrorBoundary>
            ) : (
              <ErrorBoundary
                fallbackTitle={
                  viewMode === '3d' ? t.errorBoundary.title3d : t.errorBoundary.title2d
                }
                onResetTo2D={viewMode === '3d' ? () => setViewMode('2d') : undefined}
              >
                {viewMode === '2d' ? (
                  <Canvas2D onOpenAiExpand={(nodeId) => openAiAssistant('expand', nodeId)} />
                ) : (
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full items-center justify-center bg-[var(--nv-canvas)] text-sm text-[var(--nv-text-muted)]">
                        {t.app.loading3d}
                      </div>
                    }
                  >
                    <Canvas3D />
                  </Suspense>
                )}
              </ErrorBoundary>
            )}

            {!isForum && <TabletFloatingBar onOpenAi={() => openAiAssistant('ask')} />}
          </main>

          {!isForum && (
            <InspectorPanel
              aiTab={studioAiTab}
              aiTargetNodeId={aiTargetNodeId}
              aiTriggerTick={studioTriggerTick}
              onOpenConnectorsHub={() => openAiAssistant('connectors')}
            />
          )}
        </div>

        {!isForum && <MobileBottomBar />}

        {/* Live status region for assistive technology (outside toolbars) */}
        <p role="status" aria-live="polite" className="sr-only">
          {statusAnnouncement}
        </p>

        <Suspense fallback={null}>
          {exportOpen && (
            <ExportImportModal open={exportOpen} onClose={() => setExportOpen(false)} />
          )}
          {syncOpen && <SyncModal open={syncOpen} onClose={() => setSyncOpen(false)} />}
          {helpOpen && <ShortcutsModal open={helpOpen} onClose={() => setHelpOpen(false)} />}
          {authOpen && (
            <AuthModal
              open={authOpen}
              onClose={() => setAuthOpen(false)}
            />
          )}
          {shareOpen && (
            <ShareModal
              open={shareOpen}
              onClose={() => setShareOpen(false)}
              onOpenAuth={() => setAuthOpen(true)}
              onPublishToForum={() => {
                setViewMode('forum');
                setPublishPromptTick((v) => v + 1);
              }}
            />
          )}
          {aiOpen && (
            <AiAssistantModal
              open={aiOpen}
              onClose={() => setAiOpen(false)}
              initialTab={aiTab}
              targetNodeId={aiTargetNodeId}
            />
          )}
          {paletteOpen && (
            <CommandPalette
              open={paletteOpen}
              onClose={() => setPaletteOpen(false)}
              onOpenAi={() => openAiAssistant('generate')}
              onOpenExport={() => setExportOpen(true)}
              onOpenShare={() => setShareOpen(true)}
              onOpenSync={() => setSyncOpen(true)}
              onOpenHelp={() => setHelpOpen(true)}
            />
          )}
        </Suspense>
        <IncomingShareModal />
      </div>
      </ReactFlowProvider>
    </ErrorBoundary>
  );
}

export default App;

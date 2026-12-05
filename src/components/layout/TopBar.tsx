import React, { useEffect, useRef, useState } from 'react';
import {
  Box,
  Cloud,
  CloudOff,
  Command,
  Download,
  HelpCircle,
  Languages,
  LogIn,
  MessagesSquare,
  Moon,
  MoreHorizontal,
  Network,
  PanelLeft,
  RefreshCw,
  Search,
  Share2,
  SlidersHorizontal,
  Sun,
  Wand2,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useAuthStore } from '../../store/useAuthStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useSyncStore } from '../../store/useSyncStore';
import { DRIVE_PROVIDER_IDS } from '../../types/cloud';
import { navigateToGraphNode } from '../../utils/nodeNavigation';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { NodeVerseLogo } from '../ui/NodeVerseLogo';
import { WorkspaceSwitcher } from '../ui/WorkspaceSwitcher';

interface TopBarProps {
  onOpenExport: () => void;
  onOpenSync: () => void;
  onOpenHelp: () => void;
  onOpenShare: () => void;
  onOpenAuth: () => void;
  onOpenAi: () => void;
  onOpenCommandPalette: () => void;
  onOpenMobileVault?: () => void;
}

export function TopBar({
  onOpenExport,
  onOpenSync,
  onOpenHelp,
  onOpenShare,
  onOpenAuth,
  onOpenAi,
  onOpenCommandPalette,
  onOpenMobileVault,
}: TopBarProps): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);
  const toggleLocale = useSettingsStore((s) => s.toggleLocale);
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);
  const toggleTheme = useSettingsStore((s) => s.toggleTheme);
  const user = useAuthStore((s) => s.user);
  const receivedCount = useCommunityStore((s) => s.receivedShares.length);

  const viewMode = useGraphStore((s) => s.viewMode);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const searchQuery = useGraphStore((s) => s.searchQuery);
  const setSearchQuery = useGraphStore((s) => s.setSearchQuery);
  const nodes = useGraphStore((s) => s.nodes);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);

  const isOnline = useSyncStore((s) => s.isOnline);
  const syncState = useSyncStore((s) => s.syncState);
  const userEmail = useSyncStore((s) => s.userEmail);
  const drives = useSyncStore((s) => s.drives);
  const driveStatuses = useSyncStore((s) => s.driveStatuses);

  const { isDesktop } = useMediaQuery();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
      }
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hit = nodes.find(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.tags.some((tag) => tag.toLowerCase().includes(q)),
      );
      if (hit) {
        navigateToGraphNode(hit.id, true);
      }
    }
  };

  const connectedDrives = DRIVE_PROVIDER_IDS.filter((id) => Boolean(drives[id].accessToken));
  const totalConnected = connectedDrives.length + (userEmail ? 1 : 0);
  const anySyncing =
    syncState === 'syncing' ||
    DRIVE_PROVIDER_IDS.some((id) => driveStatuses[id].syncState === 'syncing');
  const anyError =
    syncState === 'error' ||
    DRIVE_PROVIDER_IDS.some((id) => driveStatuses[id].syncState === 'error');
  const anySynced =
    syncState === 'synced' ||
    DRIVE_PROVIDER_IDS.some((id) => driveStatuses[id].syncState === 'synced');

  const syncLabel = !isOnline
    ? t.topBar.syncOffline
    : anySyncing
      ? t.topBar.syncing
      : anyError
        ? t.topBar.syncError
        : totalConnected > 1
          ? t.topBar.syncCloudsCount(totalConnected)
          : connectedDrives.length === 1
            ? t.syncModal.providerNames[connectedDrives[0]]
            : userEmail && anySynced
              ? t.topBar.synced
              : userEmail
                ? t.syncModal.providerNames.supabase
                : t.topBar.syncLocal;

  const nextThemeLabel =
    resolvedTheme === 'dark' ? t.topBar.switchToLight : t.topBar.switchToDark;

  return (
    <header className="pt-safe nv-studio-panel z-30 shrink-0 border-b border-[var(--nv-chrome-border)]">
      <div className="flex h-12 items-center justify-between gap-2 px-2.5 lg:px-3.5">
        {/* Brand + Mobile Vault Toggle + Workspace Switcher */}
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          {!isDesktop && viewMode !== 'forum' && onOpenMobileVault && (
            <button
              type="button"
              onClick={onOpenMobileVault}
              title={t.topBar.toggleVaultDrawer}
              aria-label={t.topBar.toggleVaultDrawer}
              className="nv-ghost-btn inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            >
              <PanelLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <NodeVerseLogo className="h-7 w-7 shrink-0" />
          <div className="hidden leading-tight sm:block">
            <span className="font-mono-heading text-[13px] font-bold tracking-tight text-[var(--nv-text)]">
              {t.app.name}
            </span>
          </div>
          <span className="hidden h-4 w-px bg-[var(--nv-border)] sm:inline-block" aria-hidden="true" />
          <WorkspaceSwitcher />
        </div>

        {/* 2D / 3D / Forum Segmented Switch */}
        <div
          role="group"
          aria-label={t.topBar.viewSwitchAria}
          className="inline-flex rounded-full border border-[var(--nv-chrome-border)] bg-[var(--nv-muted)] p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === '2d'}
            onClick={() => setViewMode('2d')}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
              viewMode === '2d'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-[var(--nv-shadow-sm)]'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <Network className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.topBar.view2d}</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === '3d'}
            onClick={() => setViewMode('3d')}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
              viewMode === '3d'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-emerald)] shadow-[var(--nv-shadow-sm)]'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.topBar.view3d}</span>
          </button>
          <button
            type="button"
            aria-pressed={viewMode === 'forum'}
            onClick={() => setViewMode('forum')}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition sm:px-3 ${
              viewMode === 'forum'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-[var(--nv-shadow-sm)]'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xs:inline sm:inline">{t.topBar.viewForum}</span>
          </button>
        </div>

        {/* Right actions: streamlined studio cluster */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Unified Search + Command Palette Pill (Desktop) */}
          <div className="relative hidden items-center md:flex">
            <Search
              className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--nv-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.topBar.searchPlaceholder}
              aria-label={t.topBar.searchAria}
              className="h-8 w-36 rounded-full border border-[var(--nv-border)] bg-[var(--nv-muted)]/60 pl-8 pr-11 text-xs text-[var(--nv-text)] placeholder:text-[var(--nv-text-subtle)] transition-[width,border-color,background-color] focus:w-48 focus:border-[var(--nv-accent)] focus:bg-[var(--nv-surface)] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.topBar.clearSearch}
                className="absolute right-2 rounded p-0.5 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenCommandPalette}
                title="Command Palette (Ctrl+K)"
                aria-label="Command Palette"
                className="absolute right-1.5 inline-flex items-center gap-0.5 rounded-full border border-[var(--nv-border)] bg-[var(--nv-surface)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--nv-text-muted)] transition hover:border-[var(--nv-accent)] hover:text-[var(--nv-text)]"
              >
                <Command className="h-2.5 w-2.5" aria-hidden="true" />
                <span>K</span>
              </button>
            )}
          </div>

          {/* Mobile Search Toggle */}
          <button
            type="button"
            aria-pressed={mobileSearchOpen}
            onClick={() => setMobileSearchOpen((v) => !v)}
            title={t.topBar.openMobileSearch}
            aria-label={t.topBar.openMobileSearch}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition md:hidden ${
              mobileSearchOpen || searchQuery
                ? 'border border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-accent)]'
                : 'nv-ghost-btn'
            }`}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* AI Studio Pill */}
          <button
            type="button"
            onClick={onOpenAi}
            title={t.topBar.aiStudioTooltip}
            aria-label={t.topBar.aiStudio}
            className="nv-ai-pill inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">{t.topBar.aiStudio}</span>
          </button>

          {/* Sync Status Pill */}
          <button
            type="button"
            onClick={onOpenSync}
            title={t.topBar.syncTooltip}
            aria-label={`${t.topBar.syncAriaPrefix}: ${syncLabel}`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition ${
              !isOnline
                ? 'border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : totalConnected > 0 && !anyError
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-[var(--nv-emerald)]'
                  : anyError
                    ? 'border-rose-500/35 bg-rose-500/10 text-[var(--nv-destructive)]'
                    : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:border-[var(--nv-border-strong)] hover:text-[var(--nv-text)]'
            }`}
          >
            {!isOnline ? (
              <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
            ) : anySyncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--nv-accent)]" aria-hidden="true" />
            ) : (
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="hidden lg:inline">{syncLabel}</span>
          </button>

          {/* Share Mindmap */}
          <button
            type="button"
            onClick={onOpenShare}
            title={t.topBar.shareTooltip}
            aria-label={t.topBar.shareAria}
            className="nv-ghost-btn relative inline-flex h-8 items-center gap-1.5 rounded-full px-2 text-xs font-medium"
          >
            <Share2 className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
            <span className="hidden xl:inline text-[var(--nv-text)]">{t.topBar.shareButton}</span>
            {receivedCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 font-mono text-[9px] font-bold text-white">
                {receivedCount}
              </span>
            )}
          </button>

          {/* Quick Theme Toggle (Desktop/Tablet) */}
          <button
            type="button"
            onClick={toggleTheme}
            title={nextThemeLabel}
            aria-label={nextThemeLabel}
            className="nv-ghost-btn hidden h-8 w-8 items-center justify-center rounded-full sm:inline-flex"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
            )}
          </button>

          {/* More Utilities Disclosure (Export, Language, Theme, Shortcuts) */}
          <div ref={moreRef} className="relative">
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              title={t.topBar.moreActions}
              aria-label={t.topBar.moreActions}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${
                moreOpen
                  ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                  : 'nv-ghost-btn'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
            </button>

            {moreOpen && (
              <div className="nv-glass-panel nv-pop-in absolute right-0 top-10 z-50 w-52 rounded-2xl p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenExport();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
                >
                  <Download className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
                  <span>{t.topBar.jsonTooltip}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleTheme();
                    setMoreOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    {resolvedTheme === 'dark' ? (
                      <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    ) : (
                      <Moon className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
                    )}
                    <span>{nextThemeLabel}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleLocale();
                    setMoreOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
                >
                  <span className="flex items-center gap-2.5">
                    <Languages className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
                    <span>{locale === 'vi' ? 'Ngôn ngữ' : 'Language'}</span>
                  </span>
                  <span className="rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--nv-text-muted)]">
                    {locale}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    onOpenHelp();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" aria-hidden="true" />
                  <span>{t.topBar.helpTooltip}</span>
                </button>
              </div>
            )}
          </div>

          {/* Inspector drawer toggle for Tablet / Mobile */}
          {!isDesktop && viewMode !== 'forum' && (
            <button
              type="button"
              aria-pressed={inspectorOpen}
              onClick={() => setInspectorOpen(!inspectorOpen)}
              title={t.topBar.inspectorTooltip}
              aria-label={t.topBar.inspectorAria}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-full border text-xs font-medium transition ${
                inspectorOpen
                  ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                  : 'nv-ghost-btn'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          {/* Account / Sign In Button */}
          <button
            type="button"
            onClick={onOpenAuth}
            title={t.topBar.accountTooltip}
            aria-label={t.topBar.accountAria}
            className={`ml-0.5 inline-flex h-8 items-center gap-1.5 rounded-full border px-2 text-xs font-semibold transition ${
              user
                ? 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text)] hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]'
                : 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-accent)] hover:brightness-105'
            }`}
          >
            {user ? (
              <>
                <span
                  style={{ backgroundColor: user.avatarColor }}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white shadow-sm"
                >
                  {user.displayName.slice(0, 2).toUpperCase()}
                </span>
                <span className="hidden max-w-[92px] truncate lg:inline">{user.displayName}</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{t.topBar.signInButton}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="border-t border-[var(--nv-border)] px-3 py-2 md:hidden">
          <div className="relative flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--nv-text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t.topBar.searchMobilePlaceholder}
                aria-label={t.topBar.searchMobileAria}
                className="h-9 w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] pl-8 pr-8 text-xs text-[var(--nv-text)] placeholder:text-[var(--nv-text-subtle)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={t.topBar.clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(false);
                onOpenCommandPalette();
              }}
              className="inline-flex h-9 items-center gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 font-mono text-[11px] font-medium text-[var(--nv-text-muted)]"
            >
              <Command className="h-3 w-3" />
              <span>K</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

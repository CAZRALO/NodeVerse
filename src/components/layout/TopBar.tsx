import React, { useState } from 'react';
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
  Network,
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
}

export function TopBar({
  onOpenExport,
  onOpenSync,
  onOpenHelp,
  onOpenShare,
  onOpenAuth,
  onOpenAi,
  onOpenCommandPalette,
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
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const focusNodeIn3D = useGraphStore((s) => s.focusNodeIn3D);
  const inspectorOpen = useGraphStore((s) => s.inspectorOpen);
  const setInspectorOpen = useGraphStore((s) => s.setInspectorOpen);

  const isOnline = useSyncStore((s) => s.isOnline);
  const syncState = useSyncStore((s) => s.syncState);
  const userEmail = useSyncStore((s) => s.userEmail);
  const drives = useSyncStore((s) => s.drives);
  const driveStatuses = useSyncStore((s) => s.driveStatuses);

  const { isDesktop } = useMediaQuery();
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hit = nodes.find(
        (n) =>
          n.title.toLowerCase().includes(q) ||
          n.tags.some((tag) => tag.toLowerCase().includes(q)),
      );
      if (hit) {
        if (viewMode === '3d') {
          focusNodeIn3D(hit.id);
        } else {
          selectSingleNode(hit.id, true);
        }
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
    <header className="pt-safe z-30 shrink-0 border-b border-[var(--nv-border)] bg-[var(--nv-chrome)] backdrop-blur-xl">
      <div className="flex h-14 items-center justify-between gap-2 px-3 lg:px-4">
        {/* Brand + Workspace Switcher */}
        <div className="flex items-center gap-2">
          <NodeVerseLogo className="h-8 w-8" />
          <div className="hidden leading-tight sm:block">
            <span className="font-mono-heading text-sm font-bold tracking-tight text-[var(--nv-text)]">
              {t.app.name}
            </span>
            <span className="hidden text-[10px] text-[var(--nv-text-muted)] xl:block">
              {t.app.subtitle}
            </span>
          </div>
          <WorkspaceSwitcher />
        </div>

        {/* 2D / 3D / Forum Switch */}
        <div
          role="group"
          aria-label={t.topBar.viewSwitchAria}
          className="inline-flex rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-0.5"
        >
          <button
            type="button"
            aria-pressed={viewMode === '2d'}
            onClick={() => setViewMode('2d')}
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-xs font-semibold transition sm:px-3 ${
              viewMode === '2d'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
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
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-xs font-semibold transition sm:px-3 ${
              viewMode === '3d'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-emerald)] shadow-sm'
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
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-2 py-1.5 text-xs font-semibold transition sm:px-3 ${
              viewMode === 'forum'
                ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
            }`}
          >
            <MessagesSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xs:inline sm:inline">{t.topBar.viewForum}</span>
          </button>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Desktop Search */}
          <div className="relative hidden md:block">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--nv-text-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleSearchKeyDown}
              placeholder={t.topBar.searchPlaceholder}
              aria-label={t.topBar.searchAria}
              className="h-8 w-40 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] pl-8 pr-7 text-xs text-[var(--nv-text)] placeholder:text-[var(--nv-text-subtle)] transition-[width] focus:w-52 focus:border-[var(--nv-accent)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.topBar.clearSearch}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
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
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border transition md:hidden ${
              mobileSearchOpen || searchQuery
                ? 'border-sky-500/50 bg-sky-500/15 text-[var(--nv-accent)]'
                : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)]'
            }`}
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {/* Command Palette (Ctrl+K) */}
          <button
            type="button"
            onClick={onOpenCommandPalette}
            title="Command Palette (Ctrl+K)"
            aria-label="Command Palette"
            className="hidden h-8 items-center gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 text-[11px] font-medium text-[var(--nv-text-muted)] transition hover:border-[var(--nv-border-strong)] hover:text-[var(--nv-text)] lg:inline-flex"
          >
            <Command className="h-3 w-3" aria-hidden="true" />
            <span className="font-mono">K</span>
          </button>

          {/* AI Assistant */}
          <button
            type="button"
            onClick={onOpenAi}
            title={locale === 'vi' ? 'Trợ lý AI' : 'AI Assistant'}
            aria-label={locale === 'vi' ? 'Trợ lý AI' : 'AI Assistant'}
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-purple-500/40 bg-purple-500/12 px-2 text-xs font-semibold text-purple-400 transition hover:bg-purple-500/20"
          >
            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline">AI</span>
          </button>

          {/* Language Switcher (VI / EN) */}
          <button
            type="button"
            onClick={toggleLocale}
            title={t.topBar.languageAria}
            aria-label={t.topBar.languageAria}
            className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2 text-[11px] font-semibold text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
          >
            <Languages className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
            <span className="font-mono-heading uppercase">{locale}</span>
          </button>

          {/* Light / Dark Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            title={nextThemeLabel}
            aria-label={nextThemeLabel}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4 text-sky-600" aria-hidden="true" />
            )}
          </button>

          {/* Sync Status Button */}
          <button
            type="button"
            onClick={onOpenSync}
            title={t.topBar.syncTooltip}
            aria-label={`${t.topBar.syncAriaPrefix}: ${syncLabel}`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition ${
              !isOnline
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : totalConnected > 0 && !anyError
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-[var(--nv-emerald)]'
                  : anyError
                    ? 'border-rose-500/40 bg-rose-500/10 text-[var(--nv-destructive)]'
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
            className="relative inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 text-xs font-medium text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
          >
            <Share2 className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
            <span className="hidden xl:inline">{t.topBar.shareButton}</span>
            {receivedCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-emerald-500 px-1 font-mono text-[9px] font-bold text-white">
                {receivedCount}
              </span>
            )}
          </button>

          {/* Account / Sign In Button */}
          <button
            type="button"
            onClick={onOpenAuth}
            title={t.topBar.accountTooltip}
            aria-label={t.topBar.accountAria}
            className={`inline-flex h-8 items-center gap-1.5 rounded-xl border px-2 text-xs font-semibold transition ${
              user
                ? 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text)] hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]'
                : 'border-sky-500/40 bg-sky-500/15 text-[var(--nv-accent)] hover:bg-sky-500/25'
            }`}
          >
            {user ? (
              <>
                <span
                  style={{ backgroundColor: user.avatarColor }}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold text-white"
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

          {/* Export / Import */}
          <button
            type="button"
            onClick={onOpenExport}
            title={t.topBar.jsonTooltip}
            aria-label={t.topBar.jsonAria}
            className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 text-xs font-medium text-[var(--nv-text)] transition hover:border-[var(--nv-border-strong)] hover:bg-[var(--nv-hover)]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden 2xl:inline">{t.topBar.jsonButton}</span>
          </button>

          {/* Inspector drawer toggle for Tablet / Mobile */}
          {!isDesktop && viewMode !== 'forum' && (
            <button
              type="button"
              aria-pressed={inspectorOpen}
              onClick={() => setInspectorOpen(!inspectorOpen)}
              title={t.topBar.inspectorTooltip}
              aria-label={t.topBar.inspectorAria}
              className={`inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition ${
                inspectorOpen
                  ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                  : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text)]'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          {/* Help / Shortcuts */}
          <button
            type="button"
            onClick={onOpenHelp}
            title={t.topBar.helpTooltip}
            aria-label={t.topBar.helpAria}
            className="hidden h-8 w-8 items-center justify-center rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] transition hover:border-[var(--nv-border-strong)] hover:text-[var(--nv-text)] sm:inline-flex"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable Mobile Search Bar */}
      {mobileSearchOpen && (
        <div className="border-t border-[var(--nv-border)] px-3 py-2 md:hidden">
          <div className="relative">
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
        </div>
      )}
    </header>
  );
}

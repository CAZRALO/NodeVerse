import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Cloud,
  CloudOff,
  Copy,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import schemaSql from '../../../supabase/schema.sql?raw';
import { getOAuthRedirectUri } from '../../db/cloud/oauthPkce';
import { useI18n } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useSyncStore } from '../../store/useSyncStore';
import {
  CLOUD_SYNC_FILE_NAME,
  DRIVE_PROVIDER_IDS,
  type CloudProviderId,
  type DriveProviderId,
  type WpsConnectionMode,
} from '../../types/cloud';
import { isValidSupabaseUrl } from '../../utils/validation';
import { CloudProviderIcon } from './CloudProviderIcons';
import { NativeModal } from './NativeModal';

const ALL_PROVIDERS: readonly CloudProviderId[] = [
  'google_drive',
  'onedrive',
  'wps_drive',
  'dropbox',
  'supabase',
] as const;

const DRIVE_CONSOLE_LINKS: Record<DriveProviderId, { label: string; url: string }> = {
  google_drive: {
    label: 'Google Cloud Console',
    url: 'https://console.cloud.google.com/apis/credentials',
  },
  onedrive: {
    label: 'Azure Portal',
    url: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
  },
  dropbox: {
    label: 'Dropbox App Console',
    url: 'https://www.dropbox.com/developers/apps',
  },
  wps_drive: {
    label: 'WPS Open Platform',
    url: 'https://open.wps.cn/',
  },
};

export function SyncModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);

  const isOnline = useSyncStore((s) => s.isOnline);
  const syncState = useSyncStore((s) => s.syncState);
  const userEmail = useSyncStore((s) => s.userEmail);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);
  const lastError = useSyncStore((s) => s.lastError);
  const lastSummary = useSyncStore((s) => s.lastSummary);
  const config = useSyncStore((s) => s.config);
  const diagnostics = useSyncStore((s) => s.diagnostics);
  const checkingConnection = useSyncStore((s) => s.checkingConnection);
  const updateConfig = useSyncStore((s) => s.updateConfig);
  const testConnection = useSyncStore((s) => s.testConnection);
  const signIn = useSyncStore((s) => s.signIn);
  const signUp = useSyncStore((s) => s.signUp);
  const signOut = useSyncStore((s) => s.signOut);
  const syncNow = useSyncStore((s) => s.syncNow);
  const forceFullSync = useSyncStore((s) => s.forceFullSync);

  const activeProvider = useSyncStore((s) => s.activeProvider);
  const setActiveProvider = useSyncStore((s) => s.setActiveProvider);
  const drives = useSyncStore((s) => s.drives);
  const driveStatuses = useSyncStore((s) => s.driveStatuses);
  const connectDriveOAuth = useSyncStore((s) => s.connectDriveOAuth);
  const connectDriveToken = useSyncStore((s) => s.connectDriveToken);
  const disconnectDrive = useSyncStore((s) => s.disconnectDrive);
  const toggleDriveAutoSync = useSyncStore((s) => s.toggleDriveAutoSync);
  const syncDrive = useSyncStore((s) => s.syncDrive);
  const syncAllConnected = useSyncStore((s) => s.syncAllConnected);

  // Supabase form state
  const [url, setUrl] = useState(config.url);
  const [anonKey, setAnonKey] = useState(config.anonKey);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [copiedSql, setCopiedSql] = useState(false);
  const [showSetupGuide, setShowSetupGuide] = useState(false);

  // Cloud Drive form state
  const [clientIdInput, setClientIdInput] = useState('');
  const [tokenInput, setTokenInput] = useState('');
  const [wpsMode, setWpsMode] = useState<WpsConnectionMode>('openapi');
  const [wpsEndpoint, setWpsEndpoint] = useState('');
  const [showTokenPanel, setShowTokenPanel] = useState(false);
  const [copiedRedirect, setCopiedRedirect] = useState(false);
  const [showToken, setShowToken] = useState(false);
  const [showAnonKey, setShowAnonKey] = useState(false);
  const [showAuthPassword, setShowAuthPassword] = useState(false);

  const [localMsg, setLocalMsg] = useState<string | null>(null);
  const [localErr, setLocalErr] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setUrl(config.url);
    setAnonKey(config.anonKey);
  }, [config.url, config.anonKey]);

  useEffect(() => {
    setLocalErr(null);
    setLocalMsg(null);
    setTokenInput('');
    setShowToken(false);
  }, [activeProvider]);

  useEffect(() => {
    if (activeProvider !== 'supabase') {
      const creds = drives[activeProvider];
      setClientIdInput(creds.clientId ?? '');
      if (activeProvider === 'wps_drive') {
        setWpsMode(creds.wpsMode ?? 'openapi');
        setWpsEndpoint(creds.endpointUrl ?? '');
      }
    }
  }, [activeProvider, drives]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const connectedDrivesCount = DRIVE_PROVIDER_IDS.filter((id) =>
    Boolean(drives[id].accessToken),
  ).length;
  const totalConnected = connectedDrivesCount + (userEmail ? 1 : 0);
  const anySyncing =
    syncState === 'syncing' ||
    DRIVE_PROVIDER_IDS.some((id) => driveStatuses[id].syncState === 'syncing');

  const mapSupabaseAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : '';
    const lower = raw.toLowerCase();
    if (lower.includes('invalid login credentials')) return t.authModal.errInvalidCredentials;
    if (lower.includes('email not confirmed')) return t.authModal.errEmailNotConfirmed;
    if (lower.includes('already registered')) return t.authModal.errEmailExists;
    if (lower.includes('rate limit')) return t.authModal.errRateLimited;
    if (lower.includes('failed to fetch') || lower.includes('network')) return t.authModal.errNetwork;
    return raw || t.syncModal.authError;
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalErr(null);
    setLocalMsg(null);
    const trimmedUrl = url.trim();
    if (trimmedUrl && !isValidSupabaseUrl(trimmedUrl)) {
      setLocalErr(t.syncModal.invalidUrl);
      return;
    }
    try {
      await updateConfig({ url: trimmedUrl, anonKey: anonKey.trim() });
      setLocalMsg(t.syncModal.configSaved);
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : t.syncModal.saveConfigError);
    }
  };

  const handleTestConnection = async () => {
    setLocalErr(null);
    setLocalMsg(null);
    const trimmedUrl = url.trim();
    if (trimmedUrl !== config.url || anonKey.trim() !== config.anonKey) {
      if (trimmedUrl && !isValidSupabaseUrl(trimmedUrl)) {
        setLocalErr(t.syncModal.invalidUrl);
        return;
      }
      await updateConfig({ url: trimmedUrl, anonKey: anonKey.trim() });
    }
    await testConnection();
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(schemaSql);
      setCopiedSql(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedSql(false), 1800);
    } catch {
      setLocalErr(t.syncModal.sqlCopyError);
    }
  };

  const handleCopyRedirectUri = async () => {
    try {
      await navigator.clipboard.writeText(getOAuthRedirectUri());
      setCopiedRedirect(true);
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopiedRedirect(false), 1800);
    } catch {
      setLocalErr(t.syncModal.sqlCopyError);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    setLocalErr(null);
    try {
      if (authMode === 'login') {
        await signIn(email.trim(), password);
      } else {
        await signUp(email.trim(), password);
      }
    } catch (err) {
      setLocalErr(mapSupabaseAuthError(err));
    }
  };

  const handleOAuthConnect = async (e: React.FormEvent, id: DriveProviderId) => {
    e.preventDefault();
    setLocalMsg(null);
    setLocalErr(null);
    try {
      await connectDriveOAuth(
        id,
        clientIdInput,
        id === 'wps_drive'
          ? { endpointUrl: wpsEndpoint, wpsMode }
          : undefined,
      );
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : t.store.syncFailed);
    }
  };

  const handleTokenConnect = async (e: React.FormEvent, id: DriveProviderId) => {
    e.preventDefault();
    setLocalMsg(null);
    setLocalErr(null);
    try {
      await connectDriveToken(id, tokenInput, {
        clientId: clientIdInput,
        ...(id === 'wps_drive' ? { endpointUrl: wpsEndpoint, wpsMode } : {}),
      });
      setTokenInput('');
    } catch (err) {
      setLocalErr(err instanceof Error ? err.message : t.store.syncFailed);
    }
  };

  const renderDrivePanel = (id: DriveProviderId) => {
    const creds = drives[id];
    const status = driveStatuses[id];
    const isConnected = Boolean(creds.accessToken);
    const providerName = t.syncModal.providerNames[id];
    const hintText =
      id === 'google_drive'
        ? t.syncModal.driveHintGoogle
        : id === 'onedrive'
          ? t.syncModal.driveHintOneDrive
          : id === 'dropbox'
            ? t.syncModal.driveHintDropbox
            : t.syncModal.driveHintWps;

    const activeError = localErr || status.lastError;
    const activeBanner = activeError || localMsg || status.lastSummary;

    return (
      <div className="space-y-4">
        {activeBanner && (
          <div
            role={activeError ? 'alert' : 'status'}
            className={`rounded-xl px-3.5 py-2.5 text-xs ${
              activeError
                ? 'border border-rose-500/40 bg-rose-500/10 text-rose-500'
                : 'border border-[var(--nv-border)] bg-[var(--nv-muted)] text-[var(--nv-text)]'
            }`}
          >
            {activeBanner}
          </div>
        )}

        {isConnected ? (
          <div className="space-y-4 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)]">
                  <CloudProviderIcon provider={id} className="h-5 w-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--nv-text)]">
                      {creds.accountName || creds.accountEmail || t.syncModal.driveAccountFallback}
                    </span>
                    <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-[var(--nv-emerald)]">
                      {t.syncModal.driveConnected}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--nv-text-muted)]">
                    {creds.accountEmail ? `${creds.accountEmail} · ` : ''}
                    {t.syncModal.driveSyncFileLabel}:{' '}
                    <code className="text-[var(--nv-accent)]">{CLOUD_SYNC_FILE_NAME}</code>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void syncDrive(id)}
                disabled={status.syncState === 'syncing' || !isOnline}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-40"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${status.syncState === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {t.syncModal.syncBtn}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--nv-border)] pt-3 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[var(--nv-text)]">
                <input
                  type="checkbox"
                  checked={creds.autoSync}
                  onChange={() => toggleDriveAutoSync(id)}
                />
                <span>{t.syncModal.driveAutoSync}</span>
              </label>

              <div className="flex items-center gap-3">
                {status.lastSyncedAt && (
                  <span className="text-[11px] text-[var(--nv-text-muted)]">
                    {t.syncModal.lastSync(
                      new Date(status.lastSyncedAt).toLocaleTimeString(
                        locale === 'vi' ? 'vi-VN' : 'en-US',
                      ),
                    )}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => disconnectDrive(id)}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/20"
                >
                  <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.syncModal.driveDisconnect}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[var(--nv-text-muted)]">{hintText}</p>

            {/* OAuth 2.0 PKCE Form */}
            <form
              onSubmit={(e) => void handleOAuthConnect(e, id)}
              className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4"
            >
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
                <Link2 className="h-4 w-4 text-[var(--nv-accent)]" aria-hidden="true" />
                {t.syncModal.driveOAuthHeading}
              </div>

              {id === 'wps_drive' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1 block text-xs text-[var(--nv-text-muted)]">
                      {t.syncModal.wpsModeLabel}
                    </span>
                    <div className="inline-flex w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setWpsMode('openapi')}
                        className={`flex-1 rounded-lg px-2 py-1.5 font-medium ${
                          wpsMode === 'openapi'
                            ? 'bg-[var(--nv-muted)] text-[var(--nv-text)]'
                            : 'text-[var(--nv-text-muted)]'
                        }`}
                      >
                        {t.syncModal.wpsModeOpenApi}
                      </button>
                      <button
                        type="button"
                        onClick={() => setWpsMode('webdav')}
                        className={`flex-1 rounded-lg px-2 py-1.5 font-medium ${
                          wpsMode === 'webdav'
                            ? 'bg-[var(--nv-muted)] text-[var(--nv-text)]'
                            : 'text-[var(--nv-text-muted)]'
                        }`}
                      >
                        {t.syncModal.wpsModeWebDav}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="wps-endpoint"
                      className="mb-1 block text-xs text-[var(--nv-text-muted)]"
                    >
                      {t.syncModal.wpsEndpointLabel}
                    </label>
                    <input
                      id="wps-endpoint"
                      type="url"
                      value={wpsEndpoint}
                      onChange={(e) => setWpsEndpoint(e.target.value)}
                      placeholder={t.syncModal.wpsEndpointPlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={`drive-client-id-${id}`}
                    className="block text-xs text-[var(--nv-text-muted)]"
                  >
                    {t.syncModal.driveClientIdLabel}
                  </label>
                  <a
                    href={DRIVE_CONSOLE_LINKS[id].url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--nv-accent)] hover:underline"
                  >
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    {DRIVE_CONSOLE_LINKS[id].label}
                  </a>
                </div>
                <input
                  id={`drive-client-id-${id}`}
                  type="text"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  placeholder={t.syncModal.driveClientIdPlaceholder}
                  className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
              </div>

              {id === 'google_drive' && (
                <p className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-[11px] leading-relaxed text-[var(--nv-text-muted)]">
                  {locale === 'vi'
                    ? 'Lưu ý: Phiên kết nối Google Drive có hiệu lực khoảng 1 giờ; khi hết hạn bạn chỉ cần nhấn kết nối lại.'
                    : 'Note: Google Drive sessions remain active for about 1 hour; simply reconnect when prompted.'}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-[11px]">
                <div className="min-w-0 flex-1">
                  <div className="text-[var(--nv-text-muted)]">{t.syncModal.driveRedirectUriLabel}</div>
                  <code className="block truncate font-mono text-[var(--nv-accent)]">
                    {getOAuthRedirectUri()}
                  </code>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRedirectUri}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
                >
                  {copiedRedirect ? (
                    <>
                      <Check className="h-3 w-3 text-[var(--nv-emerald)]" aria-hidden="true" />
                      {t.syncModal.driveCopiedRedirect}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      {t.syncModal.driveCopyRedirect}
                    </>
                  )}
                </button>
              </div>

              <button
                type="submit"
                disabled={status.syncState === 'syncing' || !isOnline}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-40"
              >
                <CloudProviderIcon provider={id} className="h-4 w-4" />
                {t.syncModal.driveConnectOAuthBtn(providerName)}
              </button>
            </form>

            {/* Collapsible Direct Access Token Mode */}
            <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]">
              <button
                type="button"
                aria-expanded={showTokenPanel}
                onClick={() => setShowTokenPanel((v) => !v)}
                className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-[var(--nv-text)]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" aria-hidden="true" />
                  {t.syncModal.driveOrTokenHeading}
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[var(--nv-text-muted)] transition-transform ${
                    showTokenPanel ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showTokenPanel && (
                <form
                  onSubmit={(e) => void handleTokenConnect(e, id)}
                  className="space-y-2.5 border-t border-[var(--nv-border)] p-4"
                >
                  <div className="relative">
                    <input
                      type={showToken ? 'text' : 'password'}
                      required
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder={t.syncModal.driveTokenPlaceholder}
                      aria-label={t.syncModal.driveTokenPlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 pl-3 pr-9 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowToken((v) => !v)}
                      aria-label={
                        showToken
                          ? locale === 'vi'
                            ? 'Ẩn Access Token'
                            : 'Hide Access Token'
                          : locale === 'vi'
                            ? 'Hiện Access Token'
                            : 'Show Access Token'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
                    >
                      {showToken ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={status.syncState === 'syncing' || !isOnline}
                    className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 text-xs font-semibold text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)] disabled:opacity-40"
                  >
                    {t.syncModal.driveConnectTokenBtn}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderSupabasePanel = () => {
    const displayError = localErr || lastError;
    const displayBanner = displayError || localMsg || lastSummary;

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5 text-xs">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Cloud className="h-5 w-5 text-[var(--nv-emerald)]" aria-hidden="true" />
            ) : (
              <CloudOff className="h-5 w-5 text-amber-500" aria-hidden="true" />
            )}
            <div>
              <div className="font-semibold text-[var(--nv-text)]">
                {!isOnline
                  ? t.syncModal.statusOffline
                  : userEmail
                    ? t.syncModal.statusConnected(userEmail)
                    : t.syncModal.statusLocal}
              </div>
              <div className="text-[var(--nv-text-muted)]">
                {lastSyncedAt
                  ? t.syncModal.lastSync(
                      new Date(lastSyncedAt).toLocaleTimeString(locale === 'vi' ? 'vi-VN' : 'en-US'),
                    )
                  : t.syncModal.localFirstDesc}
              </div>
            </div>
          </div>

          {userEmail && (
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => void forceFullSync()}
                disabled={syncState === 'syncing' || !isOnline}
                title={t.syncModal.fullResyncBtn}
                className="inline-flex items-center gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)] disabled:opacity-40"
              >
                <Database className="h-3 w-3 text-[var(--nv-accent)]" aria-hidden="true" />
                {t.syncModal.fullResyncBtn}
              </button>
              <button
                type="button"
                onClick={() => void syncNow()}
                disabled={syncState === 'syncing' || !isOnline}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-40"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                {t.syncModal.syncBtn}
              </button>
            </div>
          )}
        </div>

        {displayBanner && (
          <div
            role={displayError ? 'alert' : 'status'}
            className={`rounded-xl px-3.5 py-2.5 text-xs ${
              displayError
                ? 'border border-rose-500/40 bg-rose-500/10 text-rose-500'
                : 'border border-[var(--nv-border)] bg-[var(--nv-muted)] text-[var(--nv-text)]'
            }`}
          >
            {displayBanner}
          </div>
        )}

        <form
          onSubmit={handleSaveConfig}
          className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
              <ShieldCheck className="h-4 w-4 text-[var(--nv-accent)]" aria-hidden="true" />
              {t.syncModal.configHeading}
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-accent)] hover:border-[var(--nv-accent)]"
            >
              {copiedSql ? (
                <>
                  <Check className="h-3 w-3 text-[var(--nv-emerald)]" aria-hidden="true" />
                  {t.syncModal.copiedSql}
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  {t.syncModal.copySql}
                </>
              )}
            </button>
          </div>
          <div>
            <label htmlFor="sb-url" className="mb-1 block text-xs text-[var(--nv-text-muted)]">
              {t.syncModal.urlLabel}
            </label>
            <input
              id="sb-url"
              type="url"
              value={url}
              placeholder="https://xyzcompany.supabase.co"
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="sb-key" className="mb-1 block text-xs text-[var(--nv-text-muted)]">
              {t.syncModal.keyLabel}
            </label>
            <div className="relative">
              <input
                id="sb-key"
                type={showAnonKey ? 'text' : 'password'}
                value={anonKey}
                placeholder="eyJhbGciOi..."
                onChange={(e) => setAnonKey(e.target.value)}
                className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 pl-3 pr-9 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowAnonKey((v) => !v)}
                aria-label={
                  showAnonKey
                    ? locale === 'vi'
                      ? 'Ẩn Supabase Anon Key'
                      : 'Hide Supabase Anon Key'
                    : locale === 'vi'
                      ? 'Hiện Supabase Anon Key'
                      : 'Show Supabase Anon Key'
                }
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
              >
                {showAnonKey ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--nv-text-muted)]">
              {t.syncModal.schemaHintPrefix}{' '}
              <code className="text-[var(--nv-accent)]">supabase/schema.sql</code>{' '}
              {t.syncModal.schemaHintSuffix}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleTestConnection()}
                disabled={checkingConnection || !isOnline}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs font-medium text-[var(--nv-accent)] hover:border-[var(--nv-accent)] disabled:opacity-40"
              >
                <Activity
                  className={`h-3.5 w-3.5 ${checkingConnection ? 'animate-pulse' : ''}`}
                  aria-hidden="true"
                />
                {checkingConnection ? t.syncModal.testingConnection : t.syncModal.testConnectionBtn}
              </button>
              <button
                type="submit"
                className="shrink-0 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
              >
                {t.syncModal.saveConfigBtn}
              </button>
            </div>
          </div>

          {diagnostics && (
            <div
              role="status"
              className={`space-y-1.5 rounded-xl border px-3 py-2.5 text-[11px] ${
                diagnostics.ok
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-[var(--nv-text)]'
                  : diagnostics.reachable
                    ? 'border-amber-500/40 bg-amber-500/10 text-[var(--nv-text)]'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-500'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  {diagnostics.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                  )}
                  {t.syncModal.diagHeading}:{' '}
                  {diagnostics.reachable ? t.syncModal.diagReachable : t.syncModal.diagUnreachable}
                </span>
                {diagnostics.reachable && (
                  <span className="font-mono text-[10px] text-[var(--nv-text-muted)]">
                    {t.syncModal.diagLatency(diagnostics.latencyMs)}
                  </span>
                )}
              </div>
              {diagnostics.reachable && (
                <div className="space-y-0.5 text-[var(--nv-text-muted)]">
                  <div>
                    {diagnostics.schemaReady
                      ? t.syncModal.diagSchemaReady
                      : diagnostics.schemaVersion === 1
                        ? t.syncModal.diagSchemaOutdated
                        : t.syncModal.diagSchemaMissing}
                  </div>
                  {diagnostics.missingTables.length > 0 && (
                    <div className="font-mono text-[10px] text-amber-500">
                      {t.syncModal.diagMissingTables(diagnostics.missingTables)}
                    </div>
                  )}
                  <div>
                    {diagnostics.authenticated && diagnostics.userEmail
                      ? t.syncModal.diagAuthSignedIn(diagnostics.userEmail)
                      : t.syncModal.diagAuthGuest}
                  </div>
                </div>
              )}
              {diagnostics.error && !diagnostics.ok && (
                <div className="font-mono text-[10px] opacity-90">{diagnostics.error}</div>
              )}
            </div>
          )}
        </form>

        {/* Collapsible 4-Step Supabase Database Setup Guide */}
        <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)]">
          <button
            type="button"
            aria-expanded={showSetupGuide}
            onClick={() => setShowSetupGuide((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-xs font-medium text-[var(--nv-text)]"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              {t.syncModal.setupGuideToggle}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--nv-text-muted)] transition-transform ${
                showSetupGuide ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {showSetupGuide && (
            <div className="space-y-2.5 border-t border-[var(--nv-border)] p-4 text-xs text-[var(--nv-text-muted)]">
              <ol className="space-y-1.5 leading-relaxed">
                {t.syncModal.setupSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
              <p className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-[11px]">
                {t.syncModal.diagEnvHint}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                <a
                  href="https://supabase.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--nv-accent)] hover:border-[var(--nv-accent)]"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  {t.syncModal.openSupabaseDashboard}
                </a>
              </div>
            </div>
          )}
        </div>

        {userEmail ? (
          <div className="flex items-center justify-between rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4 text-xs">
            <div>
              <div className="font-medium text-[var(--nv-text)]">{t.syncModal.activeAccount}</div>
              <div className="text-[var(--nv-text-muted)]">
                {userEmail} · {t.syncModal.lwwNote}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/20"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              {t.syncModal.signOutBtn}
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleAuthSubmit}
            className="space-y-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--nv-text)]">
                {t.syncModal.accountHeading}
              </span>
              <div className="inline-flex rounded-lg border border-[var(--nv-border)] bg-[var(--nv-surface)] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`rounded-md px-2.5 py-0.5 ${
                    authMode === 'login'
                      ? 'bg-[var(--nv-muted)] font-semibold text-[var(--nv-text)]'
                      : 'text-[var(--nv-text-muted)]'
                  }`}
                >
                  {t.syncModal.loginTab}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`rounded-md px-2.5 py-0.5 ${
                    authMode === 'signup'
                      ? 'bg-[var(--nv-muted)] font-semibold text-[var(--nv-text)]'
                      : 'text-[var(--nv-text-muted)]'
                  }`}
                >
                  {t.syncModal.signupTab}
                </button>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t.syncModal.emailPlaceholder}
                aria-label={t.syncModal.emailPlaceholder}
                className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
              />
              <div className="relative">
                <input
                  type={showAuthPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.syncModal.passwordPlaceholder}
                  aria-label={t.syncModal.passwordPlaceholder}
                  className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 pl-3 pr-9 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAuthPassword((v) => !v)}
                  aria-label={
                    showAuthPassword
                      ? locale === 'vi'
                        ? 'Ẩn mật khẩu'
                        : 'Hide password'
                      : locale === 'vi'
                        ? 'Hiện mật khẩu'
                        : 'Show password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
                >
                  {showAuthPassword ? (
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-sky-500 py-2 text-xs font-semibold text-white transition hover:bg-sky-600"
            >
              {authMode === 'login' ? t.syncModal.loginSubmit : t.syncModal.signupSubmit}
            </button>
          </form>
        )}
      </div>
    );
  };

  return (
    <NativeModal
      open={open}
      onClose={onClose}
      title={t.syncModal.cloudTitle}
      maxWidthClass="nv-modal-lg"
    >
      <div className="space-y-4">
        {/* Global Connected Summary Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] px-3.5 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            {isOnline ? (
              <Cloud className="h-4 w-4 text-[var(--nv-emerald)]" aria-hidden="true" />
            ) : (
              <CloudOff className="h-4 w-4 text-amber-500" aria-hidden="true" />
            )}
            <span className="font-medium text-[var(--nv-text)]">
              {t.syncModal.connectedClouds(totalConnected)}
            </span>
          </div>

          {totalConnected > 0 && (
            <button
              type="button"
              onClick={() => void syncAllConnected()}
              disabled={anySyncing || !isOnline}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-40"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${anySyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {t.syncModal.syncAllBtn}
            </button>
          )}
        </div>

        {/* 5 Cloud Provider Selector Pills */}
        <div
          role="tablist"
          aria-label={t.syncModal.cloudTitle}
          className="grid grid-cols-2 gap-2 sm:grid-cols-5"
        >
          {ALL_PROVIDERS.map((providerId) => {
            const selected = activeProvider === providerId;
            const connected =
              providerId === 'supabase'
                ? Boolean(userEmail)
                : Boolean(drives[providerId].accessToken);

            return (
              <button
                key={providerId}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setActiveProvider(providerId)}
                className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border p-2.5 text-center transition ${
                  selected
                    ? 'border-[var(--nv-accent)] bg-sky-500/10 text-[var(--nv-text)] shadow-sm'
                    : 'border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-text-muted)] hover:border-[var(--nv-border-strong)] hover:text-[var(--nv-text)]'
                }`}
              >
                {connected && (
                  <span
                    className="absolute right-2 top-2 h-2 w-2 rounded-full bg-emerald-500"
                    title={t.syncModal.driveConnected}
                  />
                )}
                <CloudProviderIcon provider={providerId} className="h-5 w-5" />
                <span className="text-[11px] font-semibold leading-tight">
                  {t.syncModal.providerNames[providerId]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Provider Panel */}
        {activeProvider === 'supabase'
          ? renderSupabasePanel()
          : renderDrivePanel(activeProvider)}
      </div>
    </NativeModal>
  );
}

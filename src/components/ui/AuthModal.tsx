import React, { useEffect, useState } from 'react';
import {
  Check,
  Cloud,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  LogIn,
  LogOut,
  Save,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
} from 'lucide-react';
import {
  DEFAULT_ADMIN_EMAIL,
  DEFAULT_ADMIN_HANDLE,
  DEFAULT_ADMIN_ID,
  DEFAULT_ADMIN_PASSWORD,
} from '../../db/authService';
import { useI18n } from '../../i18n/translations';
import { useAuthStore } from '../../store/useAuthStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useSyncStore } from '../../store/useSyncStore';
import { canManageUserRoles } from '../../types/community';
import { NODE_COLOR_PALETTE } from '../../types/graph';
import { NativeModal } from './NativeModal';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onOpenSync?: () => void;
}

export function AuthModal({
  open,
  onClose,
  onOpenSync,
}: AuthModalProps): React.ReactElement {
  const t = useI18n();
  const user = useAuthStore((s) => s.user);
  const role = useAuthStore((s) => s.role);
  const directory = useAuthStore((s) => s.directory);
  const loading = useAuthStore((s) => s.loading);
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const setUserRole = useAuthStore((s) => s.setUserRole);
  const logout = useAuthStore((s) => s.logout);
  const config = useSyncStore((s) => s.config);

  const posts = useCommunityStore((s) => s.posts);
  const sentShares = useCommunityStore((s) => s.sentShares);
  const receivedShares = useCommunityStore((s) => s.receivedShares);

  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [avatarColor, setAvatarColor] = useState<string>(NODE_COLOR_PALETTE[0]);
  const [showPassword, setShowPassword] = useState(false);

  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editColor, setEditColor] = useState<string>(NODE_COLOR_PALETTE[0]);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const hasCloud = Boolean(config.url && config.anonKey);

  useEffect(() => {
    setErrMsg(null);
    setStatusMsg(null);
    if (user) {
      setEditName(user.displayName);
      setEditBio(user.bio ?? '');
      setEditColor(user.avatarColor);
    }
  }, [user, open, tab]);

  const mapAuthError = (err: unknown): string => {
    const code = err instanceof Error ? err.message : '';
    const lower = code.toLowerCase();
    switch (code) {
      case 'INVALID_EMAIL':
        return t.authModal.errInvalidEmail;
      case 'PASSWORD_TOO_SHORT':
        return t.authModal.errPasswordShort;
      case 'DISPLAY_NAME_REQUIRED':
        return t.authModal.errDisplayNameRequired;
      case 'HANDLE_TOO_SHORT':
        return t.authModal.errHandleShort;
      case 'EMAIL_EXISTS':
        return t.authModal.errEmailExists;
      case 'HANDLE_EXISTS':
        return t.authModal.errHandleExists;
      case 'INVALID_CREDENTIALS':
        return t.authModal.errInvalidCredentials;
      case 'UNAUTHORIZED_ROLE_CHANGE':
        return t.authModal.errUnauthorizedRole;
      case 'CANNOT_DEMOTE_PRIMARY_ADMIN':
        return t.authModal.errCannotDemotePrimary;
      case 'CANNOT_DEMOTE_SELF':
        return t.authModal.errCannotDemoteSelf;
      default:
        if (lower.includes('invalid login credentials')) return t.authModal.errInvalidCredentials;
        if (lower.includes('email not confirmed')) return t.authModal.errEmailNotConfirmed;
        if (lower.includes('already registered')) return t.authModal.errEmailExists;
        if (lower.includes('rate limit')) return t.authModal.errRateLimited;
        if (lower.includes('failed to fetch') || lower.includes('network')) return t.authModal.errNetwork;
        return code || t.authModal.errInvalidCredentials;
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);
    try {
      await login(identifier, password);
      setPassword('');
      onClose();
    } catch (err) {
      setErrMsg(mapAuthError(err));
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);
    if (password !== confirmPassword) {
      setErrMsg(t.authModal.errPasswordMismatch);
      return;
    }
    try {
      const res = await register({
        email,
        password,
        displayName,
        handle: handle || email.split('@')[0] || 'user',
        avatarColor,
      });
      setPassword('');
      setConfirmPassword('');
      if (res.confirmationRequired) {
        setStatusMsg(t.authModal.confirmEmailNotice);
      } else {
        onClose();
      }
    } catch (err) {
      setErrMsg(mapAuthError(err));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrMsg(null);
    setStatusMsg(null);
    try {
      await updateProfile({
        displayName: editName,
        bio: editBio,
        avatarColor: editColor,
      });
      setStatusMsg(t.authModal.profileSaved);
    } catch (err) {
      setErrMsg(mapAuthError(err));
    }
  };

  const myPostsCount = user ? posts.filter((p) => p.authorId === user.id).length : 0;

  return (
    <NativeModal
      open={open}
      onClose={onClose}
      title={user ? t.authModal.titleProfile : t.authModal.titleSignedOut}
    >
      <div className="space-y-4">
        {/* Auth Backend Mode Banner */}
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] px-3.5 py-2.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nv-text)]">
              {hasCloud ? (
                <Cloud className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
              ) : (
                <HardDrive className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              )}
              <span>{hasCloud ? t.authModal.modeCloudBadge : t.authModal.modeLocalBadge}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--nv-text-muted)]">
              {hasCloud ? t.authModal.modeCloudDesc : t.authModal.modeLocalDesc}
            </p>
          </div>

          {!hasCloud && onOpenSync && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSync();
              }}
              className="shrink-0 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--nv-accent)] transition hover:bg-[var(--nv-hover)]"
            >
              {t.authModal.openSyncConfigBtn}
            </button>
          )}
        </div>

        {statusMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errMsg && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
          >
            {errMsg}
          </div>
        )}

        {!user ? (
          <>
            {/* Guest role notice */}
            <div className="rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nv-text)]">
                  <UserIcon className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" aria-hidden="true" />
                  <span>{t.authModal.guestModeTitle}</span>
                </div>
                <span className="rounded-full border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--nv-text-muted)]">
                  {role}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--nv-text-muted)]">
                {t.authModal.guestModeDesc}
              </p>
            </div>

            <div className="grid grid-cols-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-1">
              <button
                type="button"
                aria-pressed={tab === 'login'}
                onClick={() => setTab('login')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  tab === 'login'
                    ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                    : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                {t.authModal.tabLogin}
              </button>
              <button
                type="button"
                aria-pressed={tab === 'register'}
                onClick={() => setTab('register')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  tab === 'register'
                    ? 'bg-[var(--nv-surface)] text-[var(--nv-emerald)] shadow-sm'
                    : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                {t.authModal.tabRegister}
              </button>
            </div>

            {tab === 'login' ? (
              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                    {t.authModal.identifierLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={t.authModal.identifierPlaceholder}
                    className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                    {t.authModal.passwordLabel}
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.authModal.passwordPlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] py-2 pl-3 pr-9 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
                    >
                      {showPassword ? (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50"
                >
                  <LogIn className="h-4 w-4" aria-hidden="true" />
                  {t.authModal.loginBtn}
                </button>

                {!hasCloud && (
                  <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--nv-text)]">
                          <KeyRound className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                          <span>{t.authModal.presetAdminTitle}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--nv-text-muted)]">
                          {t.authModal.presetAdminDesc}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[var(--nv-text)]">
                          <span>@{DEFAULT_ADMIN_HANDLE}</span>
                          <span className="text-[var(--nv-text-muted)]">({DEFAULT_ADMIN_EMAIL})</span>
                          <span>
                            PW: <strong>{DEFAULT_ADMIN_PASSWORD}</strong>
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setIdentifier(`@${DEFAULT_ADMIN_HANDLE}`);
                          setPassword(DEFAULT_ADMIN_PASSWORD);
                        }}
                        className="shrink-0 rounded-xl border border-indigo-500/40 bg-[var(--nv-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-indigo-500 transition hover:bg-[var(--nv-hover)]"
                      >
                        {t.authModal.presetAdminFillBtn}
                      </button>
                    </div>
                  </div>
                )}
              </form>
            ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                      {t.authModal.displayNameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={t.authModal.displayNamePlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                      {t.authModal.handleLabel}
                    </label>
                    <input
                      type="text"
                      value={handle}
                      onChange={(e) => setHandle(e.target.value)}
                      placeholder={t.authModal.handlePlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 font-mono text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                    {t.authModal.emailLabel}
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t.authModal.emailPlaceholder}
                    className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                      {t.authModal.passwordLabel}
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t.authModal.passwordPlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                      {t.authModal.confirmPasswordLabel}
                    </label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t.authModal.confirmPasswordPlaceholder}
                      className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
                    {t.authModal.avatarColorLabel}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {NODE_COLOR_PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setAvatarColor(c)}
                        style={{ backgroundColor: c }}
                        aria-label={c}
                        className={`h-6 w-6 rounded-full transition ${
                          avatarColor === c
                            ? 'scale-110 ring-2 ring-[var(--nv-text)] ring-offset-2 ring-offset-[var(--nv-surface)]'
                            : 'opacity-80 hover:opacity-100'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-emerald-600 disabled:opacity-50"
                >
                  <UserPlus className="h-4 w-4" aria-hidden="true" />
                  {t.authModal.registerBtn}
                </button>
              </form>
            )}
          </>
        ) : (
          <div className="space-y-4">
            {/* Profile summary card */}
            <div className="flex items-center gap-3 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5">
              <div
                style={{ backgroundColor: user.avatarColor }}
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-base font-bold text-white shadow-sm"
              >
                {user.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-sm font-bold text-[var(--nv-text)]">
                    {user.displayName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      user.role === 'admin'
                        ? 'bg-indigo-500/15 text-indigo-500'
                        : 'border border-[var(--nv-border)] bg-[var(--nv-surface)] text-[var(--nv-accent)]'
                    }`}
                  >
                    {user.role === 'admin' ? (
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <UserIcon className="h-3 w-3" aria-hidden="true" />
                    )}
                    {t.authModal.roles[user.role]}
                  </span>
                </div>
                <div className="truncate font-mono text-xs text-[var(--nv-accent)]">
                  @{user.handle}
                </div>
                <div className="truncate text-[11px] text-[var(--nv-text-muted)]">
                  {user.email}
                </div>
              </div>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-center">
                <div className="font-mono-heading text-base font-bold text-[var(--nv-text)]">
                  {myPostsCount}
                </div>
                <div className="text-[10px] text-[var(--nv-text-muted)]">
                  {t.authModal.postsStat}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-center">
                <div className="font-mono-heading text-base font-bold text-[var(--nv-emerald)]">
                  {receivedShares.length}
                </div>
                <div className="text-[10px] text-[var(--nv-text-muted)]">
                  {t.authModal.receivedStat}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-center">
                <div className="font-mono-heading text-base font-bold text-[var(--nv-accent)]">
                  {sentShares.length}
                </div>
                <div className="text-[10px] text-[var(--nv-text-muted)]">
                  {t.authModal.sentStat}
                </div>
              </div>
            </div>

            {/* Edit profile */}
            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                  {t.authModal.displayNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--nv-text-muted)]">
                  {t.authModal.bioLabel}
                </label>
                <textarea
                  rows={2}
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value)}
                  placeholder={t.authModal.bioPlaceholder}
                  className="w-full resize-none rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-3 py-2 text-xs text-[var(--nv-text)] focus:border-[var(--nv-accent)] focus:outline-none"
                />
              </div>
              <div>
                <span className="mb-1.5 block text-xs font-medium text-[var(--nv-text-muted)]">
                  {t.authModal.avatarColorLabel}
                </span>
                <div className="flex flex-wrap gap-2">
                  {NODE_COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setEditColor(c)}
                      style={{ backgroundColor: c }}
                      aria-label={c}
                      className={`h-6 w-6 rounded-full transition ${
                        editColor === c
                          ? 'scale-110 ring-2 ring-[var(--nv-text)] ring-offset-2 ring-offset-[var(--nv-surface)]'
                          : 'opacity-80 hover:opacity-100'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-500 transition hover:bg-rose-500/20"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.authModal.signOutBtn}
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-600 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.authModal.saveProfileBtn}
                </button>
              </div>
            </form>

            {canManageUserRoles(user) && (
              <div className="space-y-2.5 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-muted)] p-3.5">
                <div>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--nv-text)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                    <span>{t.authModal.adminRolePanelTitle}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[var(--nv-text-muted)]">
                    {t.authModal.adminRolePanelDesc}
                  </p>
                </div>

                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                  {directory.map((acct) => {
                    const isPrimaryAdmin = acct.id === DEFAULT_ADMIN_ID;
                    const isSelf = acct.id === user.id;
                    const nextRole = acct.role === 'admin' ? 'user' : 'admin';
                    return (
                      <div
                        key={acct.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[var(--nv-border)] bg-[var(--nv-surface)] px-2.5 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            style={{ backgroundColor: acct.avatarColor }}
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                          >
                            {acct.displayName.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-[var(--nv-text)]">
                                {acct.displayName}
                              </span>
                              <span
                                className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                  acct.role === 'admin'
                                    ? 'bg-indigo-500/15 text-indigo-500'
                                    : 'bg-[var(--nv-muted)] text-[var(--nv-text-muted)]'
                                }`}
                              >
                                {acct.role}
                              </span>
                            </div>
                            <div className="truncate font-mono text-[10px] text-[var(--nv-text-subtle)]">
                              @{acct.handle}
                            </div>
                          </div>
                        </div>

                        {isPrimaryAdmin ? (
                          <span className="shrink-0 rounded-lg border border-[var(--nv-border)] px-2 py-1 text-[10px] font-medium text-[var(--nv-text-muted)]">
                            {t.authModal.primaryAdminLabel}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={loading || (isSelf && nextRole !== 'admin')}
                            onClick={() => {
                              setErrMsg(null);
                              setStatusMsg(null);
                              void setUserRole(acct.id, nextRole).catch((err) => {
                                setErrMsg(mapAuthError(err));
                              });
                            }}
                            className="shrink-0 rounded-lg border border-[var(--nv-border)] bg-[var(--nv-muted)] px-2 py-1 text-[10px] font-semibold text-[var(--nv-text)] transition hover:border-[var(--nv-accent)] hover:text-[var(--nv-accent)] disabled:opacity-45"
                          >
                            {nextRole === 'admin'
                              ? t.authModal.promoteAdminBtn
                              : t.authModal.demoteUserBtn}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </NativeModal>
  );
}

import React, { useState } from 'react';
import { Cloud, CloudOff, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useSyncStore } from '../../store/useSyncStore';
import { NativeModal } from './NativeModal';

export function SyncModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}): React.ReactElement {
  const isOnline = useSyncStore((s) => s.isOnline);
  const syncState = useSyncStore((s) => s.syncState);
  const userEmail = useSyncStore((s) => s.userEmail);
  const lastSyncedAt = useSyncStore((s) => s.lastSyncedAt);
  const lastError = useSyncStore((s) => s.lastError);
  const lastSummary = useSyncStore((s) => s.lastSummary);
  const config = useSyncStore((s) => s.config);
  const updateConfig = useSyncStore((s) => s.updateConfig);
  const signIn = useSyncStore((s) => s.signIn);
  const signUp = useSyncStore((s) => s.signUp);
  const signOut = useSyncStore((s) => s.signOut);
  const syncNow = useSyncStore((s) => s.syncNow);

  const [url, setUrl] = useState(config.url);
  const [anonKey, setAnonKey] = useState(config.anonKey);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [localMsg, setLocalMsg] = useState<string | null>(null);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateConfig({ url, anonKey });
    setLocalMsg('Đã lưu cấu hình Supabase cục bộ.');
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalMsg(null);
    try {
      if (authMode === 'login') {
        await signIn(email, password);
      } else {
        await signUp(email, password);
      }
    } catch (err) {
      setLocalMsg(err instanceof Error ? err.message : 'Lỗi xác thực.');
    }
  };

  return (
    <NativeModal open={open} onClose={onClose} title="Đồng bộ Cloud (Supabase Realtime)">
      <div className="space-y-4">
        {/* Status Banner */}
        <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-xs">
          <div className="flex items-center gap-2.5">
            {isOnline ? (
              <Cloud className="h-5 w-5 text-emerald-400" aria-hidden="true" />
            ) : (
              <CloudOff className="h-5 w-5 text-amber-400" aria-hidden="true" />
            )}
            <div>
              <div className="font-semibold text-slate-100">
                {!isOnline
                  ? 'Đang Offline (Local-first IndexedDB)'
                  : userEmail
                    ? `Đã kết nối: ${userEmail}`
                    : 'Chế độ Local-first (Chưa đăng nhập Cloud)'}
              </div>
              <div className="text-slate-400">
                {lastSyncedAt
                  ? `Đồng bộ gần nhất: ${new Date(lastSyncedAt).toLocaleTimeString('vi-VN')}`
                  : 'Mọi thay đổi được lưu ngay vào IndexedDB với độ trễ bằng 0.'}
              </div>
            </div>
          </div>

          {userEmail && (
            <button
              type="button"
              onClick={() => void syncNow()}
              disabled={syncState === 'syncing' || !isOnline}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-40"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${syncState === 'syncing' ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Đồng bộ
            </button>
          )}
        </div>

        {(lastError || localMsg || lastSummary) && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs ${
              lastError
                ? 'border border-rose-500/40 bg-rose-950/50 text-rose-200'
                : 'border border-slate-700 bg-slate-900 text-slate-200'
            }`}
          >
            {lastError || localMsg || lastSummary}
          </div>
        )}

        {/* Supabase Project Config */}
        <form
          onSubmit={handleSaveConfig}
          className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <ShieldCheck className="h-4 w-4 text-sky-400" aria-hidden="true" />
            1. Cấu hình Supabase Project
          </div>
          <div>
            <label htmlFor="sb-url" className="mb-1 block text-xs text-slate-400">
              Supabase URL
            </label>
            <input
              id="sb-url"
              type="url"
              value={url}
              placeholder="https://xyzcompany.supabase.co"
              onChange={(e) => setUrl(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="sb-key" className="mb-1 block text-xs text-slate-400">
              Supabase Anon Key
            </label>
            <input
              id="sb-key"
              type="password"
              value={anonKey}
              placeholder="eyJhbGciOi..."
              onChange={(e) => setAnonKey(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-slate-400">
              Chạy file <code className="text-sky-300">supabase/schema.sql</code> trên project của bạn.
            </span>
            <button
              type="submit"
              className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700"
            >
              Lưu cấu hình
            </button>
          </div>
        </form>

        {/* Auth Section */}
        {userEmail ? (
          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-xs">
            <div>
              <div className="font-medium text-slate-200">Tài khoản đang đồng bộ</div>
              <div className="text-slate-400">{userEmail} · Last-Write-Wins (updatedAt)</div>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Đăng xuất
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleAuthSubmit}
            className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                2. Tài khoản đồng bộ
              </span>
              <div className="inline-flex rounded-lg border border-slate-700 bg-slate-950 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`rounded-md px-2.5 py-0.5 ${
                    authMode === 'login' ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('signup')}
                  className={`rounded-md px-2.5 py-0.5 ${
                    authMode === 'signup' ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  Đăng ký
                </button>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email"
                aria-label="Email"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu (>= 6 ký tự)"
                aria-label="Mật khẩu"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-xl bg-sky-500 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              {authMode === 'login' ? 'Đăng nhập & Đồng bộ ngay' : 'Tạo tài khoản mới'}
            </button>
          </form>
        )}
      </div>
    </NativeModal>
  );
}

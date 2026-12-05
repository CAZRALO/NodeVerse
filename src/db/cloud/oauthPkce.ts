import type { DriveProviderId } from '../../types/cloud';

const OAUTH_PENDING_KEY = 'nodeverse_oauth_pending';
const OAUTH_MSG_TYPE = 'nodeverse-oauth-callback';

export interface PendingOAuthSession {
  provider: DriveProviderId;
  state: string;
  codeVerifier: string;
  clientId: string;
  redirectUri: string;
  endpointUrl?: string;
  createdAt: number;
}

export interface OAuthCallbackPayload {
  provider: DriveProviderId;
  state: string;
  code?: string;
  accessToken?: string;
  expiresIn?: number;
  error?: string;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generateCodeVerifier(length = 64): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes).slice(0, length);
}

export async function generateCodeChallenge(verifier: string): Promise<string> {
  const encoded = new TextEncoder().encode(verifier);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toBase64Url(new Uint8Array(digest));
}

export function generateOAuthState(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return toBase64Url(bytes);
}

export function isNativeWebView(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as Record<string, unknown>;
  return Boolean(win.__TAURI_INTERNALS__ || win.Capacitor);
}

export function getOAuthRedirectUri(): string {
  if (typeof window === 'undefined') return 'http://localhost:5173/';
  return `${window.location.origin}${window.location.pathname}`;
}

export function savePendingOAuthSession(session: PendingOAuthSession): void {
  const payload = JSON.stringify(session);
  try {
    sessionStorage.setItem(OAUTH_PENDING_KEY, payload);
  } catch {
    // ignore storage errors
  }
  try {
    localStorage.setItem(OAUTH_PENDING_KEY, payload);
  } catch {
    // ignore storage errors
  }
}

export function readPendingOAuthSession(): PendingOAuthSession | null {
  try {
    const raw = sessionStorage.getItem(OAUTH_PENDING_KEY) ?? localStorage.getItem(OAUTH_PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingOAuthSession>;
    if (!parsed.provider || !parsed.state || !parsed.codeVerifier || !parsed.clientId) {
      return null;
    }
    return parsed as PendingOAuthSession;
  } catch {
    return null;
  }
}

export function clearPendingOAuthSession(): void {
  try {
    sessionStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    // ignore
  }
  try {
    localStorage.removeItem(OAUTH_PENDING_KEY);
  } catch {
    // ignore
  }
}

/**
 * Inspects URL query/hash for an OAuth callback.
 * If running inside a popup window, posts the result back to window.opener and closes itself.
 */
export function handleOAuthRedirectCallbackIfPresent(): {
  callback: OAuthCallbackPayload | null;
  pending: PendingOAuthSession | null;
} {
  if (typeof window === 'undefined') return { callback: null, pending: null };

  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const code = searchParams.get('code') ?? undefined;
  const accessToken = hashParams.get('access_token') ?? undefined;
  const expiresInRaw = hashParams.get('expires_in');
  const state = searchParams.get('state') ?? hashParams.get('state') ?? '';
  const error =
    searchParams.get('error_description') ??
    searchParams.get('error') ??
    hashParams.get('error_description') ??
    hashParams.get('error') ??
    undefined;

  if (!code && !accessToken && !error) {
    return { callback: null, pending: null };
  }

  const pending = readPendingOAuthSession();

  // If this window was opened as an OAuth popup, relay to parent and close
  if (window.opener && window.opener !== window) {
    try {
      window.opener.postMessage(
        {
          type: OAUTH_MSG_TYPE,
          payload: {
            provider: pending?.provider,
            state,
            code,
            accessToken,
            expiresIn: expiresInRaw ? Number(expiresInRaw) : undefined,
            error,
          },
        },
        window.location.origin,
      );
    } catch {
      // ignore cross-origin postMessage failure
    }
    window.close();
    return { callback: null, pending: null };
  }

  // Clean URL bar so tokens/codes never stay in browser history
  window.history.replaceState({}, document.title, getOAuthRedirectUri());

  if (!pending || !state || pending.state !== state) {
    clearPendingOAuthSession();
    return { callback: null, pending: null };
  }

  clearPendingOAuthSession();

  return {
    callback: {
      provider: pending.provider,
      state,
      code,
      accessToken,
      expiresIn: expiresInRaw ? Number(expiresInRaw) : undefined,
      error,
    },
    pending,
  };
}

export function openOAuthPopup(
  authUrl: string,
  expectedState: string,
  provider: DriveProviderId,
): Promise<OAuthCallbackPayload> {
  return new Promise((resolve, reject) => {
    const width = 520;
    const height = 660;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

    const popup = window.open(
      authUrl,
      `nodeverse-oauth-${provider}`,
      `width=${width},height=${height},left=${left},top=${top},menubar=no,toolbar=no,status=no`,
    );

    if (!popup) {
      if (isNativeWebView()) {
        // Native WebViews (Tauri / Capacitor) block window.open popups: fall back to full-page redirect
        window.location.assign(authUrl);
        return;
      }
      reject(
        new Error(
          'Trình duyệt đã chặn cửa sổ đăng nhập OAuth. Vui lòng cho phép popup hoặc sử dụng chế độ Access Token trực tiếp.',
        ),
      );
      return;
    }

    let settled = false;
    const cleanup = () => {
      window.removeEventListener('message', onMessage);
      clearInterval(closeTimer);
      clearTimeout(timeoutTimer);
    };

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      const msg = event.data as { type?: string; payload?: OAuthCallbackPayload } | null;
      if (!msg || msg.type !== OAUTH_MSG_TYPE || !msg.payload) return;
      if (msg.payload.state !== expectedState) return;

      settled = true;
      cleanup();
      if (msg.payload.error) {
        reject(new Error(msg.payload.error));
      } else {
        resolve({ ...msg.payload, provider });
      }
    };

    const closeTimer = setInterval(() => {
      if (popup.closed && !settled) {
        settled = true;
        cleanup();
        reject(new Error('Đã hủy cửa sổ đăng nhập OAuth.'));
      }
    }, 350);

    const timeoutTimer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        try {
          popup.close();
        } catch {
          // ignore
        }
        reject(new Error('Hết thời gian chờ đăng nhập OAuth.'));
      }
    }, 180_000);

    window.addEventListener('message', onMessage);
  });
}

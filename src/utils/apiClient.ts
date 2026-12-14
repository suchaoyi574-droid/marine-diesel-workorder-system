import type {
  AppDataState,
  AuthSessionInfo,
  DbStatusInfo,
  LocalSnapshotRecord,
  LoginAuditLog,
  Personnel,
  UserAccountMeta,
} from '../types';

export function isStaticOfflineMode(): boolean {
  if (typeof window === 'undefined') return true;
  if (import.meta.env?.VITE_STATIC_DEMO === 'true') return true;
  if (window.location.protocol === 'file:') return true;
  if (window.location.hostname.endsWith('.github.io')) return true;
  return false;
}

function canUseBackendApi(): boolean {
  if (isStaticOfflineMode()) return false;
  return (
    window.location.protocol === 'http:' ||
    window.location.protocol === 'https:'
  );
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 2200
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export interface BackendBootstrapResult {
  connected: boolean;
  state?: AppDataState;
  snapshots?: LocalSnapshotRecord[];
  loginLogs?: LoginAuditLog[];
  accountsMeta?: UserAccountMeta[];
  dbStats?: DbStatusInfo;
}

export async function fetchBackendBootstrap(): Promise<BackendBootstrapResult> {
  if (!canUseBackendApi()) return { connected: false };
  try {
    const res = await fetchWithTimeout('/api/state', { method: 'GET' }, 1800);
    if (!res.ok) return { connected: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { connected: false };
    const data = await res.json();
    if (!data?.state || !Array.isArray(data.state.engines)) {
      return { connected: false };
    }
    return {
      connected: true,
      state: data.state,
      snapshots: Array.isArray(data.snapshots) ? data.snapshots : [],
      loginLogs: Array.isArray(data.loginLogs) ? data.loginLogs : [],
      accountsMeta: Array.isArray(data.accountsMeta) ? data.accountsMeta : [],
      dbStats: data.dbStats,
    };
  } catch {
    return { connected: false };
  }
}

export async function apiLogin(
  username: string,
  password: string,
  rememberMe: boolean
): Promise<{
  reachable: boolean;
  ok: boolean;
  message?: string;
  user?: Personnel;
  session?: AuthSessionInfo;
  state?: AppDataState;
  snapshots?: LocalSnapshotRecord[];
  loginLogs?: LoginAuditLog[];
  accountsMeta?: UserAccountMeta[];
  dbStats?: DbStatusInfo;
}> {
  if (!canUseBackendApi()) return { reachable: false, ok: false };
  try {
    const res = await fetchWithTimeout(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, rememberMe }),
      },
      3000
    );
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { reachable: false, ok: false };
    }
    const data = await res.json();
    return { reachable: true, ...data };
  } catch {
    return { reachable: false, ok: false };
  }
}

export async function apiValidateSession(token: string): Promise<{
  reachable: boolean;
  authenticated: boolean;
  user?: Personnel;
  session?: AuthSessionInfo;
  loginLogs?: LoginAuditLog[];
  accountsMeta?: UserAccountMeta[];
  dbStats?: DbStatusInfo;
}> {
  if (!canUseBackendApi() || !token) {
    return { reachable: false, authenticated: false };
  }
  try {
    const res = await fetchWithTimeout(
      '/api/auth/me',
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      },
      2000
    );
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { reachable: false, authenticated: false };
    }
    const data = await res.json();
    return { reachable: true, authenticated: Boolean(data.authenticated), ...data };
  } catch {
    return { reachable: false, authenticated: false };
  }
}

export async function apiLogout(token: string): Promise<{
  loginLogs?: LoginAuditLog[];
  dbStats?: DbStatusInfo;
} | null> {
  if (!canUseBackendApi() || !token) return null;
  try {
    const res = await fetchWithTimeout(
      '/api/auth/logout',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      },
      2500
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function apiChangePassword(
  token: string,
  oldPassword: string,
  newPassword: string
): Promise<{
  reachable: boolean;
  ok: boolean;
  message: string;
  loginLogs?: LoginAuditLog[];
}> {
  if (!canUseBackendApi() || !token) {
    return { reachable: false, ok: false, message: '' };
  }
  try {
    const res = await fetchWithTimeout(
      '/api/auth/change-password',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ oldPassword, newPassword }),
      },
      3000
    );
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { reachable: false, ok: false, message: '' };
    }
    const data = await res.json();
    return { reachable: true, ...data };
  } catch {
    return { reachable: false, ok: false, message: '' };
  }
}

export async function apiAdminResetPassword(
  token: string,
  targetUserId: string
): Promise<{
  reachable: boolean;
  ok: boolean;
  message: string;
  loginLogs?: LoginAuditLog[];
  accountsMeta?: UserAccountMeta[];
}> {
  if (!canUseBackendApi() || !token) {
    return { reachable: false, ok: false, message: '' };
  }
  try {
    const res = await fetchWithTimeout(
      '/api/auth/admin/reset-password',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUserId }),
      },
      3000
    );
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { reachable: false, ok: false, message: '' };
    }
    const data = await res.json();
    return { reachable: true, ...data };
  } catch {
    return { reachable: false, ok: false, message: '' };
  }
}

export interface BackendSyncResult {
  ok: boolean;
  conflict?: boolean;
  merged?: boolean;
  message?: string;
  lastModifiedAt?: string;
  state?: AppDataState;
  serverState?: AppDataState;
  dbStats?: DbStatusInfo;
}

export async function syncStateToBackend(
  state: AppDataState,
  clientId?: string,
  baseLastModifiedAt?: string
): Promise<BackendSyncResult | null> {
  if (!canUseBackendApi()) return null;
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (clientId) headers['X-Client-Id'] = clientId;
    if (baseLastModifiedAt) headers['X-Base-Version'] = baseLastModifiedAt;
    const res = await fetchWithTimeout(
      '/api/state',
      {
        method: 'PUT',
        headers,
        body: JSON.stringify(state),
      },
      4000
    );
    if (res.status === 409) {
      const data = await res.json();
      return {
        ok: false,
        conflict: true,
        message: data?.message,
        serverState: data?.serverState,
        dbStats: data?.dbStats,
      };
    }
    if (!res.ok) return null;
    const data = await res.json();
    return {
      ok: true,
      merged: Boolean(data?.merged),
      lastModifiedAt: data?.lastModifiedAt,
      state: data?.state,
      dbStats: data?.dbStats,
    };
  } catch {
    return null;
  }
}

export function subscribeBackendEvents(
  onStateUpdated: (payload: { clientId?: string; lastModifiedAt?: string }) => void
): () => void {
  if (!canUseBackendApi() || typeof EventSource === 'undefined') {
    return () => {};
  }
  try {
    const es = new EventSource('/api/events');
    const handler = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(ev.data || '{}');
        onStateUpdated(data);
      } catch {
        onStateUpdated({});
      }
    };
    es.addEventListener('state_updated', handler as EventListener);
    return () => {
      es.removeEventListener('state_updated', handler as EventListener);
      es.close();
    };
  } catch {
    return () => {};
  }
}

export async function saveSnapshotToBackend(
  record: LocalSnapshotRecord
): Promise<DbStatusInfo | null> {
  if (!canUseBackendApi()) return null;
  try {
    const res = await fetchWithTimeout(
      '/api/snapshots',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(record),
      },
      4000
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.dbStats || null;
  } catch {
    return null;
  }
}

export async function deleteSnapshotFromBackend(
  id: string
): Promise<DbStatusInfo | null> {
  if (!canUseBackendApi()) return null;
  try {
    const res = await fetchWithTimeout(
      `/api/snapshots/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      3000
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.dbStats || null;
  } catch {
    return null;
  }
}

export async function fetchDbTablePreview(
  tableName: string,
  limit = 50
): Promise<{
  table: string;
  count: number;
  rows: Record<string, unknown>[];
} | null> {
  if (!canUseBackendApi()) return null;
  try {
    const res = await fetchWithTimeout(
      `/api/db/table/${encodeURIComponent(tableName)}?limit=${limit}`,
      { method: 'GET' },
      3000
    );
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

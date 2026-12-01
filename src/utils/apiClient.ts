import type {
  AppDataState,
  DbStatusInfo,
  LocalSnapshotRecord,
} from '../types';

function canUseBackendApi(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.protocol === 'http:' ||
    window.location.protocol === 'https:'
  );
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = 2000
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
      dbStats: data.dbStats,
    };
  } catch {
    return { connected: false };
  }
}

export async function syncStateToBackend(
  state: AppDataState
): Promise<DbStatusInfo | null> {
  if (!canUseBackendApi()) return null;
  try {
    const res = await fetchWithTimeout(
      '/api/state',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(state),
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
): Promise<{ table: string; count: number; rows: Record<string, unknown>[] } | null> {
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

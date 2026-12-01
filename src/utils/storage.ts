import {
  SEED_COMPONENTS,
  SEED_ENGINES,
  SEED_FAULTS,
  SEED_PERSONNEL,
  SEED_SPARE_CATALOG,
  SEED_SYSTEMS,
  SEED_WORK_ORDERS,
} from '../data/seedData';
import type {
  AppDataState,
  LocalSnapshotRecord,
  SystemBackupPayload,
} from '../types';
import { formatTimestamp } from './stateMachine';

export const APP_STORAGE_KEY = 'marine_diesel_woms_state_v2';
export const SNAPSHOTS_STORAGE_KEY = 'marine_diesel_woms_snapshots_v2';
export const SCHEMA_VERSION = '2.0.0';

function deepClone<T>(val: T): T {
  return JSON.parse(JSON.stringify(val)) as T;
}

export function createSeedAppState(): AppDataState {
  return {
    schemaVersion: SCHEMA_VERSION,
    currentUserId: SEED_PERSONNEL[0].id,
    engines: deepClone(SEED_ENGINES),
    systems: deepClone(SEED_SYSTEMS),
    components: deepClone(SEED_COMPONENTS),
    spareCatalog: deepClone(SEED_SPARE_CATALOG),
    faults: deepClone(SEED_FAULTS),
    personnel: deepClone(SEED_PERSONNEL),
    workOrders: deepClone(SEED_WORK_ORDERS),
    lastModifiedAt: formatTimestamp(),
  };
}

export function loadPersistedState(): AppDataState {
  try {
    const raw = window.localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) {
      const initial = createSeedAppState();
      savePersistedState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    if (
      !parsed ||
      !Array.isArray(parsed.engines) ||
      !Array.isArray(parsed.systems) ||
      !Array.isArray(parsed.components) ||
      !Array.isArray(parsed.faults) ||
      !Array.isArray(parsed.personnel) ||
      !Array.isArray(parsed.workOrders)
    ) {
      const fallback = createSeedAppState();
      savePersistedState(fallback);
      return fallback;
    }

    const validUser = parsed.personnel.find(
      (p) => p.id === parsed.currentUserId
    );
    return {
      schemaVersion: parsed.schemaVersion || SCHEMA_VERSION,
      currentUserId:
        validUser?.id || parsed.personnel[0]?.id || SEED_PERSONNEL[0].id,
      engines: parsed.engines,
      systems: parsed.systems,
      components: parsed.components,
      spareCatalog: Array.isArray(parsed.spareCatalog)
        ? parsed.spareCatalog
        : deepClone(SEED_SPARE_CATALOG),
      faults: parsed.faults,
      personnel:
        parsed.personnel.length > 0
          ? parsed.personnel
          : deepClone(SEED_PERSONNEL),
      workOrders: parsed.workOrders,
      lastModifiedAt: parsed.lastModifiedAt || formatTimestamp(),
    };
  } catch {
    return createSeedAppState();
  }
}

export function savePersistedState(state: AppDataState): boolean {
  try {
    window.localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function buildBackupPayload(
  state: AppDataState,
  label?: string
): SystemBackupPayload {
  return {
    schemaVersion: SCHEMA_VERSION,
    systemName: '船用柴油机维修工单管理系统',
    exportedAt: formatTimestamp(),
    label,
    engines: state.engines,
    systems: state.systems,
    components: state.components,
    spareCatalog: state.spareCatalog,
    faults: state.faults,
    personnel: state.personnel,
    workOrders: state.workOrders,
  };
}

export function loadLocalSnapshots(): LocalSnapshotRecord[] {
  try {
    const raw = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalSnapshots(records: LocalSnapshotRecord[]): boolean {
  try {
    window.localStorage.setItem(
      SNAPSHOTS_STORAGE_KEY,
      JSON.stringify(records.slice(0, 10))
    );
    return true;
  } catch {
    return false;
  }
}

export function getStorageUsageBytes(): {
  stateBytes: number;
  snapshotsBytes: number;
  totalKB: number;
} {
  try {
    const s1 = window.localStorage.getItem(APP_STORAGE_KEY) || '';
    const s2 = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY) || '';
    const stateBytes = new Blob([s1]).size;
    const snapshotsBytes = new Blob([s2]).size;
    return {
      stateBytes,
      snapshotsBytes,
      totalKB: Number(((stateBytes + snapshotsBytes) / 1024).toFixed(1)),
    };
  } catch {
    return { stateBytes: 0, snapshotsBytes: 0, totalKB: 0 };
  }
}

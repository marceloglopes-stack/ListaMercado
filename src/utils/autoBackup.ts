import { APP_VERSION } from '../config/appInfo';
import type {
  AutoBackupReason,
  AutoBackupSnapshot,
  BackupPayload,
  BackupSectionKey,
} from '../types';

const MAX_SNAPSHOTS = 5;
const MAX_UPDATE_SNAPSHOTS = 2;
const AUTO_DEDUPE_WINDOW_MS = 30_000;

export function getAutoBackupStorageKey(isInstalled: boolean): string {
  return isInstalled
    ? 'mercado_em_dia_auto_backups_installed_v1'
    : 'mercado_em_dia_auto_backups_demo_v1';
}

export function getAutoBackupEnabledKey(isInstalled: boolean): string {
  return isInstalled
    ? 'mercado_em_dia_auto_backup_enabled_installed_v1'
    : 'mercado_em_dia_auto_backup_enabled_demo_v1';
}

export function isAutoBackupEnabled(isInstalled: boolean): boolean {
  try {
    const raw = localStorage.getItem(getAutoBackupEnabledKey(isInstalled));
    if (raw === null) return true; // Enabled by default for version-upgrade safety
    return raw === 'true';
  } catch {
    return true;
  }
}

export function setAutoBackupEnabled(isInstalled: boolean, enabled: boolean): void {
  try {
    localStorage.setItem(getAutoBackupEnabledKey(isInstalled), enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function computePayloadCounts(payload: BackupPayload): {
  counts: Record<BackupSectionKey, number>;
  totalRecords: number;
} {
  const counts: Record<BackupSectionKey, number> = {
    categories: payload.data.categories?.length ?? 0,
    units: payload.data.units?.length ?? 0,
    payments: payload.data.payments?.length ?? 0,
    products: payload.data.products?.length ?? 0,
    lists: payload.data.lists?.length ?? 0,
    purchases: payload.data.purchases?.length ?? 0,
  };
  const totalRecords = Object.values(counts).reduce((sum, n) => sum + n, 0);
  return { counts, totalRecords };
}

export function loadAutoBackupSnapshots(isInstalled: boolean): AutoBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(getAutoBackupStorageKey(isInstalled));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is AutoBackupSnapshot =>
        item &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.createdAt === 'string' &&
        item.payload &&
        typeof item.payload === 'object'
    );
  } catch {
    return [];
  }
}

function pruneSnapshots(snapshots: AutoBackupSnapshot[]): AutoBackupSnapshot[] {
  const sorted = [...snapshots].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Reserve up to MAX_UPDATE_SNAPSHOTS slots for pre-update snapshots so version history survives
  const kept: AutoBackupSnapshot[] = [];
  let updateCount = 0;

  for (const snap of sorted) {
    if (kept.length >= MAX_SNAPSHOTS) break;
    if (snap.reason === 'update') {
      if (updateCount < MAX_UPDATE_SNAPSHOTS) {
        kept.push(snap);
        updateCount += 1;
      }
    }
  }

  for (const snap of sorted) {
    if (kept.length >= MAX_SNAPSHOTS) break;
    if (!kept.some((k) => k.id === snap.id)) {
      kept.push(snap);
    }
  }

  return kept.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

function persistSnapshots(isInstalled: boolean, snapshots: AutoBackupSnapshot[]): boolean {
  const key = getAutoBackupStorageKey(isInstalled);
  const next = [...snapshots];
  while (next.length > 0) {
    try {
      localStorage.setItem(key, JSON.stringify(next));
      return true;
    } catch {
      // Storage quota tight: drop the oldest non-update snapshot (or oldest overall) and retry
      const nonUpdateIdx = [...next]
        .map((s, i) => ({ s, i }))
        .reverse()
        .find(({ s }) => s.reason !== 'update')?.i;
      const dropIdx = nonUpdateIdx !== undefined ? nonUpdateIdx : next.length - 1;
      next.splice(dropIdx, 1);
    }
  }
  try {
    localStorage.setItem(key, '[]');
  } catch {
    // Ignore
  }
  return false;
}

export function saveAutoBackupSnapshot(
  isInstalled: boolean,
  payload: BackupPayload,
  reason: AutoBackupReason,
  options?: { previousVersion?: string }
): { snapshots: AutoBackupSnapshot[]; saved: AutoBackupSnapshot | null } {
  const existing = loadAutoBackupSnapshots(isInstalled);
  const { counts, totalRecords } = computePayloadCounts(payload);

  // Skip empty automatic/update snapshots to avoid cluttering history
  if ((reason === 'auto' || reason === 'update') && totalRecords === 0) {
    return { snapshots: existing, saved: null };
  }

  const now = new Date();
  const dataJson = JSON.stringify(payload.data);

  // Avoid duplicate consecutive snapshots with identical content for routine 'auto' saves
  if (reason === 'auto' && existing.length > 0) {
    const latest = existing[0];
    if (latest.reason === 'auto' && JSON.stringify(latest.payload.data) === dataJson) {
      return { snapshots: existing, saved: null };
    }
  }

  // Throttle rapid routine 'auto' snapshots by replacing the newest same-version 'auto' entry
  let workingList = [...existing];
  if (reason === 'auto' && workingList.length > 0) {
    const latest = workingList[0];
    const ageMs = now.getTime() - new Date(latest.createdAt).getTime();
    if (
      latest.reason === 'auto' &&
      latest.appVersion === APP_VERSION &&
      ageMs >= 0 &&
      ageMs < AUTO_DEDUPE_WINDOW_MS
    ) {
      workingList = workingList.slice(1);
    }
  }

  const snapshot: AutoBackupSnapshot = {
    id: `snap-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now.toISOString(),
    appVersion: APP_VERSION,
    ...(options?.previousVersion ? { previousVersion: options.previousVersion } : {}),
    reason,
    totalRecords,
    counts,
    payload,
  };

  const pruned = pruneSnapshots([snapshot, ...workingList]);
  persistSnapshots(isInstalled, pruned);
  return { snapshots: pruned, saved: snapshot };
}

export function deleteAutoBackupSnapshot(
  isInstalled: boolean,
  snapshotId: string
): AutoBackupSnapshot[] {
  const next = loadAutoBackupSnapshots(isInstalled).filter((s) => s.id !== snapshotId);
  persistSnapshots(isInstalled, next);
  return next;
}

export function getAutoBackupStorageKB(isInstalled: boolean): number {
  try {
    const raw = localStorage.getItem(getAutoBackupStorageKey(isInstalled)) || '';
    if (!raw) return 0;
    return Math.max(1, Math.round(raw.length / 1024));
  } catch {
    return 0;
  }
}

export function formatSnapshotDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const datePart = d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${datePart} às ${timePart}`;
}

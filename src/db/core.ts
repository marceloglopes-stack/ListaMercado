import initSqlJsInline from 'sql.js/dist/sql-wasm-inline.js';
import type { BindParams, Database, SqlJsStatic } from 'sql.js';
import type { BackupSectionKey } from '../types';

export const ALL_BACKUP_SECTIONS: BackupSectionKey[] = [
  'categories',
  'units',
  'payments',
  'products',
  'lists',
  'purchases',
];

export const DEMO_STORAGE_KEY = 'feirafacil_sqlite_v1';
export const INSTALLED_STORAGE_KEY = 'mercado_em_dia_installed_sqlite_v1';
export const LEGACY_STORAGE_KEY = 'feirafacil_state_v1';

export class DatabaseLoadError extends Error {
  readonly rawBase64: string;
  readonly isInstalled: boolean;

  constructor(message: string, rawBase64: string, isInstalled: boolean) {
    super(message);
    this.name = 'DatabaseLoadError';
    this.rawBase64 = rawBase64;
    this.isInstalled = isInstalled;
  }
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: minimal-ui)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

let sqlModulePromise: Promise<SqlJsStatic> | null = null;

export async function getSqlModule(): Promise<SqlJsStatic> {
  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJsInline();
  }
  return sqlModulePromise;
}

export function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode.apply(null, Array.from(slice)));
  }
  return btoa(parts.join(''));
}

export function base64ToUint8(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function normalizeBudget(budget?: number | null): number | null {
  if (budget === undefined || budget === null || !Number.isFinite(budget) || budget <= 0) {
    return null;
  }
  return Number(budget.toFixed(2));
}

export function queryAll<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params?: BindParams
): T[] {
  const stmt = db.prepare(sql);
  if (params !== undefined) {
    stmt.bind(params);
  }
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export function queryOne<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params?: BindParams
): T | undefined {
  return queryAll<T>(db, sql, params)[0];
}

export function execStmt(db: Database, sql: string, params?: BindParams): void {
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
}

export function runInTransaction(db: Database, fn: () => void): void {
  db.run('BEGIN TRANSACTION;');
  try {
    fn();
    db.run('COMMIT;');
  } catch (err) {
    try {
      db.run('ROLLBACK;');
    } catch {
      // Ignore rollback failure
    }
    throw err;
  }
}

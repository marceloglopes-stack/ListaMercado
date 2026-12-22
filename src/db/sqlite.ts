import initSqlJsInline from 'sql.js/dist/sql-wasm-inline.js';
import type { BindParams, Database, SqlJsStatic } from 'sql.js';
import { APP_VERSION } from '../config/appInfo';
import {
  INITIAL_CATEGORIES,
  INITIAL_LISTS,
  INITIAL_PAYMENTS,
  INITIAL_PRODUCTS,
  INITIAL_PURCHASES,
  INITIAL_UNITS,
} from '../data/seed';
import type {
  AutoBackupReason,
  AutoBackupSnapshot,
  BackupPayload,
  BackupSectionKey,
  Category,
  DeleteCheckResult,
  PaymentMethod,
  PaymentType,
  Product,
  PurchaseRecord,
  PurchaseRecordItem,
  ShoppingList,
  ShoppingListItem,
  UnitCountingMode,
  UnitOfMeasure,
} from '../types';
import { formatISOToBR } from '../utils/format';
import {
  isAutoBackupEnabled,
  saveAutoBackupSnapshot,
} from '../utils/autoBackup';

export const ALL_BACKUP_SECTIONS: BackupSectionKey[] = [
  'categories',
  'units',
  'payments',
  'products',
  'lists',
  'purchases',
];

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

export const DEMO_STORAGE_KEY = 'feirafacil_sqlite_v1';
export const SQLITE_STORAGE_KEY = DEMO_STORAGE_KEY;
export const INSTALLED_STORAGE_KEY = 'mercado_em_dia_installed_sqlite_v1';
const LEGACY_STORAGE_KEY = 'feirafacil_state_v1';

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

async function getSqlModule(): Promise<SqlJsStatic> {
  if (!sqlModulePromise) {
    sqlModulePromise = initSqlJsInline();
  }
  return sqlModulePromise;
}

function uint8ToBase64(bytes: Uint8Array): string {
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

const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  default_collapsed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS units (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  abbr TEXT NOT NULL UNIQUE COLLATE NOCASE,
  mode TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS payment_methods (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  detail TEXT NOT NULL,
  type TEXT NOT NULL,
  icon TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  brand TEXT,
  category_id INTEGER NOT NULL,
  unit_id INTEGER NOT NULL,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS shopping_lists (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  store TEXT NOT NULL,
  updated TEXT NOT NULL,
  budget REAL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS shopping_list_items (
  list_id TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  qty REAL NOT NULL,
  price REAL NOT NULL DEFAULT 0,
  checked INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (list_id, product_id),
  FOREIGN KEY (list_id) REFERENCES shopping_lists(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS purchases (
  id INTEGER PRIMARY KEY,
  store TEXT NOT NULL,
  date_iso TEXT NOT NULL,
  date_br TEXT NOT NULL,
  payment_name TEXT NOT NULL,
  payment_id INTEGER,
  payment_icon TEXT NOT NULL,
  total REAL NOT NULL,
  budget REAL,
  list_name TEXT,
  FOREIGN KEY (payment_id) REFERENCES payment_methods(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL,
  name TEXT NOT NULL,
  subtotal REAL NOT NULL,
  FOREIGN KEY (purchase_id) REFERENCES purchases(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

function ensureSchemaColumns(db: Database): void {
  const categoryCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(categories)').map(
    (c) => String(c.name)
  );
  if (categoryCols.length > 0 && !categoryCols.includes('sort_order')) {
    db.run('ALTER TABLE categories ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;');
    const existingCats = queryAll<{ id: number }>(db, 'SELECT id FROM categories ORDER BY id ASC');
    existingCats.forEach((cat, idx) => {
      execStmt(db, 'UPDATE categories SET sort_order = ? WHERE id = ?', [idx, cat.id]);
    });
  }
  if (categoryCols.length > 0 && !categoryCols.includes('default_collapsed')) {
    db.run('ALTER TABLE categories ADD COLUMN default_collapsed INTEGER NOT NULL DEFAULT 0;');
  }

  const listCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(shopping_lists)').map(
    (c) => String(c.name)
  );
  if (listCols.length > 0 && !listCols.includes('budget')) {
    db.run('ALTER TABLE shopping_lists ADD COLUMN budget REAL;');
  }

  const purchaseCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(purchases)').map(
    (c) => String(c.name)
  );
  if (purchaseCols.length > 0 && !purchaseCols.includes('budget')) {
    db.run('ALTER TABLE purchases ADD COLUMN budget REAL;');
  }
  if (purchaseCols.length > 0 && !purchaseCols.includes('list_name')) {
    db.run('ALTER TABLE purchases ADD COLUMN list_name TEXT;');
  }
}

function normalizeBudget(budget?: number | null): number | null {
  if (budget === undefined || budget === null || !Number.isFinite(budget) || budget <= 0) {
    return null;
  }
  return Number(budget.toFixed(2));
}

function queryAll<T extends Record<string, unknown>>(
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

function queryOne<T extends Record<string, unknown>>(
  db: Database,
  sql: string,
  params?: BindParams
): T | undefined {
  const rows = queryAll<T>(db, sql, params);
  return rows[0];
}

function execStmt(db: Database, sql: string, params?: BindParams): void {
  const stmt = db.prepare(sql);
  stmt.run(params);
  stmt.free();
}

function runInTransaction(db: Database, fn: () => void): void {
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

interface SnapshotData {
  categories: Category[];
  units: UnitOfMeasure[];
  payments: PaymentMethod[];
  products: Product[];
  lists: ShoppingList[];
  purchases: PurchaseRecord[];
  activeListId: string;
}

function seedSnapshotIntoDb(db: Database, snapshot: SnapshotData): void {
  runInTransaction(db, () => {
    const categoryIdByName = new Map<string, number>();
    snapshot.categories.forEach((cat, idx) => {
      execStmt(
        db,
        'INSERT OR IGNORE INTO categories (id, name, icon, sort_order, default_collapsed) VALUES (?, ?, ?, ?, ?)',
        [
          cat.id,
          cat.name.trim(),
          cat.icon,
          cat.sortOrder ?? idx,
          cat.defaultCollapsed ? 1 : 0,
        ]
      );
      categoryIdByName.set(cat.name.trim().toLowerCase(), cat.id);
    });

    const unitIdByAbbr = new Map<string, number>();
    for (const u of snapshot.units) {
      execStmt(
        db,
        'INSERT OR IGNORE INTO units (id, name, abbr, mode) VALUES (?, ?, ?, ?)',
        [u.id, u.name.trim(), u.abbr.trim(), u.mode]
      );
      unitIdByAbbr.set(u.abbr.trim().toLowerCase(), u.id);
    }

    const paymentIdByName = new Map<string, number>();
    for (const p of snapshot.payments) {
      execStmt(
        db,
        'INSERT OR IGNORE INTO payment_methods (id, name, detail, type, icon) VALUES (?, ?, ?, ?, ?)',
        [p.id, p.name.trim(), p.detail.trim(), p.type, p.icon]
      );
      paymentIdByName.set(p.name.trim().toLowerCase(), p.id);
    }

    const fallbackCatId = snapshot.categories[0]?.id ?? 1;
    const fallbackUnitId = snapshot.units[0]?.id ?? 1;
    const knownProductIds = new Set<number>();

    for (const prod of snapshot.products) {
      let catId = categoryIdByName.get(prod.category.trim().toLowerCase());
      if (catId === undefined) {
        catId = fallbackCatId;
      }
      let unitId = unitIdByAbbr.get(prod.unit.trim().toLowerCase());
      if (unitId === undefined) {
        // Handle legacy unit text like "pct 5 kg" by creating or mapping to fallback
        const cleanAbbr = prod.unit.trim();
        if (cleanAbbr) {
          const nextUnitId =
            (queryOne<{ m: number }>(db, 'SELECT COALESCE(MAX(id), 0) AS m FROM units')?.m ?? 0) + 1;
          execStmt(
            db,
            'INSERT OR IGNORE INTO units (id, name, abbr, mode) VALUES (?, ?, ?, ?)',
            [nextUnitId, cleanAbbr, cleanAbbr, 'Inteira (1, 2, 3)']
          );
          const created = queryOne<{ id: number }>(
            db,
            'SELECT id FROM units WHERE abbr = ? COLLATE NOCASE',
            [cleanAbbr]
          );
          unitId = created?.id ?? fallbackUnitId;
          unitIdByAbbr.set(cleanAbbr.toLowerCase(), unitId);
        } else {
          unitId = fallbackUnitId;
        }
      }

      execStmt(
        db,
        'INSERT OR IGNORE INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
        [prod.id, prod.name.trim(), prod.brand?.trim() || null, catId, unitId]
      );
      knownProductIds.add(prod.id);
    }

    snapshot.lists.forEach((list, listIdx) => {
      execStmt(
        db,
        'INSERT OR IGNORE INTO shopping_lists (id, name, store, updated, budget, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
        [list.id, list.name.trim(), list.store.trim(), list.updated, normalizeBudget(list.budget), listIdx]
      );

      list.items.forEach((item, itemIdx) => {
        if (!knownProductIds.has(item.id)) {
          let catId = categoryIdByName.get(item.category.trim().toLowerCase()) ?? fallbackCatId;
          let unitId = unitIdByAbbr.get(item.unit.trim().toLowerCase()) ?? fallbackUnitId;
          execStmt(
            db,
            'INSERT OR IGNORE INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
            [item.id, item.name.trim(), null, catId, unitId]
          );
          knownProductIds.add(item.id);
        }

        execStmt(
          db,
          `INSERT OR IGNORE INTO shopping_list_items
           (list_id, product_id, qty, price, checked, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [list.id, item.id, item.qty, item.price, item.checked ? 1 : 0, itemIdx]
        );
      });
    });

    for (const pur of snapshot.purchases) {
      const matchedPaymentId =
        pur.paymentId ?? paymentIdByName.get(pur.payment.trim().toLowerCase()) ?? null;
      const validPaymentId =
        matchedPaymentId !== null &&
        queryOne<{ id: number }>(db, 'SELECT id FROM payment_methods WHERE id = ?', [matchedPaymentId])
          ? matchedPaymentId
          : null;

      execStmt(
        db,
        `INSERT OR IGNORE INTO purchases
         (id, store, date_iso, date_br, payment_name, payment_id, payment_icon, total, budget, list_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          pur.id,
          pur.store.trim(),
          pur.dateISO,
          pur.date || formatISOToBR(pur.dateISO),
          pur.payment.trim(),
          validPaymentId,
          pur.paymentIcon,
          pur.total,
          normalizeBudget(pur.budget),
          pur.listName?.trim() || null,
        ]
      );

      for (const item of pur.items) {
        execStmt(
          db,
          'INSERT INTO purchase_items (purchase_id, name, subtotal) VALUES (?, ?, ?)',
          [pur.id, item.name, item.subtotal]
        );
      }
    }

    execStmt(
      db,
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', ?)",
      [snapshot.activeListId || snapshot.lists[0]?.id || '']
    );
  });
}

function tryLoadLegacySnapshot(): SnapshotData | null {
  try {
    const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SnapshotData>;
    if (
      Array.isArray(parsed.lists) &&
      Array.isArray(parsed.products) &&
      Array.isArray(parsed.categories) &&
      Array.isArray(parsed.units) &&
      Array.isArray(parsed.payments) &&
      Array.isArray(parsed.purchases)
    ) {
      return {
        categories: parsed.categories,
        units: parsed.units,
        payments: parsed.payments,
        products: parsed.products,
        lists: parsed.lists,
        purchases: parsed.purchases,
        activeListId: parsed.activeListId || parsed.lists[0]?.id || '',
      };
    }
  } catch {
    // Ignore malformed legacy state
  }
  return null;
}

export class FeiraFacilDB {
  private db: Database;
  private readonly storageKey: string;
  private readonly installedMode: boolean;

  private constructor(db: Database, storageKey: string, installedMode: boolean) {
    this.db = db;
    this.storageKey = storageKey;
    this.installedMode = installedMode;
    this.db.run('PRAGMA foreign_keys = ON;');
  }

  static async create(options?: { isInstalled?: boolean }): Promise<FeiraFacilDB> {
    const SQL = await getSqlModule();
    const isInstalled = options?.isInstalled ?? isStandaloneMode();
    const storageKey = isInstalled ? INSTALLED_STORAGE_KEY : DEMO_STORAGE_KEY;
    const savedBase64 = localStorage.getItem(storageKey);

    if (savedBase64) {
      try {
        const bytes = base64ToUint8(savedBase64);
        const db = new SQL.Database(bytes);
        db.run(SCHEMA_SQL);
        const prevVersionRow = queryOne<{ value: string }>(
          db,
          "SELECT value FROM app_meta WHERE key = 'app_version'"
        );
        const previousVersion = prevVersionRow?.value ?? '';
        ensureSchemaColumns(db);
        const instance = new FeiraFacilDB(db, storageKey, isInstalled);

        if (previousVersion !== APP_VERSION) {
          // Automatically snapshot existing data when a new app version opens it
          if (isAutoBackupEnabled(isInstalled)) {
            try {
              instance.captureSnapshot('update', {
                previousVersion: previousVersion || 'anterior',
              });
            } catch {
              // Never block app boot if snapshot storage fails
            }
          }
          execStmt(
            db,
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('app_version', ?)",
            [APP_VERSION]
          );
          instance.persist();
        }
        return instance;
      } catch (err) {
        // NEVER overwrite an existing unreadable database silently
        const detail =
          err instanceof Error ? err.message : 'Erro desconhecido ao ler o banco local.';
        throw new DatabaseLoadError(
          `Não foi possível abrir a base local existente (${detail}). Seus dados foram mantidos intactos para recuperação.`,
          savedBase64,
          isInstalled
        );
      }
    }

    const db = new SQL.Database();
    db.run(SCHEMA_SQL);

    if (isInstalled) {
      // Fresh clean database for installed app (never seed demo examples)
      execStmt(
        db,
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', '')"
      );
      execStmt(
        db,
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('db_mode', 'installed')"
      );
    } else {
      const legacy = tryLoadLegacySnapshot();
      const initialSnapshot: SnapshotData = legacy ?? {
        categories: INITIAL_CATEGORIES,
        units: INITIAL_UNITS,
        payments: INITIAL_PAYMENTS,
        products: INITIAL_PRODUCTS,
        lists: INITIAL_LISTS,
        purchases: INITIAL_PURCHASES,
        activeListId: INITIAL_LISTS[0].id,
      };

      seedSnapshotIntoDb(db, initialSnapshot);
      execStmt(
        db,
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('db_mode', 'demo')"
      );
    }

    execStmt(
      db,
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('app_version', ?)",
      [APP_VERSION]
    );

    const instance = new FeiraFacilDB(db, storageKey, isInstalled);
    instance.persist();
    return instance;
  }

  static async createClean(isInstalled: boolean): Promise<FeiraFacilDB> {
    const SQL = await getSqlModule();
    const storageKey = isInstalled ? INSTALLED_STORAGE_KEY : DEMO_STORAGE_KEY;
    const db = new SQL.Database();
    db.run(SCHEMA_SQL);
    execStmt(db, "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', '')");
    execStmt(
      db,
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('db_mode', ?)",
      [isInstalled ? 'installed' : 'demo']
    );
    execStmt(
      db,
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('app_version', ?)",
      [APP_VERSION]
    );
    const instance = new FeiraFacilDB(db, storageKey, isInstalled);
    instance.persist();
    return instance;
  }

  static async restoreFromEmergencySnapshot(
    isInstalled: boolean,
    payload: BackupPayload
  ): Promise<FeiraFacilDB> {
    const instance = await FeiraFacilDB.createClean(isInstalled);
    instance.restoreBackup(payload, payload.sections, 'replace', {
      skipPreRestoreSnapshot: true,
    });
    return instance;
  }

  getDbMode(): 'demo' | 'installed' {
    return this.installedMode ? 'installed' : 'demo';
  }

  captureSnapshot(
    reason: AutoBackupReason,
    options?: { previousVersion?: string }
  ): { snapshots: AutoBackupSnapshot[]; saved: AutoBackupSnapshot | null } {
    const payload = this.buildBackupPayload(ALL_BACKUP_SECTIONS);
    return saveAutoBackupSnapshot(this.installedMode, payload, reason, options);
  }

  persist(): void {
    try {
      const data = this.db.export();
      const b64 = uint8ToBase64(data);
      localStorage.setItem(this.storageKey, b64);
    } catch {
      // Ignore storage quota errors
    }
  }

  getStorageStats(): { sizeKB: number } {
    const raw = localStorage.getItem(this.storageKey) || '';
    const bytes = Math.floor((raw.length * 3) / 4);
    return { sizeKB: Math.max(1, Math.round(bytes / 1024)) };
  }

  /* ==================== READS ==================== */

  getActiveListId(): string {
    const row = queryOne<{ value: string }>(
      this.db,
      "SELECT value FROM app_meta WHERE key = 'activeListId'"
    );
    return row?.value ?? '';
  }

  setActiveListId(listId: string): void {
    execStmt(
      this.db,
      "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', ?)",
      [listId]
    );
    this.persist();
  }

  getAllCategories(): Category[] {
    return queryAll<{
      id: number;
      name: string;
      icon: string;
      sort_order: number;
      default_collapsed: number;
    }>(
      this.db,
      'SELECT id, name, icon, sort_order, default_collapsed FROM categories ORDER BY sort_order ASC, id ASC'
    ).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      icon: String(r.icon),
      sortOrder: Number(r.sort_order ?? 0),
      defaultCollapsed: Boolean(Number(r.default_collapsed ?? 0)),
    }));
  }

  getAllUnits(): UnitOfMeasure[] {
    return queryAll<{ id: number; name: string; abbr: string; mode: string }>(
      this.db,
      'SELECT id, name, abbr, mode FROM units ORDER BY id ASC'
    ).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      abbr: String(r.abbr),
      mode: r.mode as UnitCountingMode,
    }));
  }

  getAllPayments(): PaymentMethod[] {
    return queryAll<{
      id: number;
      name: string;
      detail: string;
      type: string;
      icon: string;
    }>(
      this.db,
      'SELECT id, name, detail, type, icon FROM payment_methods ORDER BY id ASC'
    ).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      detail: String(r.detail),
      type: r.type as PaymentType,
      icon: String(r.icon),
    }));
  }

  getAllProducts(): Product[] {
    return queryAll<{
      id: number;
      name: string;
      brand: string | null;
      category: string;
      unit: string;
    }>(
      this.db,
      `SELECT p.id, p.name, p.brand, c.name AS category, u.abbr AS unit
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN units u ON u.id = p.unit_id
       ORDER BY p.id DESC`
    ).map((r) => ({
      id: Number(r.id),
      name: String(r.name),
      brand: r.brand ? String(r.brand) : undefined,
      category: String(r.category),
      unit: String(r.unit),
    }));
  }

  getAllLists(): ShoppingList[] {
    const listRows = queryAll<{
      id: string;
      name: string;
      store: string;
      updated: string;
      budget: number | null;
    }>(
      this.db,
      'SELECT id, name, store, updated, budget FROM shopping_lists ORDER BY sort_order ASC, rowid DESC'
    );

    const itemRows = queryAll<{
      list_id: string;
      id: number;
      name: string;
      category: string;
      unit: string;
      qty: number;
      price: number;
      checked: number;
    }>(
      this.db,
      `SELECT sli.list_id, p.id, p.name, c.name AS category, u.abbr AS unit,
              sli.qty, sli.price, sli.checked
       FROM shopping_list_items sli
       JOIN products p ON p.id = sli.product_id
       JOIN categories c ON c.id = p.category_id
       JOIN units u ON u.id = p.unit_id
       ORDER BY sli.sort_order ASC, sli.rowid ASC`
    );

    const itemsByList = new Map<string, ShoppingListItem[]>();
    for (const r of itemRows) {
      const listId = String(r.list_id);
      const arr = itemsByList.get(listId) ?? [];
      arr.push({
        id: Number(r.id),
        name: String(r.name),
        category: String(r.category),
        unit: String(r.unit),
        qty: Number(r.qty),
        price: Number(r.price),
        checked: Number(r.checked) === 1,
      });
      itemsByList.set(listId, arr);
    }

    return listRows.map((l) => {
      const budget =
        l.budget !== null && l.budget !== undefined && Number(l.budget) > 0
          ? Number(l.budget)
          : undefined;
      return {
        id: String(l.id),
        name: String(l.name),
        store: String(l.store),
        updated: String(l.updated),
        ...(budget !== undefined ? { budget } : {}),
        items: itemsByList.get(String(l.id)) ?? [],
      };
    });
  }

  getAllPurchases(): PurchaseRecord[] {
    const purchaseRows = queryAll<{
      id: number;
      store: string;
      date_iso: string;
      date_br: string;
      payment_name: string;
      payment_id: number | null;
      payment_icon: string;
      total: number;
      budget: number | null;
      list_name: string | null;
    }>(
      this.db,
      `SELECT id, store, date_iso, date_br, payment_name, payment_id, payment_icon, total, budget, list_name
       FROM purchases
       ORDER BY date_iso DESC, id DESC`
    );

    const itemRows = queryAll<{
      purchase_id: number;
      name: string;
      subtotal: number;
    }>(
      this.db,
      'SELECT purchase_id, name, subtotal FROM purchase_items ORDER BY id ASC'
    );

    const itemsByPurchase = new Map<number, PurchaseRecordItem[]>();
    for (const r of itemRows) {
      const pid = Number(r.purchase_id);
      const arr = itemsByPurchase.get(pid) ?? [];
      arr.push({ name: String(r.name), subtotal: Number(r.subtotal) });
      itemsByPurchase.set(pid, arr);
    }

    return purchaseRows.map((p) => {
      const budget =
        p.budget !== null && p.budget !== undefined && Number(p.budget) > 0
          ? Number(p.budget)
          : undefined;
      return {
        id: Number(p.id),
        store: String(p.store),
        dateISO: String(p.date_iso),
        date: String(p.date_br),
        payment: String(p.payment_name),
        paymentId:
          p.payment_id !== null && p.payment_id !== undefined ? Number(p.payment_id) : undefined,
        paymentIcon: String(p.payment_icon),
        total: Number(p.total),
        ...(budget !== undefined ? { budget } : {}),
        ...(p.list_name ? { listName: String(p.list_name) } : {}),
        items: itemsByPurchase.get(Number(p.id)) ?? [],
      };
    });
  }

  /* ==================== CATEGORIES CRUD & CONSISTENCY ==================== */

  addCategory(params: { name: string; icon: string; defaultCollapsed?: boolean }): void {
    const name = params.name.trim();
    if (!name) throw new Error('Informe o nome da categoria.');

    const existing = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
      [name]
    );
    if (existing) {
      throw new Error(`Já existe uma categoria chamada "${name}".`);
    }

    const nextId =
      (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM categories')?.m ?? 0) + 1;
    const nextOrder =
      (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(sort_order), -1) AS m FROM categories')?.m ?? -1) + 1;
    execStmt(
      this.db,
      'INSERT INTO categories (id, name, icon, sort_order, default_collapsed) VALUES (?, ?, ?, ?, ?)',
      [nextId, name, params.icon, nextOrder, params.defaultCollapsed ? 1 : 0]
    );
    this.persist();
  }

  updateCategory(
    id: number,
    params: { name: string; icon: string; defaultCollapsed?: boolean }
  ): void {
    const name = params.name.trim();
    if (!name) throw new Error('Informe o nome da categoria.');

    const duplicate = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM categories WHERE name = ? COLLATE NOCASE AND id != ?',
      [name, id]
    );
    if (duplicate) {
      throw new Error(`Já existe outra categoria chamada "${name}".`);
    }

    if (params.defaultCollapsed !== undefined) {
      execStmt(
        this.db,
        'UPDATE categories SET name = ?, icon = ?, default_collapsed = ? WHERE id = ?',
        [name, params.icon, params.defaultCollapsed ? 1 : 0, id]
      );
    } else {
      execStmt(
        this.db,
        'UPDATE categories SET name = ?, icon = ? WHERE id = ?',
        [name, params.icon, id]
      );
    }
    this.persist();
  }

  reorderCategories(orderedIds: number[]): void {
    runInTransaction(this.db, () => {
      orderedIds.forEach((id, idx) => {
        execStmt(this.db, 'UPDATE categories SET sort_order = ? WHERE id = ?', [idx, id]);
      });
    });
    this.persist();
  }

  setCategoriesPresentation(mode: 'expanded' | 'collapsed' | 'first-open'): void {
    const ordered = queryAll<{ id: number }>(
      this.db,
      'SELECT id FROM categories ORDER BY sort_order ASC, id ASC'
    );
    runInTransaction(this.db, () => {
      ordered.forEach((cat, idx) => {
        const collapsed =
          mode === 'collapsed' ? 1 : mode === 'first-open' ? (idx === 0 ? 0 : 1) : 0;
        execStmt(this.db, 'UPDATE categories SET default_collapsed = ? WHERE id = ?', [
          collapsed,
          cat.id,
        ]);
      });
    });
    this.persist();
  }

  checkDeleteCategory(id: number): DeleteCheckResult {
    const linkedProducts = queryAll<{ name: string }>(
      this.db,
      'SELECT name FROM products WHERE category_id = ? ORDER BY name ASC',
      [id]
    );
    const totalCategories =
      queryOne<{ c: number }>(this.db, 'SELECT COUNT(*) AS c FROM categories')?.c ?? 0;

    if (linkedProducts.length === 0) {
      if (totalCategories <= 1) {
        return {
          canDeleteDirectly: false,
          blockingReason:
            'É necessário manter pelo menos uma categoria cadastrada para o catálogo.',
          affectedCount: 0,
          affectedLabels: [],
        };
      }
      return {
        canDeleteDirectly: true,
        warningMessage: 'Esta categoria não possui produtos vinculados e será removida.',
        affectedCount: 0,
        affectedLabels: [],
      };
    }

    if (totalCategories <= 1) {
      return {
        canDeleteDirectly: false,
        blockingReason:
          'Esta é a única categoria cadastrada e possui produtos vinculados. Crie outra categoria antes de excluí-la.',
        affectedCount: linkedProducts.length,
        affectedLabels: linkedProducts.map((p) => p.name),
      };
    }

    return {
      canDeleteDirectly: false,
      allowReassign: true,
      warningMessage: `Existem ${linkedProducts.length} ${
        linkedProducts.length === 1 ? 'produto vinculado' : 'produtos vinculados'
      } a esta categoria. Escolha para qual categoria deseja movê-los antes de excluir.`,
      affectedCount: linkedProducts.length,
      affectedLabels: linkedProducts.map((p) => p.name),
    };
  }

  reassignAndDeleteCategory(id: number, targetCategoryId?: number): void {
    const linked = queryOne<{ c: number }>(
      this.db,
      'SELECT COUNT(*) AS c FROM products WHERE category_id = ?',
      [id]
    )?.c ?? 0;

    runInTransaction(this.db, () => {
      if (linked > 0) {
        if (!targetCategoryId || targetCategoryId === id) {
          throw new Error('Selecione uma categoria de destino válida.');
        }
        execStmt(
          this.db,
          'UPDATE products SET category_id = ? WHERE category_id = ?',
          [targetCategoryId, id]
        );
      }
      execStmt(this.db, 'DELETE FROM categories WHERE id = ?', [id]);
    });
    this.persist();
  }

  /* ==================== UNITS CRUD & CONSISTENCY ==================== */

  addUnit(params: { name: string; abbr: string; mode: UnitCountingMode }): void {
    const name = params.name.trim();
    const abbr = params.abbr.trim();
    if (!name || !abbr) throw new Error('Informe o nome e a sigla da unidade.');

    const dup = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM units WHERE name = ? COLLATE NOCASE OR abbr = ? COLLATE NOCASE',
      [name, abbr]
    );
    if (dup) {
      throw new Error('Já existe uma unidade com esse nome ou sigla.');
    }

    const nextId =
      (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM units')?.m ?? 0) + 1;
    execStmt(
      this.db,
      'INSERT INTO units (id, name, abbr, mode) VALUES (?, ?, ?, ?)',
      [nextId, name, abbr, params.mode]
    );
    this.persist();
  }

  updateUnit(id: number, params: { name: string; abbr: string; mode: UnitCountingMode }): void {
    const name = params.name.trim();
    const abbr = params.abbr.trim();
    if (!name || !abbr) throw new Error('Informe o nome e a sigla da unidade.');

    const dup = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM units WHERE (name = ? COLLATE NOCASE OR abbr = ? COLLATE NOCASE) AND id != ?',
      [name, abbr, id]
    );
    if (dup) {
      throw new Error('Já existe outra unidade com esse nome ou sigla.');
    }

    execStmt(
      this.db,
      'UPDATE units SET name = ?, abbr = ?, mode = ? WHERE id = ?',
      [name, abbr, params.mode, id]
    );
    this.persist();
  }

  checkDeleteUnit(id: number): DeleteCheckResult {
    const linkedProducts = queryAll<{ name: string }>(
      this.db,
      'SELECT name FROM products WHERE unit_id = ? ORDER BY name ASC',
      [id]
    );
    const totalUnits =
      queryOne<{ c: number }>(this.db, 'SELECT COUNT(*) AS c FROM units')?.c ?? 0;

    if (linkedProducts.length === 0) {
      if (totalUnits <= 1) {
        return {
          canDeleteDirectly: false,
          blockingReason:
            'É necessário manter pelo menos uma unidade de medida cadastrada.',
          affectedCount: 0,
          affectedLabels: [],
        };
      }
      return {
        canDeleteDirectly: true,
        warningMessage: 'Esta unidade não está sendo usada por nenhum produto e será removida.',
        affectedCount: 0,
        affectedLabels: [],
      };
    }

    if (totalUnits <= 1) {
      return {
        canDeleteDirectly: false,
        blockingReason:
          'Esta é a única unidade cadastrada e está em uso por produtos. Cadastre outra unidade antes de excluí-la.',
        affectedCount: linkedProducts.length,
        affectedLabels: linkedProducts.map((p) => p.name),
      };
    }

    return {
      canDeleteDirectly: false,
      allowReassign: true,
      warningMessage: `${linkedProducts.length} ${
        linkedProducts.length === 1 ? 'produto usa' : 'produtos usam'
      } esta unidade de medida. Escolha uma unidade substituta para reatribuí-los antes de excluir.`,
      affectedCount: linkedProducts.length,
      affectedLabels: linkedProducts.map((p) => p.name),
    };
  }

  reassignAndDeleteUnit(id: number, targetUnitId?: number): void {
    const linked = queryOne<{ c: number }>(
      this.db,
      'SELECT COUNT(*) AS c FROM products WHERE unit_id = ?',
      [id]
    )?.c ?? 0;

    runInTransaction(this.db, () => {
      if (linked > 0) {
        if (!targetUnitId || targetUnitId === id) {
          throw new Error('Selecione uma unidade de destino válida.');
        }
        execStmt(
          this.db,
          'UPDATE products SET unit_id = ? WHERE unit_id = ?',
          [targetUnitId, id]
        );
      }
      execStmt(this.db, 'DELETE FROM units WHERE id = ?', [id]);
    });
    this.persist();
  }

  /* ==================== PAYMENTS CRUD & CONSISTENCY ==================== */

  addPayment(params: { name: string; detail: string; type: PaymentType; icon: string }): void {
    const name = params.name.trim();
    if (!name) throw new Error('Informe o nome da forma de pagamento.');

    const dup = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM payment_methods WHERE name = ? COLLATE NOCASE',
      [name]
    );
    if (dup) {
      throw new Error(`Já existe uma forma de pagamento chamada "${name}".`);
    }

    const nextId =
      (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM payment_methods')?.m ?? 0) + 1;
    execStmt(
      this.db,
      'INSERT INTO payment_methods (id, name, detail, type, icon) VALUES (?, ?, ?, ?, ?)',
      [nextId, name, params.detail.trim() || params.type, params.type, params.icon]
    );
    this.persist();
  }

  updatePayment(
    id: number,
    params: { name: string; detail: string; type: PaymentType; icon: string }
  ): void {
    const name = params.name.trim();
    if (!name) throw new Error('Informe o nome da forma de pagamento.');

    const dup = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM payment_methods WHERE name = ? COLLATE NOCASE AND id != ?',
      [name, id]
    );
    if (dup) {
      throw new Error(`Já existe outra forma de pagamento chamada "${name}".`);
    }

    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        'UPDATE payment_methods SET name = ?, detail = ?, type = ?, icon = ? WHERE id = ?',
        [name, params.detail.trim() || params.type, params.type, params.icon, id]
      );
      // Keep historical purchase display aligned when renamed
      execStmt(
        this.db,
        'UPDATE purchases SET payment_name = ?, payment_icon = ? WHERE payment_id = ?',
        [name, params.icon, id]
      );
    });
    this.persist();
  }

  checkDeletePayment(id: number): DeleteCheckResult {
    const method = queryOne<{ name: string }>(
      this.db,
      'SELECT name FROM payment_methods WHERE id = ?',
      [id]
    );
    const totalPayments =
      queryOne<{ c: number }>(this.db, 'SELECT COUNT(*) AS c FROM payment_methods')?.c ?? 0;

    const linkedPurchases = queryAll<{ store: string; date_br: string }>(
      this.db,
      `SELECT store, date_br FROM purchases
       WHERE payment_id = ? OR (payment_id IS NULL AND payment_name = ? COLLATE NOCASE)
       ORDER BY date_iso DESC`,
      [id, method?.name ?? '']
    );

    if (linkedPurchases.length > 0) {
      return {
        canDeleteDirectly: false,
        blockingReason: `Não é possível excluir esta forma de pagamento porque ela está vinculada a ${
          linkedPurchases.length
        } ${linkedPurchases.length === 1 ? 'compra no histórico' : 'compras no histórico'}.`,
        affectedCount: linkedPurchases.length,
        affectedLabels: linkedPurchases.map((p) => `${p.store} (${p.date_br})`),
      };
    }

    if (totalPayments <= 1) {
      return {
        canDeleteDirectly: false,
        blockingReason:
          'É necessário manter pelo menos uma forma de pagamento ativa para finalizar compras.',
        affectedCount: 0,
        affectedLabels: [],
      };
    }

    return {
      canDeleteDirectly: true,
      warningMessage:
        'Esta forma de pagamento não possui compras vinculadas e será removida permanentemente.',
      affectedCount: 0,
      affectedLabels: [],
    };
  }

  deletePayment(id: number): void {
    const check = this.checkDeletePayment(id);
    if (check.blockingReason) {
      throw new Error(check.blockingReason);
    }
    execStmt(this.db, 'DELETE FROM payment_methods WHERE id = ?', [id]);
    this.persist();
  }

  /* ==================== PRODUCTS CRUD & CONSISTENCY ==================== */

  private resolveCategoryAndUnitIds(categoryName: string, unitAbbr: string): {
    categoryId: number;
    unitId: number;
  } {
    const cat = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
      [categoryName.trim()]
    );
    if (!cat) {
      throw new Error(`Categoria "${categoryName}" não encontrada.`);
    }
    const unit = queryOne<{ id: number }>(
      this.db,
      'SELECT id FROM units WHERE abbr = ? COLLATE NOCASE',
      [unitAbbr.trim()]
    );
    if (!unit) {
      throw new Error(`Unidade "${unitAbbr}" não encontrada.`);
    }
    return { categoryId: Number(cat.id), unitId: Number(unit.id) };
  }

  addProduct(params: { name: string; brand?: string; category: string; unit: string }): Product {
    const name = params.name.trim();
    if (!name) throw new Error('Informe o nome do produto.');

    const { categoryId, unitId } = this.resolveCategoryAndUnitIds(
      params.category,
      params.unit
    );

    const nextId =
      (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM products')?.m ?? 0) + 1;
    const brand = params.brand?.trim() || null;
    execStmt(
      this.db,
      'INSERT INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
      [nextId, name, brand, categoryId, unitId]
    );
    this.persist();

    const created = queryOne<{
      id: number;
      name: string;
      brand: string | null;
      category: string;
      unit: string;
    }>(
      this.db,
      `SELECT p.id, p.name, p.brand, c.name AS category, u.abbr AS unit
       FROM products p
       JOIN categories c ON c.id = p.category_id
       JOIN units u ON u.id = p.unit_id
       WHERE p.id = ?`,
      [nextId]
    );

    return {
      id: Number(created?.id ?? nextId),
      name: created?.name ?? name,
      ...(created?.brand ? { brand: created.brand } : {}),
      category: created?.category ?? params.category,
      unit: created?.unit ?? params.unit,
    };
  }

  updateProduct(
    id: number,
    params: { name: string; brand?: string; category: string; unit: string }
  ): void {
    const name = params.name.trim();
    if (!name) throw new Error('Informe o nome do produto.');

    const { categoryId, unitId } = this.resolveCategoryAndUnitIds(
      params.category,
      params.unit
    );

    execStmt(
      this.db,
      'UPDATE products SET name = ?, brand = ?, category_id = ?, unit_id = ? WHERE id = ?',
      [name, params.brand?.trim() || null, categoryId, unitId, id]
    );
    this.persist();
  }

  checkDeleteProduct(id: number): DeleteCheckResult {
    const linkedLists = queryAll<{ name: string }>(
      this.db,
      `SELECT sl.name
       FROM shopping_list_items sli
       JOIN shopping_lists sl ON sl.id = sli.list_id
       WHERE sli.product_id = ?
       ORDER BY sl.name ASC`,
      [id]
    );

    if (linkedLists.length > 0) {
      return {
        canDeleteDirectly: false,
        allowCascadeDelete: true,
        warningMessage: `Este produto faz parte de ${linkedLists.length} ${
          linkedLists.length === 1 ? 'lista de compras' : 'listas de compras'
        }. Ao confirmar, ele será removido dessas listas e do catálogo.`,
        affectedCount: linkedLists.length,
        affectedLabels: linkedLists.map((l) => l.name),
      };
    }

    return {
      canDeleteDirectly: true,
      warningMessage:
        'Este produto não está em nenhuma lista no momento e será excluído do catálogo.',
      affectedCount: 0,
      affectedLabels: [],
    };
  }

  deleteProductWithCascade(id: number): void {
    runInTransaction(this.db, () => {
      execStmt(this.db, 'DELETE FROM shopping_list_items WHERE product_id = ?', [id]);
      execStmt(this.db, 'DELETE FROM products WHERE id = ?', [id]);
    });
    this.persist();
  }

  /* ==================== LISTS & SHOPPING OPERATIONS ==================== */

  createList(
    name: string,
    store: string,
    items: ShoppingListItem[],
    budget?: number
  ): string {
    const newId = `lista-${Date.now()}`;
    const minOrder =
      queryOne<{ m: number }>(
        this.db,
        'SELECT COALESCE(MIN(sort_order), 0) AS m FROM shopping_lists'
      )?.m ?? 0;

    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        'INSERT INTO shopping_lists (id, name, store, updated, budget, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
        [
          newId,
          name.trim() || 'Nova Lista',
          store.trim() || 'Supermercado',
          'Criada agora',
          normalizeBudget(budget),
          minOrder - 1,
        ]
      );

      items.forEach((item, idx) => {
        execStmt(
          this.db,
          `INSERT INTO shopping_list_items
           (list_id, product_id, qty, price, checked, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [newId, item.id, item.qty, item.price, item.checked ? 1 : 0, idx]
        );
      });

      execStmt(
        this.db,
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', ?)",
        [newId]
      );
    });
    this.persist();
    return newId;
  }

  updateListMeta(listId: string, name: string, store: string, budget?: number): void {
    execStmt(
      this.db,
      'UPDATE shopping_lists SET name = ?, store = ?, updated = ?, budget = ? WHERE id = ?',
      [
        name.trim() || 'Lista de compras',
        store.trim() || 'Supermercado',
        'Atualizada agora',
        normalizeBudget(budget),
        listId,
      ]
    );
    this.persist();
  }

  updateList(
    listId: string,
    name: string,
    store: string,
    items: ShoppingListItem[],
    budget?: number
  ): void {
    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        'UPDATE shopping_lists SET name = ?, store = ?, updated = ?, budget = ? WHERE id = ?',
        [
          name.trim() || 'Lista de compras',
          store.trim() || 'Supermercado',
          'Atualizada agora',
          normalizeBudget(budget),
          listId,
        ]
      );

      execStmt(this.db, 'DELETE FROM shopping_list_items WHERE list_id = ?', [listId]);

      items.forEach((item, idx) => {
        execStmt(
          this.db,
          `INSERT INTO shopping_list_items
           (list_id, product_id, qty, price, checked, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [listId, item.id, item.qty, item.price, item.checked ? 1 : 0, idx]
        );
      });
    });
    this.persist();
  }

  updateListStore(listId: string, store: string): void {
    execStmt(
      this.db,
      'UPDATE shopping_lists SET store = ? WHERE id = ?',
      [store.trim() || 'Supermercado', listId]
    );
    this.persist();
  }

  updateListBudget(listId: string, budget?: number): void {
    execStmt(
      this.db,
      'UPDATE shopping_lists SET budget = ?, updated = ? WHERE id = ?',
      [normalizeBudget(budget), 'Atualizada agora', listId]
    );
    this.persist();
  }

  checkDeleteList(listId: string): DeleteCheckResult {
    const itemCount =
      queryOne<{ c: number }>(
        this.db,
        'SELECT COUNT(*) AS c FROM shopping_list_items WHERE list_id = ?',
        [listId]
      )?.c ?? 0;

    return {
      canDeleteDirectly: true,
      allowCascadeDelete: true,
      warningMessage:
        itemCount > 0
          ? `Esta lista possui ${itemCount} ${
              itemCount === 1 ? 'item' : 'itens'
            }. Ao excluir a lista, todos os itens vinculados a ela também serão removidos (seu catálogo de produtos permanece intacto).`
          : 'Esta lista vazia será excluída permanentemente.',
      affectedCount: itemCount,
      affectedLabels: [],
    };
  }

  deleteListCascade(listId: string): void {
    runInTransaction(this.db, () => {
      execStmt(this.db, 'DELETE FROM shopping_lists WHERE id = ?', [listId]);
      const currentActive = this.getActiveListId();
      if (currentActive === listId) {
        const nextList = queryOne<{ id: string }>(
          this.db,
          'SELECT id FROM shopping_lists ORDER BY sort_order ASC, rowid DESC LIMIT 1'
        );
        execStmt(
          this.db,
          "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', ?)",
          [nextList?.id ?? '']
        );
      }
    });
    this.persist();
  }

  addProductToList(listId: string, product: Product, qty = 1): void {
    const exists = queryOne<{ product_id: number }>(
      this.db,
      'SELECT product_id FROM shopping_list_items WHERE list_id = ? AND product_id = ?',
      [listId, product.id]
    );
    if (exists) return;

    const minOrder =
      queryOne<{ m: number }>(
        this.db,
        'SELECT COALESCE(MIN(sort_order), 0) AS m FROM shopping_list_items WHERE list_id = ?',
        [listId]
      )?.m ?? 0;

    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        `INSERT INTO shopping_list_items (list_id, product_id, qty, price, checked, sort_order)
         VALUES (?, ?, ?, 0, 0, ?)`,
        [listId, product.id, qty, minOrder - 1]
      );
      execStmt(
        this.db,
        'UPDATE shopping_lists SET updated = ? WHERE id = ?',
        ['Atualizada agora', listId]
      );
    });
    this.persist();
  }

  removeItemFromList(listId: string, itemId: number): void {
    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        'DELETE FROM shopping_list_items WHERE list_id = ? AND product_id = ?',
        [listId, itemId]
      );
      execStmt(
        this.db,
        'UPDATE shopping_lists SET updated = ? WHERE id = ?',
        ['Atualizada agora', listId]
      );
    });
    this.persist();
  }

  updateListItemQty(listId: string, itemId: number, qty: number): void {
    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        'UPDATE shopping_list_items SET qty = ? WHERE list_id = ? AND product_id = ?',
        [qty, listId, itemId]
      );
      execStmt(
        this.db,
        'UPDATE shopping_lists SET updated = ? WHERE id = ?',
        ['Atualizada agora', listId]
      );
    });
    this.persist();
  }

  toggleListItemChecked(listId: string, itemId: number): void {
    execStmt(
      this.db,
      `UPDATE shopping_list_items
       SET checked = CASE WHEN checked = 1 THEN 0 ELSE 1 END
       WHERE list_id = ? AND product_id = ?`,
      [listId, itemId]
    );
    this.persist();
  }

  updateListItemEntry(listId: string, itemId: number, qty: number, price: number): void {
    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        `UPDATE shopping_list_items
         SET qty = ?, price = ?, checked = 1
         WHERE list_id = ? AND product_id = ?`,
        [qty, price, listId, itemId]
      );
      execStmt(
        this.db,
        'UPDATE shopping_lists SET updated = ? WHERE id = ?',
        ['Atualizada agora', listId]
      );
    });
    this.persist();
  }

  registerPurchase(params: {
    listId: string;
    store: string;
    dateISO: string;
    payment: PaymentMethod;
    total: number;
    budget?: number;
    listName?: string;
    items: PurchaseRecordItem[];
  }): void {
    const purchaseId = Date.now();
    const store = params.store.trim() || 'Supermercado';
    const dateBR = formatISOToBR(params.dateISO);

    runInTransaction(this.db, () => {
      execStmt(
        this.db,
        `INSERT INTO purchases
         (id, store, date_iso, date_br, payment_name, payment_id, payment_icon, total, budget, list_name)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          purchaseId,
          store,
          params.dateISO,
          dateBR,
          params.payment.name,
          params.payment.id,
          params.payment.icon,
          params.total,
          normalizeBudget(params.budget),
          params.listName?.trim() || null,
        ]
      );

      for (const item of params.items) {
        execStmt(
          this.db,
          'INSERT INTO purchase_items (purchase_id, name, subtotal) VALUES (?, ?, ?)',
          [purchaseId, item.name, item.subtotal]
        );
      }

      execStmt(
        this.db,
        'UPDATE shopping_list_items SET checked = 0 WHERE list_id = ?',
        [params.listId]
      );
      execStmt(
        this.db,
        'UPDATE shopping_lists SET updated = ? WHERE id = ?',
        ['Compra concluída', params.listId]
      );
    });
    this.persist();
  }

  deletePurchase(id: number): void {
    runInTransaction(this.db, () => {
      execStmt(this.db, 'DELETE FROM purchase_items WHERE purchase_id = ?', [id]);
      execStmt(this.db, 'DELETE FROM purchases WHERE id = ?', [id]);
    });
    this.persist();
  }

  /* ==================== SELECTIVE BACKUP & RESTORE ==================== */

  static resolveExportDependencies(sections: BackupSectionKey[]): BackupSectionKey[] {
    const set = new Set<BackupSectionKey>(sections);
    if (set.has('lists')) {
      set.add('products');
    }
    if (set.has('products')) {
      set.add('categories');
      set.add('units');
    }
    return Array.from(set);
  }

  buildBackupPayload(requestedSections: BackupSectionKey[]): BackupPayload {
    const sections = FeiraFacilDB.resolveExportDependencies(requestedSections);
    const data: BackupPayload['data'] = {};

    if (sections.includes('categories')) data.categories = this.getAllCategories();
    if (sections.includes('units')) data.units = this.getAllUnits();
    if (sections.includes('payments')) data.payments = this.getAllPayments();
    if (sections.includes('products')) data.products = this.getAllProducts();
    if (sections.includes('lists')) data.lists = this.getAllLists();
    if (sections.includes('purchases')) data.purchases = this.getAllPurchases();

    return {
      app: 'Mercado em Dia',
      version: 1,
      exportedAt: new Date().toISOString(),
      sections,
      data,
    };
  }

  async exportBackupSQLite(requestedSections: BackupSectionKey[]): Promise<Uint8Array> {
    const SQL = await getSqlModule();
    const payload = this.buildBackupPayload(requestedSections);
    const exportDb = new SQL.Database();
    exportDb.run(SCHEMA_SQL);

    runInTransaction(exportDb, () => {
      if (payload.data.categories) {
        payload.data.categories.forEach((c, idx) => {
          execStmt(
            exportDb,
            'INSERT INTO categories (id, name, icon, sort_order, default_collapsed) VALUES (?, ?, ?, ?, ?)',
            [c.id, c.name, c.icon, c.sortOrder ?? idx, c.defaultCollapsed ? 1 : 0]
          );
        });
      }
      if (payload.data.units) {
        for (const u of payload.data.units) {
          execStmt(
            exportDb,
            'INSERT INTO units (id, name, abbr, mode) VALUES (?, ?, ?, ?)',
            [u.id, u.name, u.abbr, u.mode]
          );
        }
      }
      if (payload.data.payments) {
        for (const p of payload.data.payments) {
          execStmt(
            exportDb,
            'INSERT INTO payment_methods (id, name, detail, type, icon) VALUES (?, ?, ?, ?, ?)',
            [p.id, p.name, p.detail, p.type, p.icon]
          );
        }
      }
      if (payload.data.products) {
        const catMap = new Map(
          (payload.data.categories ?? []).map((c) => [c.name.toLowerCase(), c.id])
        );
        const unitMap = new Map(
          (payload.data.units ?? []).map((u) => [u.abbr.toLowerCase(), u.id])
        );
        for (const prod of payload.data.products) {
          const catId = catMap.get(prod.category.toLowerCase()) ?? 1;
          const unitId = unitMap.get(prod.unit.toLowerCase()) ?? 1;
          execStmt(
            exportDb,
            'INSERT INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
            [prod.id, prod.name, prod.brand || null, catId, unitId]
          );
        }
      }
      if (payload.data.lists) {
        payload.data.lists.forEach((l, listIdx) => {
          execStmt(
            exportDb,
            'INSERT INTO shopping_lists (id, name, store, updated, budget, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
            [l.id, l.name, l.store, l.updated, normalizeBudget(l.budget), listIdx]
          );
          l.items.forEach((item, itemIdx) => {
            execStmt(
              exportDb,
              `INSERT INTO shopping_list_items
               (list_id, product_id, qty, price, checked, sort_order)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [l.id, item.id, item.qty, item.price, item.checked ? 1 : 0, itemIdx]
            );
          });
        });
      }
      if (payload.data.purchases) {
        const hasPayments = Boolean(payload.data.payments?.length);
        for (const pur of payload.data.purchases) {
          const validPaymentId =
            hasPayments &&
            pur.paymentId !== undefined &&
            payload.data.payments!.some((pm) => pm.id === pur.paymentId)
              ? pur.paymentId
              : null;
          execStmt(
            exportDb,
            `INSERT INTO purchases
             (id, store, date_iso, date_br, payment_name, payment_id, payment_icon, total, budget, list_name)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              pur.id,
              pur.store,
              pur.dateISO,
              pur.date,
              pur.payment,
              validPaymentId,
              pur.paymentIcon,
              pur.total,
              normalizeBudget(pur.budget),
              pur.listName?.trim() || null,
            ]
          );
          for (const item of pur.items) {
            execStmt(
              exportDb,
              'INSERT INTO purchase_items (purchase_id, name, subtotal) VALUES (?, ?, ?)',
              [pur.id, item.name, item.subtotal]
            );
          }
        }
      }

      execStmt(
        exportDb,
        "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('backup_sections', ?)",
        [JSON.stringify(payload.sections)]
      );
    });

    const bytes = exportDb.export();
    exportDb.close();
    return bytes;
  }

  async parseBackupFile(file: File): Promise<{ format: 'json' | 'sqlite'; payload: BackupPayload }> {
    const fileName = file.name.toLowerCase();

    if (fileName.endsWith('.json')) {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<BackupPayload>;
      if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
        throw new Error('Arquivo JSON inválido: estrutura de backup Mercado em Dia não reconhecida.');
      }
      const sections: BackupSectionKey[] = [];
      const data: BackupPayload['data'] = {};

      if (Array.isArray(parsed.data.categories)) {
        sections.push('categories');
        data.categories = parsed.data.categories;
      }
      if (Array.isArray(parsed.data.units)) {
        sections.push('units');
        data.units = parsed.data.units;
      }
      if (Array.isArray(parsed.data.payments)) {
        sections.push('payments');
        data.payments = parsed.data.payments;
      }
      if (Array.isArray(parsed.data.products)) {
        sections.push('products');
        data.products = parsed.data.products;
      }
      if (Array.isArray(parsed.data.lists)) {
        sections.push('lists');
        data.lists = parsed.data.lists;
      }
      if (Array.isArray(parsed.data.purchases)) {
        sections.push('purchases');
        data.purchases = parsed.data.purchases;
      }

      if (sections.length === 0) {
        throw new Error('O arquivo JSON não contém nenhum conjunto de dados válido.');
      }

      return {
        format: 'json',
        payload: {
          app: 'Mercado em Dia',
          version: Number(parsed.version ?? 1),
          exportedAt: String(parsed.exportedAt ?? new Date().toISOString()),
          sections,
          data,
        },
      };
    }

    if (fileName.endsWith('.sqlite') || fileName.endsWith('.db')) {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const SQL = await getSqlModule();
      const tempDb = new SQL.Database(bytes);
      try {
        ensureSchemaColumns(tempDb);
        const tempWrapper = new FeiraFacilDB(tempDb, this.storageKey, this.installedMode);
        const metaRow = queryOne<{ value: string }>(
          tempDb,
          "SELECT value FROM app_meta WHERE key = 'backup_sections'"
        );
        const declaredSections = metaRow
          ? (JSON.parse(metaRow.value) as BackupSectionKey[])
          : null;

        const categories = tempWrapper.getAllCategories();
        const units = tempWrapper.getAllUnits();
        const payments = tempWrapper.getAllPayments();
        const products = tempWrapper.getAllProducts();
        const lists = tempWrapper.getAllLists();
        const purchases = tempWrapper.getAllPurchases();

        const hasSection = (key: BackupSectionKey, len: number) =>
          declaredSections ? declaredSections.includes(key) && len >= 0 : len > 0;

        const sections: BackupSectionKey[] = [];
        const data: BackupPayload['data'] = {};

        if (hasSection('categories', categories.length)) {
          sections.push('categories');
          data.categories = categories;
        }
        if (hasSection('units', units.length)) {
          sections.push('units');
          data.units = units;
        }
        if (hasSection('payments', payments.length)) {
          sections.push('payments');
          data.payments = payments;
        }
        if (hasSection('products', products.length)) {
          sections.push('products');
          data.products = products;
        }
        if (hasSection('lists', lists.length)) {
          sections.push('lists');
          data.lists = lists;
        }
        if (hasSection('purchases', purchases.length)) {
          sections.push('purchases');
          data.purchases = purchases;
        }

        if (sections.length === 0) {
          throw new Error('O banco SQLite selecionado não possui registros para restaurar.');
        }

        return {
          format: 'sqlite',
          payload: {
            app: 'Mercado em Dia',
            version: 1,
            exportedAt: new Date().toISOString(),
            sections,
            data,
          },
        };
      } finally {
        tempDb.close();
      }
    }

    throw new Error('Formato não suportado. Selecione um arquivo .json, .sqlite ou .db.');
  }

  restoreBackup(
    payload: BackupPayload,
    requestedSections: BackupSectionKey[],
    mode: 'merge' | 'replace',
    options?: { skipPreRestoreSnapshot?: boolean }
  ): void {
    const selected = new Set<BackupSectionKey>(
      FeiraFacilDB.resolveExportDependencies(requestedSections).filter((s) =>
        payload.sections.includes(s)
      )
    );

    if (selected.size === 0) {
      throw new Error('Selecione ao menos um grupo de dados disponível para restaurar.');
    }

    if (!options?.skipPreRestoreSnapshot && isAutoBackupEnabled(this.installedMode)) {
      try {
        this.captureSnapshot('pre-restore');
      } catch {
        // Proceed with restore even if pre-restore snapshot cannot be written
      }
    }

    runInTransaction(this.db, () => {
      // In replace mode, remove existing records in reverse foreign-key order
      if (mode === 'replace') {
        if (selected.has('purchases')) {
          this.db.run('DELETE FROM purchase_items;');
          this.db.run('DELETE FROM purchases;');
        }
        if (selected.has('lists')) {
          this.db.run('DELETE FROM shopping_list_items;');
          this.db.run('DELETE FROM shopping_lists;');
        }
        if (selected.has('products')) {
          // If lists were not selected to be replaced, clear list items referencing removed products to keep FKs intact
          this.db.run('DELETE FROM shopping_list_items;');
          this.db.run('DELETE FROM products;');
        }
        if (selected.has('categories')) {
          if (!selected.has('products')) {
            this.db.run('DELETE FROM shopping_list_items;');
            this.db.run('DELETE FROM products;');
          }
          this.db.run('DELETE FROM categories;');
        }
        if (selected.has('units')) {
          if (!selected.has('products')) {
            this.db.run('DELETE FROM shopping_list_items;');
            this.db.run('DELETE FROM products;');
          }
          this.db.run('DELETE FROM units;');
        }
        if (selected.has('payments')) {
          // Detach payment_id in historical purchases if purchases were not replaced
          if (!selected.has('purchases')) {
            this.db.run('UPDATE purchases SET payment_id = NULL;');
          }
          this.db.run('DELETE FROM payment_methods;');
        }
      }

      // 1. Categories
      if (selected.has('categories') && payload.data.categories) {
        payload.data.categories.forEach((cat, idx) => {
          const orderVal = cat.sortOrder ?? idx;
          const collapsedVal = cat.defaultCollapsed ? 1 : 0;
          const existingByName = queryOne<{ id: number }>(
            this.db,
            'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
            [cat.name.trim()]
          );
          if (existingByName) {
            execStmt(
              this.db,
              'UPDATE categories SET icon = ?, sort_order = ?, default_collapsed = ? WHERE id = ?',
              [cat.icon, orderVal, collapsedVal, existingByName.id]
            );
          } else {
            const existingById = queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM categories WHERE id = ?',
              [cat.id]
            );
            const targetId = existingById
              ? (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM categories')?.m ?? 0) + 1
              : cat.id;
            execStmt(
              this.db,
              'INSERT INTO categories (id, name, icon, sort_order, default_collapsed) VALUES (?, ?, ?, ?, ?)',
              [targetId, cat.name.trim(), cat.icon, orderVal, collapsedVal]
            );
          }
        });
      }

      // 2. Units
      if (selected.has('units') && payload.data.units) {
        for (const u of payload.data.units) {
          const existing = queryOne<{ id: number }>(
            this.db,
            'SELECT id FROM units WHERE abbr = ? COLLATE NOCASE OR name = ? COLLATE NOCASE',
            [u.abbr.trim(), u.name.trim()]
          );
          if (existing) {
            execStmt(
              this.db,
              'UPDATE units SET name = ?, abbr = ?, mode = ? WHERE id = ?',
              [u.name.trim(), u.abbr.trim(), u.mode, existing.id]
            );
          } else {
            const existingById = queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM units WHERE id = ?',
              [u.id]
            );
            const targetId = existingById
              ? (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM units')?.m ?? 0) + 1
              : u.id;
            execStmt(
              this.db,
              'INSERT INTO units (id, name, abbr, mode) VALUES (?, ?, ?, ?)',
              [targetId, u.name.trim(), u.abbr.trim(), u.mode]
            );
          }
        }
      }

      // 3. Payment Methods
      if (selected.has('payments') && payload.data.payments) {
        for (const p of payload.data.payments) {
          const existing = queryOne<{ id: number }>(
            this.db,
            'SELECT id FROM payment_methods WHERE name = ? COLLATE NOCASE',
            [p.name.trim()]
          );
          if (existing) {
            execStmt(
              this.db,
              'UPDATE payment_methods SET detail = ?, type = ?, icon = ? WHERE id = ?',
              [p.detail.trim(), p.type, p.icon, existing.id]
            );
          } else {
            const existingById = queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM payment_methods WHERE id = ?',
              [p.id]
            );
            const targetId = existingById
              ? (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM payment_methods')?.m ?? 0) + 1
              : p.id;
            execStmt(
              this.db,
              'INSERT INTO payment_methods (id, name, detail, type, icon) VALUES (?, ?, ?, ?, ?)',
              [targetId, p.name.trim(), p.detail.trim(), p.type, p.icon]
            );
          }
        }
      }

      // 4. Products
      const productRemap = new Map<number, number>();
      if (selected.has('products') && payload.data.products) {
        const fallbackCat = queryOne<{ id: number }>(
          this.db,
          'SELECT id FROM categories ORDER BY id ASC LIMIT 1'
        );
        const fallbackUnit = queryOne<{ id: number }>(
          this.db,
          'SELECT id FROM units ORDER BY id ASC LIMIT 1'
        );

        for (const prod of payload.data.products) {
          const catRow =
            queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
              [prod.category.trim()]
            ) ?? fallbackCat;
          const unitRow =
            queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM units WHERE abbr = ? COLLATE NOCASE',
              [prod.unit.trim()]
            ) ?? fallbackUnit;
          if (!catRow || !unitRow) continue;

          const existingById = queryOne<{ id: number }>(
            this.db,
            'SELECT id FROM products WHERE id = ?',
            [prod.id]
          );

          if (mode === 'merge' && existingById) {
            // Check if same name; if same name update, else insert with new ID and remap for lists
            const sameName = queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM products WHERE name = ? COLLATE NOCASE',
              [prod.name.trim()]
            );
            if (sameName) {
              execStmt(
                this.db,
                'UPDATE products SET brand = ?, category_id = ?, unit_id = ? WHERE id = ?',
                [prod.brand?.trim() || null, catRow.id, unitRow.id, sameName.id]
              );
              productRemap.set(prod.id, Number(sameName.id));
            } else {
              const nextId =
                (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM products')?.m ?? 0) + 1;
              execStmt(
                this.db,
                'INSERT INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
                [nextId, prod.name.trim(), prod.brand?.trim() || null, catRow.id, unitRow.id]
              );
              productRemap.set(prod.id, nextId);
            }
          } else {
            execStmt(
              this.db,
              'INSERT OR REPLACE INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
              [prod.id, prod.name.trim(), prod.brand?.trim() || null, catRow.id, unitRow.id]
            );
            productRemap.set(prod.id, prod.id);
          }
        }
      }

      // 5. Lists
      if (selected.has('lists') && payload.data.lists) {
        payload.data.lists.forEach((l, listIdx) => {
          execStmt(
            this.db,
            `INSERT OR REPLACE INTO shopping_lists (id, name, store, updated, budget, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [l.id, l.name.trim(), l.store.trim(), l.updated, normalizeBudget(l.budget), listIdx]
          );
          execStmt(this.db, 'DELETE FROM shopping_list_items WHERE list_id = ?', [l.id]);

          l.items.forEach((item, itemIdx) => {
            const targetProdId = productRemap.get(item.id) ?? item.id;
            const prodExists = queryOne<{ id: number }>(
              this.db,
              'SELECT id FROM products WHERE id = ?',
              [targetProdId]
            );
            if (!prodExists) return;

            execStmt(
              this.db,
              `INSERT OR REPLACE INTO shopping_list_items
               (list_id, product_id, qty, price, checked, sort_order)
               VALUES (?, ?, ?, ?, ?, ?)`,
              [l.id, targetProdId, item.qty, item.price, item.checked ? 1 : 0, itemIdx]
            );
          });
        });

        const firstList = queryOne<{ id: string }>(
          this.db,
          'SELECT id FROM shopping_lists ORDER BY sort_order ASC, rowid DESC LIMIT 1'
        );
        if (firstList) {
          execStmt(
            this.db,
            "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', ?)",
            [firstList.id]
          );
        }
      }

      // 6. Purchases
      if (selected.has('purchases') && payload.data.purchases) {
        for (const pur of payload.data.purchases) {
          const matchedPayment = queryOne<{ id: number }>(
            this.db,
            'SELECT id FROM payment_methods WHERE name = ? COLLATE NOCASE',
            [pur.payment.trim()]
          );
          const existingPur = queryOne<{ id: number }>(
            this.db,
            'SELECT id FROM purchases WHERE id = ?',
            [pur.id]
          );

          const targetPurId =
            mode === 'merge' && existingPur
              ? (queryOne<{ m: number }>(this.db, 'SELECT COALESCE(MAX(id), 0) AS m FROM purchases')?.m ?? 0) + 1
              : pur.id;

          execStmt(
            this.db,
            `INSERT INTO purchases
             (id, store, date_iso, date_br, payment_name, payment_id, payment_icon, total, budget, list_name)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              targetPurId,
              pur.store.trim(),
              pur.dateISO,
              pur.date || formatISOToBR(pur.dateISO),
              pur.payment.trim(),
              matchedPayment ? Number(matchedPayment.id) : null,
              pur.paymentIcon,
              pur.total,
              normalizeBudget(pur.budget),
              pur.listName?.trim() || null,
            ]
          );

          for (const item of pur.items) {
            execStmt(
              this.db,
              'INSERT INTO purchase_items (purchase_id, name, subtotal) VALUES (?, ?, ?)',
              [targetPurId, item.name, item.subtotal]
            );
          }
        }
      }
    });

    this.persist();
  }
}

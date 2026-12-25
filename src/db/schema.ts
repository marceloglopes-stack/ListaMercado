import type { Database } from 'sql.js';
import type {
  Category,
  PaymentMethod,
  Product,
  PurchaseRecord,
  ShoppingList,
  UnitOfMeasure,
} from '../types';
import { formatISOToBR } from '../utils/format';
import {
  LEGACY_STORAGE_KEY,
  execStmt,
  normalizeBudget,
  queryAll,
  queryOne,
  runInTransaction,
} from './core';

export const SCHEMA_SQL = `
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

export function ensureSchemaColumns(db: Database): void {
  const categoryCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(categories)').map((c) =>
    String(c.name)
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

  const listCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(shopping_lists)').map((c) =>
    String(c.name)
  );
  if (listCols.length > 0 && !listCols.includes('budget')) {
    db.run('ALTER TABLE shopping_lists ADD COLUMN budget REAL;');
  }

  const purchaseCols = queryAll<{ name: string }>(db, 'PRAGMA table_info(purchases)').map((c) =>
    String(c.name)
  );
  if (purchaseCols.length > 0 && !purchaseCols.includes('budget')) {
    db.run('ALTER TABLE purchases ADD COLUMN budget REAL;');
  }
  if (purchaseCols.length > 0 && !purchaseCols.includes('list_name')) {
    db.run('ALTER TABLE purchases ADD COLUMN list_name TEXT;');
  }
}

export interface SnapshotData {
  categories: Category[];
  units: UnitOfMeasure[];
  payments: PaymentMethod[];
  products: Product[];
  lists: ShoppingList[];
  purchases: PurchaseRecord[];
  activeListId: string;
}

export function seedSnapshotIntoDb(db: Database, snapshot: SnapshotData): void {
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
      const catId = categoryIdByName.get(prod.category.trim().toLowerCase()) ?? fallbackCatId;
      let unitId = unitIdByAbbr.get(prod.unit.trim().toLowerCase());
      if (unitId === undefined) {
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
        [
          list.id,
          list.name.trim(),
          list.store.trim(),
          list.updated,
          normalizeBudget(list.budget),
          listIdx,
        ]
      );

      list.items.forEach((item, itemIdx) => {
        if (!knownProductIds.has(item.id)) {
          const catId = categoryIdByName.get(item.category.trim().toLowerCase()) ?? fallbackCatId;
          const unitId = unitIdByAbbr.get(item.unit.trim().toLowerCase()) ?? fallbackUnitId;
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
        queryOne<{ id: number }>(db, 'SELECT id FROM payment_methods WHERE id = ?', [
          matchedPaymentId,
        ])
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

export function tryLoadLegacySnapshot(): SnapshotData | null {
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

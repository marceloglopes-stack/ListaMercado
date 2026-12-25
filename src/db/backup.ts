import type { Database } from 'sql.js';
import type {
  BackupPayload,
  BackupSectionKey,
  Category,
  PaymentMethod,
  Product,
  PurchaseRecord,
  ShoppingList,
  UnitOfMeasure,
} from '../types';
import { formatISOToBR } from '../utils/format';
import {
  execStmt,
  getSqlModule,
  normalizeBudget,
  queryOne,
  runInTransaction,
} from './core';
import { SCHEMA_SQL, ensureSchemaColumns } from './schema';

export interface BackupDataReader {
  getAllCategories(): Category[];
  getAllUnits(): UnitOfMeasure[];
  getAllPayments(): PaymentMethod[];
  getAllProducts(): Product[];
  getAllLists(): ShoppingList[];
  getAllPurchases(): PurchaseRecord[];
}

export function resolveExportDependencies(sections: BackupSectionKey[]): BackupSectionKey[] {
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

export function buildBackupPayload(
  reader: BackupDataReader,
  requestedSections: BackupSectionKey[]
): BackupPayload {
  const sections = resolveExportDependencies(requestedSections);
  const data: BackupPayload['data'] = {};

  if (sections.includes('categories')) data.categories = reader.getAllCategories();
  if (sections.includes('units')) data.units = reader.getAllUnits();
  if (sections.includes('payments')) data.payments = reader.getAllPayments();
  if (sections.includes('products')) data.products = reader.getAllProducts();
  if (sections.includes('lists')) data.lists = reader.getAllLists();
  if (sections.includes('purchases')) data.purchases = reader.getAllPurchases();

  return {
    app: 'Mercado em Dia',
    version: 1,
    exportedAt: new Date().toISOString(),
    sections,
    data,
  };
}

export async function exportSQLiteBytes(
  reader: BackupDataReader,
  requestedSections: BackupSectionKey[]
): Promise<Uint8Array> {
  const SQL = await getSqlModule();
  const payload = buildBackupPayload(reader, requestedSections);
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

export async function parseBackupFileData(
  file: File,
  wrapDatabase: (db: Database) => BackupDataReader
): Promise<{ format: 'json' | 'sqlite'; payload: BackupPayload }> {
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
      const reader = wrapDatabase(tempDb);
      const metaRow = queryOne<{ value: string }>(
        tempDb,
        "SELECT value FROM app_meta WHERE key = 'backup_sections'"
      );
      const declaredSections = metaRow
        ? (JSON.parse(metaRow.value) as BackupSectionKey[])
        : null;

      const categories = reader.getAllCategories();
      const units = reader.getAllUnits();
      const payments = reader.getAllPayments();
      const products = reader.getAllProducts();
      const lists = reader.getAllLists();
      const purchases = reader.getAllPurchases();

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

export function restoreBackupIntoDb(
  db: Database,
  payload: BackupPayload,
  selected: Set<BackupSectionKey>,
  mode: 'merge' | 'replace'
): void {
  runInTransaction(db, () => {
    if (mode === 'replace') {
      if (selected.has('purchases')) {
        db.run('DELETE FROM purchase_items;');
        db.run('DELETE FROM purchases;');
      }
      if (selected.has('lists')) {
        db.run('DELETE FROM shopping_list_items;');
        db.run('DELETE FROM shopping_lists;');
      }
      if (selected.has('products')) {
        db.run('DELETE FROM shopping_list_items;');
        db.run('DELETE FROM products;');
      }
      if (selected.has('categories')) {
        if (!selected.has('products')) {
          db.run('DELETE FROM shopping_list_items;');
          db.run('DELETE FROM products;');
        }
        db.run('DELETE FROM categories;');
      }
      if (selected.has('units')) {
        if (!selected.has('products')) {
          db.run('DELETE FROM shopping_list_items;');
          db.run('DELETE FROM products;');
        }
        db.run('DELETE FROM units;');
      }
      if (selected.has('payments')) {
        if (!selected.has('purchases')) {
          db.run('UPDATE purchases SET payment_id = NULL;');
        }
        db.run('DELETE FROM payment_methods;');
      }
    }

    if (selected.has('categories') && payload.data.categories) {
      payload.data.categories.forEach((cat, idx) => {
        const orderVal = cat.sortOrder ?? idx;
        const collapsedVal = cat.defaultCollapsed ? 1 : 0;
        const existingByName = queryOne<{ id: number }>(
          db,
          'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
          [cat.name.trim()]
        );
        if (existingByName) {
          execStmt(
            db,
            'UPDATE categories SET icon = ?, sort_order = ?, default_collapsed = ? WHERE id = ?',
            [cat.icon, orderVal, collapsedVal, existingByName.id]
          );
        } else {
          const existingById = queryOne<{ id: number }>(
            db,
            'SELECT id FROM categories WHERE id = ?',
            [cat.id]
          );
          const targetId = existingById
            ? (queryOne<{ m: number }>(db, 'SELECT COALESCE(MAX(id), 0) AS m FROM categories')?.m ?? 0) + 1
            : cat.id;
          execStmt(
            db,
            'INSERT INTO categories (id, name, icon, sort_order, default_collapsed) VALUES (?, ?, ?, ?, ?)',
            [targetId, cat.name.trim(), cat.icon, orderVal, collapsedVal]
          );
        }
      });
    }

    if (selected.has('units') && payload.data.units) {
      for (const u of payload.data.units) {
        const existing = queryOne<{ id: number }>(
          db,
          'SELECT id FROM units WHERE abbr = ? COLLATE NOCASE OR name = ? COLLATE NOCASE',
          [u.abbr.trim(), u.name.trim()]
        );
        if (existing) {
          execStmt(
            db,
            'UPDATE units SET name = ?, abbr = ?, mode = ? WHERE id = ?',
            [u.name.trim(), u.abbr.trim(), u.mode, existing.id]
          );
        } else {
          const existingById = queryOne<{ id: number }>(db, 'SELECT id FROM units WHERE id = ?', [
            u.id,
          ]);
          const targetId = existingById
            ? (queryOne<{ m: number }>(db, 'SELECT COALESCE(MAX(id), 0) AS m FROM units')?.m ?? 0) + 1
            : u.id;
          execStmt(db, 'INSERT INTO units (id, name, abbr, mode) VALUES (?, ?, ?, ?)', [
            targetId,
            u.name.trim(),
            u.abbr.trim(),
            u.mode,
          ]);
        }
      }
    }

    if (selected.has('payments') && payload.data.payments) {
      for (const p of payload.data.payments) {
        const existing = queryOne<{ id: number }>(
          db,
          'SELECT id FROM payment_methods WHERE name = ? COLLATE NOCASE',
          [p.name.trim()]
        );
        if (existing) {
          execStmt(
            db,
            'UPDATE payment_methods SET detail = ?, type = ?, icon = ? WHERE id = ?',
            [p.detail.trim(), p.type, p.icon, existing.id]
          );
        } else {
          const existingById = queryOne<{ id: number }>(
            db,
            'SELECT id FROM payment_methods WHERE id = ?',
            [p.id]
          );
          const targetId = existingById
            ? (queryOne<{ m: number }>(db, 'SELECT COALESCE(MAX(id), 0) AS m FROM payment_methods')?.m ?? 0) + 1
            : p.id;
          execStmt(
            db,
            'INSERT INTO payment_methods (id, name, detail, type, icon) VALUES (?, ?, ?, ?, ?)',
            [targetId, p.name.trim(), p.detail.trim(), p.type, p.icon]
          );
        }
      }
    }

    const productRemap = new Map<number, number>();
    if (selected.has('products') && payload.data.products) {
      const fallbackCat = queryOne<{ id: number }>(
        db,
        'SELECT id FROM categories ORDER BY id ASC LIMIT 1'
      );
      const fallbackUnit = queryOne<{ id: number }>(
        db,
        'SELECT id FROM units ORDER BY id ASC LIMIT 1'
      );

      for (const prod of payload.data.products) {
        const catRow =
          queryOne<{ id: number }>(
            db,
            'SELECT id FROM categories WHERE name = ? COLLATE NOCASE',
            [prod.category.trim()]
          ) ?? fallbackCat;
        const unitRow =
          queryOne<{ id: number }>(db, 'SELECT id FROM units WHERE abbr = ? COLLATE NOCASE', [
            prod.unit.trim(),
          ]) ?? fallbackUnit;
        if (!catRow || !unitRow) continue;

        const existingById = queryOne<{ id: number }>(db, 'SELECT id FROM products WHERE id = ?', [
          prod.id,
        ]);

        if (mode === 'merge' && existingById) {
          const sameName = queryOne<{ id: number }>(
            db,
            'SELECT id FROM products WHERE name = ? COLLATE NOCASE',
            [prod.name.trim()]
          );
          if (sameName) {
            execStmt(
              db,
              'UPDATE products SET brand = ?, category_id = ?, unit_id = ? WHERE id = ?',
              [prod.brand?.trim() || null, catRow.id, unitRow.id, sameName.id]
            );
            productRemap.set(prod.id, Number(sameName.id));
          } else {
            const nextId =
              (queryOne<{ m: number }>(db, 'SELECT COALESCE(MAX(id), 0) AS m FROM products')?.m ?? 0) + 1;
            execStmt(
              db,
              'INSERT INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
              [nextId, prod.name.trim(), prod.brand?.trim() || null, catRow.id, unitRow.id]
            );
            productRemap.set(prod.id, nextId);
          }
        } else {
          execStmt(
            db,
            'INSERT OR REPLACE INTO products (id, name, brand, category_id, unit_id) VALUES (?, ?, ?, ?, ?)',
            [prod.id, prod.name.trim(), prod.brand?.trim() || null, catRow.id, unitRow.id]
          );
          productRemap.set(prod.id, prod.id);
        }
      }
    }

    if (selected.has('lists') && payload.data.lists) {
      payload.data.lists.forEach((l, listIdx) => {
        execStmt(
          db,
          `INSERT OR REPLACE INTO shopping_lists (id, name, store, updated, budget, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [l.id, l.name.trim(), l.store.trim(), l.updated, normalizeBudget(l.budget), listIdx]
        );
        execStmt(db, 'DELETE FROM shopping_list_items WHERE list_id = ?', [l.id]);

        l.items.forEach((item, itemIdx) => {
          const targetProdId = productRemap.get(item.id) ?? item.id;
          const prodExists = queryOne<{ id: number }>(db, 'SELECT id FROM products WHERE id = ?', [
            targetProdId,
          ]);
          if (!prodExists) return;

          execStmt(
            db,
            `INSERT OR REPLACE INTO shopping_list_items
             (list_id, product_id, qty, price, checked, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [l.id, targetProdId, item.qty, item.price, item.checked ? 1 : 0, itemIdx]
          );
        });
      });

      const firstList = queryOne<{ id: string }>(
        db,
        'SELECT id FROM shopping_lists ORDER BY sort_order ASC, rowid DESC LIMIT 1'
      );
      if (firstList) {
        execStmt(
          db,
          "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('activeListId', ?)",
          [firstList.id]
        );
      }
    }

    if (selected.has('purchases') && payload.data.purchases) {
      for (const pur of payload.data.purchases) {
        const matchedPayment = queryOne<{ id: number }>(
          db,
          'SELECT id FROM payment_methods WHERE name = ? COLLATE NOCASE',
          [pur.payment.trim()]
        );
        const existingPur = queryOne<{ id: number }>(db, 'SELECT id FROM purchases WHERE id = ?', [
          pur.id,
        ]);

        const targetPurId =
          mode === 'merge' && existingPur
            ? (queryOne<{ m: number }>(db, 'SELECT COALESCE(MAX(id), 0) AS m FROM purchases')?.m ?? 0) + 1
            : pur.id;

        execStmt(
          db,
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
            db,
            'INSERT INTO purchase_items (purchase_id, name, subtotal) VALUES (?, ?, ?)',
            [targetPurId, item.name, item.subtotal]
          );
        }
      }
    }
  });
}

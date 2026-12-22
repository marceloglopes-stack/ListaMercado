import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppIcon } from '../components/AppIcon';
import {
  DatabaseLoadError,
  FeiraFacilDB,
  base64ToUint8,
  isStandaloneMode,
} from '../db/sqlite';
import type {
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
  ScreenRoute,
  ShoppingList,
  ShoppingListItem,
  UnitCountingMode,
  UnitOfMeasure,
} from '../types';
import {
  deleteAutoBackupSnapshot,
  formatSnapshotDateTime,
  getAutoBackupStorageKB,
  isAutoBackupEnabled as readAutoBackupEnabled,
  loadAutoBackupSnapshots,
  setAutoBackupEnabled as writeAutoBackupEnabled,
} from '../utils/autoBackup';

interface AppDataState {
  lists: ShoppingList[];
  activeListId: string;
  products: Product[];
  categories: Category[];
  units: UnitOfMeasure[];
  payments: PaymentMethod[];
  purchases: PurchaseRecord[];
  storageKB: number;
}

const EMPTY_STATE: AppDataState = {
  lists: [],
  activeListId: '',
  products: [],
  categories: [],
  units: [],
  payments: [],
  purchases: [],
  storageKB: 0,
};

interface AppContextValue {
  dbReady: boolean;
  dbError: string | null;
  route: ScreenRoute;
  navigate: (to: ScreenRoute) => void;

  lists: ShoppingList[];
  activeListId: string;
  activeList: ShoppingList | undefined;
  setActiveListId: (id: string) => void;
  products: Product[];
  categories: Category[];
  units: UnitOfMeasure[];
  payments: PaymentMethod[];
  purchases: PurchaseRecord[];
  storageKB: number;

  // Edit state
  editingList: ShoppingList | null;
  editingProduct: Product | null;
  editingCategory: Category | null;
  editingUnit: UnitOfMeasure | null;
  editingPayment: PaymentMethod | null;
  startNewList: () => void;
  startEditList: (list: ShoppingList) => void;
  startNewProduct: () => void;
  startEditProduct: (product: Product) => void;
  startNewCategory: () => void;
  startEditCategory: (category: Category) => void;
  startNewUnit: () => void;
  startEditUnit: (unit: UnitOfMeasure) => void;
  startNewPayment: () => void;
  startEditPayment: (payment: PaymentMethod) => void;

  // Lists & Shopping
  createList: (name: string, store: string, items: ShoppingListItem[], budget?: number) => string;
  updateList: (
    listId: string,
    name: string,
    store: string,
    items: ShoppingListItem[],
    budget?: number
  ) => void;
  updateListMeta: (listId: string, name: string, store: string, budget?: number) => void;
  checkDeleteList: (listId: string) => DeleteCheckResult;
  deleteList: (listId: string) => void;
  addProductToList: (listId: string, product: Product, qty?: number) => void;
  removeItemFromList: (listId: string, itemId: number) => void;
  updateListItemQty: (listId: string, itemId: number, qty: number) => void;
  toggleListItemChecked: (listId: string, itemId: number) => void;
  updateListItemEntry: (listId: string, itemId: number, qty: number, price: number) => void;
  updateListStore: (listId: string, store: string) => void;
  updateListBudget: (listId: string, budget?: number) => void;

  // Purchases
  registerPurchase: (params: {
    listId: string;
    store: string;
    dateISO: string;
    payment: PaymentMethod;
    total: number;
    budget?: number;
    listName?: string;
    items: PurchaseRecordItem[];
  }) => void;
  deletePurchase: (id: number) => void;

  // Products
  addProduct: (params: { name: string; brand?: string; category: string; unit: string }) => Product;
  updateProduct: (
    id: number,
    params: { name: string; brand?: string; category: string; unit: string }
  ) => void;
  checkDeleteProduct: (id: number) => DeleteCheckResult;
  deleteProduct: (id: number) => void;

  // Categories
  addCategory: (params: { name: string; icon: string; defaultCollapsed?: boolean }) => void;
  updateCategory: (
    id: number,
    params: { name: string; icon: string; defaultCollapsed?: boolean }
  ) => void;
  reorderCategories: (orderedIds: number[]) => void;
  setCategoriesPresentation: (mode: 'expanded' | 'collapsed' | 'first-open') => void;
  checkDeleteCategory: (id: number) => DeleteCheckResult;
  deleteCategory: (id: number, reassignTargetCategoryId?: number) => void;

  // Units
  addUnit: (params: { name: string; abbr: string; mode: UnitCountingMode }) => void;
  updateUnit: (id: number, params: { name: string; abbr: string; mode: UnitCountingMode }) => void;
  checkDeleteUnit: (id: number) => DeleteCheckResult;
  deleteUnit: (id: number, reassignTargetUnitId?: number) => void;

  // Payments
  addPayment: (params: { name: string; detail: string; type: PaymentType; icon: string }) => void;
  updatePayment: (
    id: number,
    params: { name: string; detail: string; type: PaymentType; icon: string }
  ) => void;
  checkDeletePayment: (id: number) => DeleteCheckResult;
  deletePayment: (id: number) => void;

  // Backup & Restore
  isInstalledMode: boolean;
  autoBackupEnabled: boolean;
  autoBackups: AutoBackupSnapshot[];
  autoBackupSizeKB: number;
  toggleAutoBackup: (enabled: boolean) => void;
  createManualSnapshot: () => AutoBackupSnapshot | null;
  restoreFromSnapshot: (snapshot: AutoBackupSnapshot, mode: 'merge' | 'replace') => void;
  deleteAutoBackup: (id: string) => void;
  exportBackupJSON: (sections: BackupSectionKey[]) => string;
  exportBackupSQLite: (sections: BackupSectionKey[]) => Promise<Uint8Array>;
  parseBackupFile: (file: File) => Promise<{ format: 'json' | 'sqlite'; payload: BackupPayload }>;
  restoreBackup: (
    payload: BackupPayload,
    selectedSections: BackupSectionKey[],
    mode: 'merge' | 'replace'
  ) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dbRef = useRef<FeiraFacilDB | null>(null);
  const autoSaveTimerRef = useRef<number | null>(null);
  const bootedRef = useRef(false);
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [dbLoadError, setDbLoadError] = useState<DatabaseLoadError | null>(null);
  const [confirmCleanReset, setConfirmCleanReset] = useState(false);
  const [recoveryBusy, setRecoveryBusy] = useState(false);
  const [state, setState] = useState<AppDataState>(EMPTY_STATE);
  const [route, setRoute] = useState<ScreenRoute>('lists');

  const [isInstalledMode, setIsInstalledMode] = useState<boolean>(() => isStandaloneMode());
  const [autoBackupEnabled, setAutoBackupEnabledState] = useState<boolean>(() =>
    readAutoBackupEnabled(isStandaloneMode())
  );
  const [autoBackups, setAutoBackups] = useState<AutoBackupSnapshot[]>(() =>
    loadAutoBackupSnapshots(isStandaloneMode())
  );
  const [autoBackupSizeKB, setAutoBackupSizeKB] = useState<number>(() =>
    getAutoBackupStorageKB(isStandaloneMode())
  );

  const [editingList, setEditingList] = useState<ShoppingList | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingUnit, setEditingUnit] = useState<UnitOfMeasure | null>(null);
  const [editingPayment, setEditingPayment] = useState<PaymentMethod | null>(null);

  const refreshAutoBackups = useCallback((installed: boolean) => {
    setAutoBackups(loadAutoBackupSnapshots(installed));
    setAutoBackupSizeKB(getAutoBackupStorageKB(installed));
    setAutoBackupEnabledState(readAutoBackupEnabled(installed));
  }, []);

  const scheduleAutoSnapshot = useCallback((db: FeiraFacilDB) => {
    const installed = db.getDbMode() === 'installed';
    if (!readAutoBackupEnabled(installed)) return;
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      if (dbRef.current !== db) return;
      try {
        db.captureSnapshot('auto');
        refreshAutoBackups(installed);
      } catch {
        // Ignore auto-backup failure so normal usage is never interrupted
      }
    }, 1500);
  }, [refreshAutoBackups]);

  const syncFromDb = useCallback(
    (options?: { skipAutoSnapshot?: boolean }) => {
      const db = dbRef.current;
      if (!db) return;
      const lists = db.getAllLists();
      const rawActive = db.getActiveListId();
      const activeListId = lists.some((l) => l.id === rawActive)
        ? rawActive
        : lists[0]?.id ?? '';
      setState({
        lists,
        activeListId,
        products: db.getAllProducts(),
        categories: db.getAllCategories(),
        units: db.getAllUnits(),
        payments: db.getAllPayments(),
        purchases: db.getAllPurchases(),
        storageKB: db.getStorageStats().sizeKB,
      });
      const installed = db.getDbMode() === 'installed';
      setIsInstalledMode(installed);
      if (bootedRef.current && !options?.skipAutoSnapshot) {
        scheduleAutoSnapshot(db);
      }
    },
    [scheduleAutoSnapshot]
  );

  useEffect(() => {
    let cancelled = false;
    FeiraFacilDB.create()
      .then((instance) => {
        if (cancelled) return;
        dbRef.current = instance;
        const installed = instance.getDbMode() === 'installed';
        setIsInstalledMode(installed);
        setDbLoadError(null);
        setDbError(null);
        syncFromDb({ skipAutoSnapshot: true });
        refreshAutoBackups(installed);
        bootedRef.current = true;
        setDbReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof DatabaseLoadError) {
          setIsInstalledMode(err.isInstalled);
          refreshAutoBackups(err.isInstalled);
          setDbLoadError(err);
          setDbError(err.message);
        } else {
          setDbError(
            err instanceof Error
              ? err.message
              : 'Não foi possível inicializar a base de dados SQLite.'
          );
        }
      });

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (!e.matches) return;
      FeiraFacilDB.create({ isInstalled: true })
        .then((installedInstance) => {
          if (cancelled) return;
          dbRef.current = installedInstance;
          setIsInstalledMode(true);
          setDbLoadError(null);
          setDbError(null);
          setEditingList(null);
          setEditingProduct(null);
          setEditingCategory(null);
          setEditingUnit(null);
          setEditingPayment(null);
          setRoute('lists');
          syncFromDb({ skipAutoSnapshot: true });
          refreshAutoBackups(true);
          bootedRef.current = true;
          setDbReady(true);
        })
        .catch((err) => {
          if (err instanceof DatabaseLoadError) {
            setIsInstalledMode(true);
            refreshAutoBackups(true);
            setDbLoadError(err);
            setDbError(err.message);
          }
        });
    };
    mediaQuery.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      cancelled = true;
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
      }
      mediaQuery.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, [syncFromDb, refreshAutoBackups]);

  const requireDb = (): FeiraFacilDB => {
    if (!dbRef.current) {
      throw new Error('Base de dados ainda não está pronta.');
    }
    return dbRef.current;
  };

  const navigate = (to: ScreenRoute) => {
    if (to !== 'new-list') setEditingList(null);
    if (to !== 'new-product') setEditingProduct(null);
    if (to !== 'new-category') setEditingCategory(null);
    if (to !== 'new-unit') setEditingUnit(null);
    if (to !== 'new-payment') setEditingPayment(null);
    setRoute(to);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startNewList = () => {
    setEditingList(null);
    setRoute('new-list');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startEditList = (list: ShoppingList) => {
    setEditingList(list);
    setRoute('new-list');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startNewProduct = () => {
    setEditingProduct(null);
    setRoute('new-product');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startEditProduct = (product: Product) => {
    setEditingProduct(product);
    setRoute('new-product');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startNewCategory = () => {
    setEditingCategory(null);
    setRoute('new-category');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startEditCategory = (category: Category) => {
    setEditingCategory(category);
    setRoute('new-category');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startNewUnit = () => {
    setEditingUnit(null);
    setRoute('new-unit');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startEditUnit = (unit: UnitOfMeasure) => {
    setEditingUnit(unit);
    setRoute('new-unit');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startNewPayment = () => {
    setEditingPayment(null);
    setRoute('new-payment');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const startEditPayment = (payment: PaymentMethod) => {
    setEditingPayment(payment);
    setRoute('new-payment');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const activeList = useMemo(
    () => state.lists.find((l) => l.id === state.activeListId) ?? state.lists[0],
    [state.lists, state.activeListId]
  );

  const setActiveListId = (id: string) => {
    requireDb().setActiveListId(id);
    syncFromDb();
  };

  const createList = (
    name: string,
    store: string,
    items: ShoppingListItem[],
    budget?: number
  ): string => {
    const newId = requireDb().createList(name, store, items, budget);
    syncFromDb();
    return newId;
  };

  const updateList = (
    listId: string,
    name: string,
    store: string,
    items: ShoppingListItem[],
    budget?: number
  ) => {
    requireDb().updateList(listId, name, store, items, budget);
    syncFromDb();
  };

  const updateListMeta = (listId: string, name: string, store: string, budget?: number) => {
    requireDb().updateListMeta(listId, name, store, budget);
    syncFromDb();
  };

  const checkDeleteList = (listId: string): DeleteCheckResult => {
    return requireDb().checkDeleteList(listId);
  };

  const deleteList = (listId: string) => {
    requireDb().deleteListCascade(listId);
    syncFromDb();
  };

  const addProductToList = (listId: string, product: Product, qty = 1) => {
    requireDb().addProductToList(listId, product, qty);
    syncFromDb();
  };

  const removeItemFromList = (listId: string, itemId: number) => {
    requireDb().removeItemFromList(listId, itemId);
    syncFromDb();
  };

  const updateListItemQty = (listId: string, itemId: number, qty: number) => {
    requireDb().updateListItemQty(listId, itemId, qty);
    syncFromDb();
  };

  const toggleListItemChecked = (listId: string, itemId: number) => {
    requireDb().toggleListItemChecked(listId, itemId);
    syncFromDb();
  };

  const updateListItemEntry = (listId: string, itemId: number, qty: number, price: number) => {
    requireDb().updateListItemEntry(listId, itemId, qty, price);
    syncFromDb();
  };

  const updateListStore = (listId: string, store: string) => {
    requireDb().updateListStore(listId, store);
    syncFromDb();
  };

  const updateListBudget = (listId: string, budget?: number) => {
    requireDb().updateListBudget(listId, budget);
    syncFromDb();
  };

  const registerPurchase: AppContextValue['registerPurchase'] = (params) => {
    requireDb().registerPurchase(params);
    syncFromDb();
  };

  const deletePurchase: AppContextValue['deletePurchase'] = (id) => {
    requireDb().deletePurchase(id);
    syncFromDb();
  };

  const addProduct: AppContextValue['addProduct'] = (params) => {
    const created = requireDb().addProduct(params);
    syncFromDb();
    return created;
  };

  const updateProduct: AppContextValue['updateProduct'] = (id, params) => {
    requireDb().updateProduct(id, params);
    syncFromDb();
  };

  const checkDeleteProduct = (id: number): DeleteCheckResult => {
    return requireDb().checkDeleteProduct(id);
  };

  const deleteProduct = (id: number) => {
    requireDb().deleteProductWithCascade(id);
    syncFromDb();
  };

  const addCategory: AppContextValue['addCategory'] = (params) => {
    requireDb().addCategory(params);
    syncFromDb();
  };

  const updateCategory: AppContextValue['updateCategory'] = (id, params) => {
    requireDb().updateCategory(id, params);
    syncFromDb();
  };

  const reorderCategories: AppContextValue['reorderCategories'] = (orderedIds) => {
    requireDb().reorderCategories(orderedIds);
    syncFromDb();
  };

  const setCategoriesPresentation: AppContextValue['setCategoriesPresentation'] = (mode) => {
    requireDb().setCategoriesPresentation(mode);
    syncFromDb();
  };

  const checkDeleteCategory = (id: number): DeleteCheckResult => {
    return requireDb().checkDeleteCategory(id);
  };

  const deleteCategory = (id: number, reassignTargetCategoryId?: number) => {
    requireDb().reassignAndDeleteCategory(id, reassignTargetCategoryId);
    syncFromDb();
  };

  const addUnit: AppContextValue['addUnit'] = (params) => {
    requireDb().addUnit(params);
    syncFromDb();
  };

  const updateUnit: AppContextValue['updateUnit'] = (id, params) => {
    requireDb().updateUnit(id, params);
    syncFromDb();
  };

  const checkDeleteUnit = (id: number): DeleteCheckResult => {
    return requireDb().checkDeleteUnit(id);
  };

  const deleteUnit = (id: number, reassignTargetUnitId?: number) => {
    requireDb().reassignAndDeleteUnit(id, reassignTargetUnitId);
    syncFromDb();
  };

  const addPayment: AppContextValue['addPayment'] = (params) => {
    requireDb().addPayment(params);
    syncFromDb();
  };

  const updatePayment: AppContextValue['updatePayment'] = (id, params) => {
    requireDb().updatePayment(id, params);
    syncFromDb();
  };

  const checkDeletePayment = (id: number): DeleteCheckResult => {
    return requireDb().checkDeletePayment(id);
  };

  const deletePayment = (id: number) => {
    requireDb().deletePayment(id);
    syncFromDb();
  };

  const exportBackupJSON = (sections: BackupSectionKey[]): string => {
    const payload = requireDb().buildBackupPayload(sections);
    return JSON.stringify(payload, null, 2);
  };

  const exportBackupSQLite = async (sections: BackupSectionKey[]): Promise<Uint8Array> => {
    return requireDb().exportBackupSQLite(sections);
  };

  const parseBackupFile = async (
    file: File
  ): Promise<{ format: 'json' | 'sqlite'; payload: BackupPayload }> => {
    return requireDb().parseBackupFile(file);
  };

  const toggleAutoBackup = (enabled: boolean) => {
    const db = requireDb();
    const installed = db.getDbMode() === 'installed';
    writeAutoBackupEnabled(installed, enabled);
    setAutoBackupEnabledState(enabled);
    if (enabled) {
      try {
        db.captureSnapshot('auto');
      } catch {
        // Ignore snapshot failure
      }
      refreshAutoBackups(installed);
    }
  };

  const createManualSnapshot = (): AutoBackupSnapshot | null => {
    const db = requireDb();
    const { saved } = db.captureSnapshot('manual');
    refreshAutoBackups(db.getDbMode() === 'installed');
    return saved;
  };

  const restoreFromSnapshot = (snapshot: AutoBackupSnapshot, mode: 'merge' | 'replace') => {
    const db = requireDb();
    db.restoreBackup(snapshot.payload, snapshot.payload.sections, mode);
    syncFromDb({ skipAutoSnapshot: true });
    refreshAutoBackups(db.getDbMode() === 'installed');
  };

  const deleteAutoBackup = (id: string) => {
    const db = requireDb();
    const installed = db.getDbMode() === 'installed';
    const next = deleteAutoBackupSnapshot(installed, id);
    setAutoBackups(next);
    setAutoBackupSizeKB(getAutoBackupStorageKB(installed));
  };

  const restoreBackup = (
    payload: BackupPayload,
    selectedSections: BackupSectionKey[],
    mode: 'merge' | 'replace'
  ) => {
    const db = requireDb();
    db.restoreBackup(payload, selectedSections, mode);
    syncFromDb({ skipAutoSnapshot: true });
    refreshAutoBackups(db.getDbMode() === 'installed');
  };

  const handleDownloadRawEmergency = () => {
    if (!dbLoadError) return;
    const bytes = base64ToUint8(dbLoadError.rawBase64);
    const copy = new Uint8Array(bytes);
    const blob = new Blob([copy], { type: 'application/x-sqlite3' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `mercado-em-dia-recuperacao-${new Date().toISOString().slice(0, 10)}.sqlite`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleRecoverFromSnapshot = async (snapshot: AutoBackupSnapshot) => {
    if (!dbLoadError) return;
    setRecoveryBusy(true);
    try {
      const recovered = await FeiraFacilDB.restoreFromEmergencySnapshot(
        dbLoadError.isInstalled,
        snapshot.payload
      );
      dbRef.current = recovered;
      setDbLoadError(null);
      setDbError(null);
      setConfirmCleanReset(false);
      syncFromDb({ skipAutoSnapshot: true });
      refreshAutoBackups(dbLoadError.isInstalled);
      bootedRef.current = true;
      setDbReady(true);
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Não foi possível restaurar o backup automático.'
      );
    } finally {
      setRecoveryBusy(false);
    }
  };

  const handleResetCleanDatabase = async () => {
    if (!dbLoadError) return;
    setRecoveryBusy(true);
    try {
      const fresh = await FeiraFacilDB.createClean(dbLoadError.isInstalled);
      dbRef.current = fresh;
      setDbLoadError(null);
      setDbError(null);
      setConfirmCleanReset(false);
      syncFromDb({ skipAutoSnapshot: true });
      refreshAutoBackups(dbLoadError.isInstalled);
      bootedRef.current = true;
      setDbReady(true);
    } finally {
      setRecoveryBusy(false);
    }
  };

  if (dbError) {
    const latestSnapshot = autoBackups[0];
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-light-surface-container-lowest rounded-xl p-6 shadow-sm border border-light-outline-variant/50 flex flex-col gap-4">
          <div className="flex flex-col items-center gap-2 text-center">
            <span className="w-12 h-12 rounded-full bg-light-error-container text-light-error flex items-center justify-center">
              <AppIcon name="warning" size={26} />
            </span>
            <h1 className="font-headline text-headline-md">Erro ao abrir banco local</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">{dbError}</p>
          </div>

          {dbLoadError && (
            <div className="flex flex-col gap-2.5 pt-2 border-t border-light-outline-variant/40">
              <button
                type="button"
                onClick={handleDownloadRawEmergency}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container cursor-pointer"
              >
                <AppIcon name="download" size={18} />
                <span>Baixar arquivo salvo (.sqlite)</span>
              </button>

              {latestSnapshot && (
                <button
                  type="button"
                  disabled={recoveryBusy}
                  onClick={() => handleRecoverFromSnapshot(latestSnapshot)}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container disabled:opacity-50 cursor-pointer px-4"
                >
                  <AppIcon name="restore" size={18} />
                  <span>
                    Restaurar backup de {formatSnapshotDateTime(latestSnapshot.createdAt)}
                  </span>
                </button>
              )}

              {!confirmCleanReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmCleanReset(true)}
                  className="w-full min-h-[40px] rounded-full text-light-error font-label text-label-md hover:bg-light-error-container/30 cursor-pointer"
                >
                  Iniciar com base limpa
                </button>
              ) : (
                <div className="rounded-lg bg-light-error-container/40 p-3 flex flex-col gap-2 text-center">
                  <p className="font-body text-label-md text-light-on-surface">
                    Tem certeza? Baixe o arquivo salvo antes de substituir a base local.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmCleanReset(false)}
                      className="flex-1 min-h-[38px] rounded-full bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-md cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={recoveryBusy}
                      onClick={handleResetCleanDatabase}
                      className="flex-1 min-h-[38px] rounded-full bg-light-error text-light-on-error font-label text-label-md cursor-pointer"
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!dbReady) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center animate-pulse">
            <AppIcon name="shopping_basket" size={24} />
          </span>
          <p className="font-label text-label-lg text-light-on-surface-variant">
            Carregando base SQLite...
          </p>
        </div>
      </div>
    );
  }

  return (
    <AppContext.Provider
      value={{
        dbReady,
        dbError,
        route,
        navigate,
        lists: state.lists,
        activeListId: state.activeListId,
        activeList,
        setActiveListId,
        products: state.products,
        categories: state.categories,
        units: state.units,
        payments: state.payments,
        purchases: state.purchases,
        storageKB: state.storageKB,
        editingList,
        editingProduct,
        editingCategory,
        editingUnit,
        editingPayment,
        startNewList,
        startEditList,
        startNewProduct,
        startEditProduct,
        startNewCategory,
        startEditCategory,
        startNewUnit,
        startEditUnit,
        startNewPayment,
        startEditPayment,
        createList,
        updateList,
        updateListMeta,
        checkDeleteList,
        deleteList,
        addProductToList,
        removeItemFromList,
        updateListItemQty,
        toggleListItemChecked,
        updateListItemEntry,
        updateListStore,
        updateListBudget,
        registerPurchase,
        deletePurchase,
        addProduct,
        updateProduct,
        checkDeleteProduct,
        deleteProduct,
        addCategory,
        updateCategory,
        reorderCategories,
        setCategoriesPresentation,
        checkDeleteCategory,
        deleteCategory,
        addUnit,
        updateUnit,
        checkDeleteUnit,
        deleteUnit,
        addPayment,
        updatePayment,
        checkDeletePayment,
        deletePayment,
        isInstalledMode,
        autoBackupEnabled,
        autoBackups,
        autoBackupSizeKB,
        toggleAutoBackup,
        createManualSnapshot,
        restoreFromSnapshot,
        deleteAutoBackup,
        exportBackupJSON,
        exportBackupSQLite,
        parseBackupFile,
        restoreBackup,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}

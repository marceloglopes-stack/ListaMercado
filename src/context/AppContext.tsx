import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  DatabaseLoadingScreen,
  DatabaseRecoveryScreen,
} from '../components/DatabaseStatusScreens';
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
  getAutoBackupStorageKB,
  isAutoBackupEnabled as readAutoBackupEnabled,
  loadAutoBackupSnapshots,
  setAutoBackupEnabled as writeAutoBackupEnabled,
} from '../utils/autoBackup';
import { triggerSqliteDownload } from '../utils/download';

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

function scrollToTopInstant(): void {
  window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}

interface AppContextValue {
  dbReady: boolean;
  dbError: string | null;
  persistError: string | null;
  dismissPersistError: () => void;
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
  const [persistError, setPersistError] = useState<string | null>(null);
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

  const scheduleAutoSnapshot = useCallback(
    (db: FeiraFacilDB) => {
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
    },
    [refreshAutoBackups]
  );

  const syncFromDb = useCallback(
    (options?: { skipAutoSnapshot?: boolean }) => {
      const db = dbRef.current;
      if (!db) return;
      const lists = db.getAllLists();
      const rawActive = db.getActiveListId();
      const activeListId = lists.some((l) => l.id === rawActive) ? rawActive : lists[0]?.id ?? '';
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
      setPersistError(db.getPersistError());
      const installed = db.getDbMode() === 'installed';
      setIsInstalledMode(installed);
      if (bootedRef.current && !options?.skipAutoSnapshot) {
        scheduleAutoSnapshot(db);
      }
    },
    [scheduleAutoSnapshot]
  );

  const dismissPersistError = useCallback(() => {
    dbRef.current?.clearPersistError();
    setPersistError(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const activateInstance = (instance: FeiraFacilDB, resetNavigation = false) => {
      if (cancelled) return;
      dbRef.current = instance;
      const installed = instance.getDbMode() === 'installed';
      setIsInstalledMode(installed);
      setDbLoadError(null);
      setDbError(null);
      if (resetNavigation) {
        setEditingList(null);
        setEditingProduct(null);
        setEditingCategory(null);
        setEditingUnit(null);
        setEditingPayment(null);
        setRoute('lists');
      }
      syncFromDb({ skipAutoSnapshot: true });
      refreshAutoBackups(installed);
      bootedRef.current = true;
      setDbReady(true);
    };

    const handleLoadFailure = (err: unknown, fallbackInstalled?: boolean) => {
      if (cancelled) return;
      if (err instanceof DatabaseLoadError) {
        setIsInstalledMode(err.isInstalled);
        refreshAutoBackups(err.isInstalled);
        setDbLoadError(err);
        setDbError(err.message);
      } else if (fallbackInstalled === undefined) {
        setDbError(
          err instanceof Error
            ? err.message
            : 'Não foi possível inicializar a base de dados SQLite.'
        );
      }
    };

    FeiraFacilDB.create()
      .then((instance) => activateInstance(instance))
      .catch((err) => handleLoadFailure(err));

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (!e.matches) return;
      FeiraFacilDB.create({ isInstalled: true })
        .then((installedInstance) => activateInstance(installedInstance, true))
        .catch((err) => handleLoadFailure(err, true));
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

  const requireDb = useCallback((): FeiraFacilDB => {
    if (!dbRef.current) {
      throw new Error('Base de dados ainda não está pronta.');
    }
    return dbRef.current;
  }, []);

  const navigate = useCallback((to: ScreenRoute) => {
    if (to !== 'new-list') setEditingList(null);
    if (to !== 'new-product') setEditingProduct(null);
    if (to !== 'new-category') setEditingCategory(null);
    if (to !== 'new-unit') setEditingUnit(null);
    if (to !== 'new-payment') setEditingPayment(null);
    setRoute(to);
    scrollToTopInstant();
  }, []);

  const startNewList = useCallback(() => {
    setEditingList(null);
    setRoute('new-list');
    scrollToTopInstant();
  }, []);
  const startEditList = useCallback((list: ShoppingList) => {
    setEditingList(list);
    setRoute('new-list');
    scrollToTopInstant();
  }, []);
  const startNewProduct = useCallback(() => {
    setEditingProduct(null);
    setRoute('new-product');
    scrollToTopInstant();
  }, []);
  const startEditProduct = useCallback((product: Product) => {
    setEditingProduct(product);
    setRoute('new-product');
    scrollToTopInstant();
  }, []);
  const startNewCategory = useCallback(() => {
    setEditingCategory(null);
    setRoute('new-category');
    scrollToTopInstant();
  }, []);
  const startEditCategory = useCallback((category: Category) => {
    setEditingCategory(category);
    setRoute('new-category');
    scrollToTopInstant();
  }, []);
  const startNewUnit = useCallback(() => {
    setEditingUnit(null);
    setRoute('new-unit');
    scrollToTopInstant();
  }, []);
  const startEditUnit = useCallback((unit: UnitOfMeasure) => {
    setEditingUnit(unit);
    setRoute('new-unit');
    scrollToTopInstant();
  }, []);
  const startNewPayment = useCallback(() => {
    setEditingPayment(null);
    setRoute('new-payment');
    scrollToTopInstant();
  }, []);
  const startEditPayment = useCallback((payment: PaymentMethod) => {
    setEditingPayment(payment);
    setRoute('new-payment');
    scrollToTopInstant();
  }, []);

  const activeList = useMemo(
    () => state.lists.find((l) => l.id === state.activeListId) ?? state.lists[0],
    [state.lists, state.activeListId]
  );

  // Domain actions wrapped with useCallback to avoid recreating references across renders
  const setActiveListId = useCallback((id: string) => {
    requireDb().setActiveListId(id);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const createList = useCallback(
    (name: string, store: string, items: ShoppingListItem[], budget?: number): string => {
      const newId = requireDb().createList(name, store, items, budget);
      syncFromDb();
      return newId;
    },
    [requireDb, syncFromDb]
  );

  const updateList = useCallback(
    (listId: string, name: string, store: string, items: ShoppingListItem[], budget?: number) => {
      requireDb().updateList(listId, name, store, items, budget);
      syncFromDb();
    },
    [requireDb, syncFromDb]
  );

  const updateListMeta = useCallback(
    (listId: string, name: string, store: string, budget?: number) => {
      requireDb().updateListMeta(listId, name, store, budget);
      syncFromDb();
    },
    [requireDb, syncFromDb]
  );

  const checkDeleteList = useCallback(
    (listId: string): DeleteCheckResult => requireDb().checkDeleteList(listId),
    [requireDb]
  );

  const deleteList = useCallback((listId: string) => {
    requireDb().deleteListCascade(listId);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const addProductToList = useCallback((listId: string, product: Product, qty = 1) => {
    requireDb().addProductToList(listId, product, qty);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const removeItemFromList = useCallback((listId: string, itemId: number) => {
    requireDb().removeItemFromList(listId, itemId);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const updateListItemQty = useCallback((listId: string, itemId: number, qty: number) => {
    requireDb().updateListItemQty(listId, itemId, qty);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const toggleListItemChecked = useCallback((listId: string, itemId: number) => {
    requireDb().toggleListItemChecked(listId, itemId);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const updateListItemEntry = useCallback(
    (listId: string, itemId: number, qty: number, price: number) => {
      requireDb().updateListItemEntry(listId, itemId, qty, price);
      syncFromDb();
    },
    [requireDb, syncFromDb]
  );

  const updateListStore = useCallback((listId: string, store: string) => {
    requireDb().updateListStore(listId, store);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const updateListBudget = useCallback((listId: string, budget?: number) => {
    requireDb().updateListBudget(listId, budget);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const registerPurchase = useCallback<AppContextValue['registerPurchase']>((params) => {
    requireDb().registerPurchase(params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const deletePurchase = useCallback<AppContextValue['deletePurchase']>((id) => {
    requireDb().deletePurchase(id);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const addProduct = useCallback<AppContextValue['addProduct']>((params) => {
    const created = requireDb().addProduct(params);
    syncFromDb();
    return created;
  }, [requireDb, syncFromDb]);

  const updateProduct = useCallback<AppContextValue['updateProduct']>((id, params) => {
    requireDb().updateProduct(id, params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const checkDeleteProduct = useCallback(
    (id: number): DeleteCheckResult => requireDb().checkDeleteProduct(id),
    [requireDb]
  );

  const deleteProduct = useCallback((id: number) => {
    requireDb().deleteProductWithCascade(id);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const addCategory = useCallback<AppContextValue['addCategory']>((params) => {
    requireDb().addCategory(params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const updateCategory = useCallback<AppContextValue['updateCategory']>((id, params) => {
    requireDb().updateCategory(id, params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const reorderCategories = useCallback<AppContextValue['reorderCategories']>((orderedIds) => {
    requireDb().reorderCategories(orderedIds);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const setCategoriesPresentation = useCallback<AppContextValue['setCategoriesPresentation']>(
    (mode) => {
      requireDb().setCategoriesPresentation(mode);
      syncFromDb();
    },
    [requireDb, syncFromDb]
  );

  const checkDeleteCategory = useCallback(
    (id: number): DeleteCheckResult => requireDb().checkDeleteCategory(id),
    [requireDb]
  );

  const deleteCategory = useCallback((id: number, reassignTargetCategoryId?: number) => {
    requireDb().reassignAndDeleteCategory(id, reassignTargetCategoryId);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const addUnit = useCallback<AppContextValue['addUnit']>((params) => {
    requireDb().addUnit(params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const updateUnit = useCallback<AppContextValue['updateUnit']>((id, params) => {
    requireDb().updateUnit(id, params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const checkDeleteUnit = useCallback(
    (id: number): DeleteCheckResult => requireDb().checkDeleteUnit(id),
    [requireDb]
  );

  const deleteUnit = useCallback((id: number, reassignTargetUnitId?: number) => {
    requireDb().reassignAndDeleteUnit(id, reassignTargetUnitId);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const addPayment = useCallback<AppContextValue['addPayment']>((params) => {
    requireDb().addPayment(params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const updatePayment = useCallback<AppContextValue['updatePayment']>((id, params) => {
    requireDb().updatePayment(id, params);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const checkDeletePayment = useCallback(
    (id: number): DeleteCheckResult => requireDb().checkDeletePayment(id),
    [requireDb]
  );

  const deletePayment = useCallback((id: number) => {
    requireDb().deletePayment(id);
    syncFromDb();
  }, [requireDb, syncFromDb]);

  const exportBackupJSON = useCallback(
    (sections: BackupSectionKey[]): string =>
      JSON.stringify(requireDb().buildBackupPayload(sections), null, 2),
    [requireDb]
  );

  const exportBackupSQLite = useCallback(
    async (sections: BackupSectionKey[]): Promise<Uint8Array> =>
      requireDb().exportBackupSQLite(sections),
    [requireDb]
  );

  const parseBackupFile = useCallback(
    async (file: File): Promise<{ format: 'json' | 'sqlite'; payload: BackupPayload }> =>
      requireDb().parseBackupFile(file),
    [requireDb]
  );

  const toggleAutoBackup = useCallback((enabled: boolean) => {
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
  }, [requireDb, refreshAutoBackups]);

  const createManualSnapshot = useCallback((): AutoBackupSnapshot | null => {
    const db = requireDb();
    const { saved } = db.captureSnapshot('manual');
    refreshAutoBackups(db.getDbMode() === 'installed');
    return saved;
  }, [requireDb, refreshAutoBackups]);

  const restoreFromSnapshot = useCallback(
    (snapshot: AutoBackupSnapshot, mode: 'merge' | 'replace') => {
      const db = requireDb();
      db.restoreBackup(snapshot.payload, snapshot.payload.sections, mode);
      syncFromDb({ skipAutoSnapshot: true });
      refreshAutoBackups(db.getDbMode() === 'installed');
    },
    [requireDb, syncFromDb, refreshAutoBackups]
  );

  const deleteAutoBackup = useCallback((id: string) => {
    const db = requireDb();
    const installed = db.getDbMode() === 'installed';
    const next = deleteAutoBackupSnapshot(installed, id);
    setAutoBackups(next);
    setAutoBackupSizeKB(getAutoBackupStorageKB(installed));
  }, [requireDb]);

  const restoreBackup = useCallback(
    (payload: BackupPayload, selectedSections: BackupSectionKey[], mode: 'merge' | 'replace') => {
      const db = requireDb();
      db.restoreBackup(payload, selectedSections, mode);
      syncFromDb({ skipAutoSnapshot: true });
      refreshAutoBackups(db.getDbMode() === 'installed');
    },
    [requireDb, syncFromDb, refreshAutoBackups]
  );

  const handleDownloadRawEmergency = () => {
    if (!dbLoadError) return;
    const bytes = base64ToUint8(dbLoadError.rawBase64);
    triggerSqliteDownload(
      bytes,
      `mercado-em-dia-recuperacao-${new Date().toISOString().slice(0, 10)}.sqlite`
    );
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

  const contextValue = useMemo<AppContextValue>(
    () => ({
      dbReady,
      dbError,
      persistError,
      dismissPersistError,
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
    }),
    [
      dbReady,
      dbError,
      persistError,
      dismissPersistError,
      route,
      navigate,
      state,
      activeList,
      setActiveListId,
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
    ]
  );

  if (dbError) {
    return (
      <DatabaseRecoveryScreen
        errorMessage={dbError}
        hasLoadError={Boolean(dbLoadError)}
        latestSnapshot={autoBackups[0]}
        recoveryBusy={recoveryBusy}
        confirmCleanReset={confirmCleanReset}
        onDownloadRaw={handleDownloadRawEmergency}
        onRecoverFromSnapshot={handleRecoverFromSnapshot}
        onRequestCleanReset={() => setConfirmCleanReset(true)}
        onCancelCleanReset={() => setConfirmCleanReset(false)}
        onConfirmCleanReset={handleResetCleanDatabase}
      />
    );
  }

  if (!dbReady) {
    return <DatabaseLoadingScreen />;
  }

  return <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider.');
  return ctx;
}

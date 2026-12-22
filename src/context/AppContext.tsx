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
import { FeiraFacilDB } from '../db/sqlite';
import type {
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
  const [dbReady, setDbReady] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [state, setState] = useState<AppDataState>(EMPTY_STATE);
  const [route, setRoute] = useState<ScreenRoute>('lists');

  const [editingList, setEditingList] = useState<ShoppingList | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingUnit, setEditingUnit] = useState<UnitOfMeasure | null>(null);
  const [editingPayment, setEditingPayment] = useState<PaymentMethod | null>(null);

  const syncFromDb = useCallback(() => {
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
  }, []);

  useEffect(() => {
    let cancelled = false;
    FeiraFacilDB.create()
      .then((instance) => {
        if (cancelled) return;
        dbRef.current = instance;
        syncFromDb();
        setDbReady(true);
      })
      .catch((err) => {
        if (cancelled) return;
        setDbError(
          err instanceof Error
            ? err.message
            : 'Não foi possível inicializar a base de dados SQLite.'
        );
      });

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      if (!e.matches) return;
      FeiraFacilDB.create({ isInstalled: true })
        .then((installedInstance) => {
          if (cancelled) return;
          dbRef.current = installedInstance;
          setEditingList(null);
          setEditingProduct(null);
          setEditingCategory(null);
          setEditingUnit(null);
          setEditingPayment(null);
          setRoute('lists');
          syncFromDb();
          setDbReady(true);
        })
        .catch(() => {
          // Keep current state if re-init fails
        });
    };
    mediaQuery.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      cancelled = true;
      mediaQuery.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, [syncFromDb]);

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

  const restoreBackup = (
    payload: BackupPayload,
    selectedSections: BackupSectionKey[],
    mode: 'merge' | 'replace'
  ) => {
    requireDb().restoreBackup(payload, selectedSections, mode);
    syncFromDb();
  };

  if (dbError) {
    return (
      <div className="min-h-screen bg-light-surface text-light-on-surface flex items-center justify-center p-6">
        <div className="max-w-sm w-full bg-light-surface-container-lowest rounded-xl p-6 shadow-sm flex flex-col gap-3 text-center">
          <AppIcon name="database" size={36} className="text-light-error mx-auto" />
          <h1 className="font-headline text-headline-md">Erro ao abrir banco local</h1>
          <p className="font-body text-body-md text-light-on-surface-variant">{dbError}</p>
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

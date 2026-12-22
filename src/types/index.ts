export type ScreenRoute =
  | 'lists'
  | 'new-list'
  | 'shopping'
  | 'checkout'
  | 'history'
  | 'cadastros'
  | 'products'
  | 'new-product'
  | 'categories'
  | 'new-category'
  | 'units'
  | 'new-unit'
  | 'payments'
  | 'new-payment'
  | 'backup'
  | 'about';

export interface Product {
  id: number;
  name: string;
  brand?: string;
  category: string;
  unit: string;
}

export interface Category {
  id: number;
  name: string;
  icon: string;
  sortOrder?: number;
  defaultCollapsed?: boolean;
}

export type UnitCountingMode = 'Inteira (1, 2, 3)' | 'Fracionada (0,5 / 1,5)';

export interface UnitOfMeasure {
  id: number;
  name: string;
  abbr: string;
  mode: UnitCountingMode;
}

export type PaymentType =
  | 'Cartão de Crédito'
  | 'Vale-Alimentação'
  | 'Cartão de Débito'
  | 'Pix'
  | 'Dinheiro';

export interface PaymentMethod {
  id: number;
  name: string;
  detail: string;
  type: PaymentType;
  icon: string;
}

export interface ShoppingListItem {
  id: number;
  name: string;
  category: string;
  unit: string;
  qty: number;
  price: number;
  checked: boolean;
}

export interface ShoppingList {
  id: string;
  name: string;
  store: string;
  updated: string;
  budget?: number;
  items: ShoppingListItem[];
}

export interface PurchaseRecordItem {
  name: string;
  subtotal: number;
}

export interface PurchaseRecord {
  id: number;
  store: string;
  dateISO: string; // YYYY-MM-DD
  date: string; // DD/MM/YYYY
  payment: string;
  paymentId?: number;
  paymentIcon: string;
  total: number;
  budget?: number;
  listName?: string;
  items: PurchaseRecordItem[];
}

export type BackupSectionKey =
  | 'categories'
  | 'units'
  | 'payments'
  | 'products'
  | 'lists'
  | 'purchases';

export interface BackupPayload {
  app: 'Mercado em Dia' | 'FeiraFácil';
  version: number;
  exportedAt: string;
  sections: BackupSectionKey[];
  data: {
    categories?: Category[];
    units?: UnitOfMeasure[];
    payments?: PaymentMethod[];
    products?: Product[];
    lists?: ShoppingList[];
    purchases?: PurchaseRecord[];
  };
}

export type AutoBackupReason = 'update' | 'auto' | 'pre-restore' | 'manual';

export interface AutoBackupSnapshot {
  id: string;
  createdAt: string; // ISO string
  appVersion: string;
  previousVersion?: string;
  reason: AutoBackupReason;
  totalRecords: number;
  counts: Record<BackupSectionKey, number>;
  payload: BackupPayload;
}

export interface DeleteCheckResult {
  canDeleteDirectly: boolean;
  blockingReason?: string;
  warningMessage?: string;
  affectedCount: number;
  affectedLabels: string[];
  allowCascadeDelete?: boolean;
  allowReassign?: boolean;
}

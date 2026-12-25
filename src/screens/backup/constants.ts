import type { AutoBackupReason, BackupSectionKey } from '../../types';

export type SecurityView = 'hub' | 'auto' | 'export' | 'restore';

export const REASON_META: Record<AutoBackupReason, { label: string; className: string }> = {
  update: {
    label: 'Pré-atualização',
    className: 'bg-light-primary text-light-on-primary',
  },
  'pre-restore': {
    label: 'Pré-restauração',
    className: 'bg-light-secondary-container/40 text-light-secondary',
  },
  manual: {
    label: 'Manual',
    className: 'bg-light-surface-variant text-light-primary',
  },
  auto: {
    label: 'Automático',
    className: 'bg-light-surface-container-high text-light-on-surface-variant',
  },
};

export interface SectionMeta {
  key: BackupSectionKey;
  label: string;
  description: string;
  icon: string;
  requires?: BackupSectionKey[];
}

export const SECTION_META: SectionMeta[] = [
  {
    key: 'categories',
    label: 'Categorias',
    description: 'Setores do catálogo (Mercearia, Hortifruti...)',
    icon: 'category',
  },
  {
    key: 'units',
    label: 'Unidades de medida',
    description: 'Siglas e modos de contagem (un, kg, L...)',
    icon: 'straighten',
  },
  {
    key: 'payments',
    label: 'Formas de pagamento',
    description: 'Cartões, Vale-Alimentação, Pix e dinheiro',
    icon: 'credit_card',
  },
  {
    key: 'products',
    label: 'Produtos',
    description: 'Catálogo de itens (inclui Categorias e Unidades)',
    icon: 'inventory_2',
    requires: ['categories', 'units'],
  },
  {
    key: 'lists',
    label: 'Listas de compras',
    description: 'Listas e seus itens (inclui Produtos, Categorias e Unidades)',
    icon: 'checklist',
    requires: ['products', 'categories', 'units'],
  },
  {
    key: 'purchases',
    label: 'Histórico de compras',
    description: 'Registros de compras finalizadas e recibos',
    icon: 'history',
  },
];

export function toggleWithDependencies(
  current: BackupSectionKey[],
  key: BackupSectionKey,
  allowedKeys?: BackupSectionKey[]
): BackupSectionKey[] {
  const isSelected = current.includes(key);
  if (isSelected) {
    return current.filter((k) => {
      if (k === key) return false;
      const meta = SECTION_META.find((m) => m.key === k);
      return !meta?.requires?.includes(key);
    });
  }

  const next = new Set<BackupSectionKey>(current);
  next.add(key);
  const meta = SECTION_META.find((m) => m.key === key);
  if (meta?.requires) {
    for (const dep of meta.requires) {
      if (!allowedKeys || allowedKeys.includes(dep)) {
        next.add(dep);
      }
    }
  }
  return Array.from(next);
}

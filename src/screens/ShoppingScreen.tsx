import React, { useEffect, useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import type { Product, ShoppingListItem } from '../types';
import {
  formatBRL,
  formatBRLInput,
  formatPriceOnly,
  formatQty,
  parseBRLInput,
} from '../utils/format';

export const ShoppingScreen: React.FC = () => {
  const {
    lists,
    activeList,
    setActiveListId,
    products,
    categories,
    units,
    addProduct,
    addProductToList,
    toggleListItemChecked,
    updateListItemEntry,
    updateListStore,
    updateListBudget,
    navigate,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'remaining' | 'cart' | 'all'>('remaining');
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedKeys, setCollapsedKeys] = useState<Record<string, boolean>>({});
  const [listModalOpen, setListModalOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [customStoreInput, setCustomStoreInput] = useState('');
  const [budgetModalOpen, setBudgetModalOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  // Keypad sheet state
  const [editingItem, setEditingItem] = useState<ShoppingListItem | null>(null);
  const [editQty, setEditQty] = useState(1);
  const [editCents, setEditCents] = useState(0);

  // Add item to category modal state
  const [addItemCategory, setAddItemCategory] = useState<string | null>(null);
  const [addItemMode, setAddItemMode] = useState<'catalog' | 'new'>('catalog');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogQtyMap, setCatalogQtyMap] = useState<Record<number, number>>({});
  const [newProdName, setNewProdName] = useState('');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('');
  const [newProdQty, setNewProdQty] = useState(1);
  const [addItemError, setAddItemError] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);

  const categoryIconMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      map.set(cat.name.toLowerCase(), cat.icon);
    }
    return map;
  }, [categories]);

  const categoryOrderMap = useMemo(() => {
    const map = new Map<string, number>();
    categories.forEach((cat, idx) => {
      map.set(cat.name.toLowerCase(), idx);
    });
    return map;
  }, [categories]);

  const categoriesConfigKey = useMemo(
    () =>
      categories
        .map((c) => `${c.id}:${c.defaultCollapsed ? 1 : 0}`)
        .join('|'),
    [categories]
  );

  // Initialize collapsible card state according to category display preferences
  useEffect(() => {
    const initial: Record<string, boolean> = {};
    for (const cat of categories) {
      if (cat.defaultCollapsed) {
        initial[`remaining:${cat.name}`] = true;
        initial[`cart:${cat.name}`] = true;
        initial[`all:${cat.name}`] = true;
      }
    }
    setCollapsedKeys(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeList?.id, categoriesConfigKey]);

  const unitStepByAbbr = useMemo(() => {
    const map = new Map<string, number>();
    for (const u of units) {
      map.set(u.abbr.toLowerCase(), u.mode.startsWith('Fracionada') ? 0.5 : 1);
    }
    return map;
  }, [units]);

  const getStepForUnit = (unitAbbr: string): number =>
    unitStepByAbbr.get(unitAbbr.toLowerCase()) ?? (unitAbbr.toLowerCase() === 'kg' ? 0.5 : 1);

  const openKeypad = (item: ShoppingListItem) => {
    setEditingItem(item);
    setEditQty(item.qty);
    setEditCents(Math.round(item.price * 100));
  };

  // Support physical keyboard input while keypad modal is open
  useEffect(() => {
    if (!editingItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        setEditCents((prev) => (prev < 100000 ? prev * 10 + Number(e.key) : prev));
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setEditCents((prev) => Math.floor(prev / 10));
      } else if (e.key === 'Escape') {
        setEditingItem(null);
      } else if (e.key === 'Enter' && activeList) {
        e.preventDefault();
        updateListItemEntry(activeList.id, editingItem.id, editQty, editCents / 100);
        setEditingItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingItem, activeList, editQty, editCents, updateListItemEntry]);

  // Escape closes add-item modal
  useEffect(() => {
    if (!addItemCategory) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAddItemCategory(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addItemCategory]);

  // Auto-dismiss inline add feedback
  useEffect(() => {
    if (!addedFeedback) return;
    const timer = window.setTimeout(() => setAddedFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [addedFeedback]);

  const switchTab = (tab: 'remaining' | 'cart' | 'all') => {
    setActiveTab(tab);
    if (window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
  };

  const remaining = useMemo(
    () => (activeList ? activeList.items.filter((i) => !i.checked) : []),
    [activeList]
  );
  const purchased = useMemo(
    () => (activeList ? activeList.items.filter((i) => i.checked) : []),
    [activeList]
  );

  const inCartCountByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of purchased) {
      map.set(item.category, (map.get(item.category) ?? 0) + 1);
    }
    return map;
  }, [purchased]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isFiltering = normalizedQuery.length > 0;

  const filteredRemaining = useMemo(() => {
    return remaining.filter((item) => {
      if (!normalizedQuery) return true;
      return (
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [remaining, normalizedQuery]);

  const filteredPurchased = useMemo(() => {
    return purchased.filter((item) => {
      if (!normalizedQuery) return true;
      return (
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [purchased, normalizedQuery]);

  const groupItems = (items: ShoppingListItem[]) => {
    const groups = new Map<string, ShoppingListItem[]>();
    for (const item of items) {
      const list = groups.get(item.category);
      if (list) {
        list.push(item);
      } else {
        groups.set(item.category, [item]);
      }
    }
    return Array.from(groups.entries())
      .sort(([catA], [catB]) => {
        const orderA = categoryOrderMap.get(catA.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
        const orderB = categoryOrderMap.get(catB.toLowerCase()) ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return catA.localeCompare(catB, 'pt-BR');
      })
      .map(([category, groupItemsList]) => ({
        category,
        items: groupItemsList,
        subtotal: groupItemsList.reduce((acc, item) => acc + item.qty * item.price, 0),
      }));
  };

  const filteredAll = useMemo(
    () => [...filteredRemaining, ...filteredPurchased],
    [filteredRemaining, filteredPurchased]
  );

  const remainingGroups = useMemo(
    () => groupItems(filteredRemaining),
    [filteredRemaining, categoryOrderMap]
  );
  const purchasedGroups = useMemo(
    () => groupItems(filteredPurchased),
    [filteredPurchased, categoryOrderMap]
  );
  const allGroups = useMemo(
    () => groupItems(filteredAll),
    [filteredAll, categoryOrderMap]
  );

  const totalItems = activeList?.items.length ?? 0;
  const pct = totalItems > 0 ? Math.round((purchased.length / totalItems) * 100) : 0;
  const cartTotal = useMemo(
    () => purchased.reduce((acc, item) => acc + item.qty * item.price, 0),
    [purchased]
  );
  const filteredCartSubtotal = useMemo(
    () => filteredPurchased.reduce((acc, item) => acc + item.qty * item.price, 0),
    [filteredPurchased]
  );

  const remainingBadgeCount = isFiltering ? filteredRemaining.length : remaining.length;
  const cartBadgeCount = isFiltering ? filteredPurchased.length : purchased.length;
  const allBadgeCount = isFiltering ? filteredAll.length : totalItems;

  const activeGroups =
    activeTab === 'remaining'
      ? remainingGroups
      : activeTab === 'cart'
        ? purchasedGroups
        : allGroups;

  const getCollapseKey = (category: string) => `${activeTab}:${category}`;

  const isCategoryCollapsed = (category: string) =>
    !normalizedQuery && Boolean(collapsedKeys[getCollapseKey(category)]);

  const toggleCategoryCollapse = (category: string) => {
    const key = getCollapseKey(category);
    setCollapsedKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const allExpandedCollapsedState = useMemo(() => {
    if (activeGroups.length === 0) return false;
    return activeGroups.every((g) => Boolean(collapsedKeys[`${activeTab}:${g.category}`]));
  }, [activeGroups, collapsedKeys, activeTab]);

  const toggleAllGroups = () => {
    const shouldExpand = allExpandedCollapsedState;
    setCollapsedKeys((prev) => {
      const next = { ...prev };
      for (const group of activeGroups) {
        next[`${activeTab}:${group.category}`] = !shouldExpand;
      }
      return next;
    });
  };

  const activeListProductIds = useMemo(
    () => new Set((activeList?.items ?? []).map((i) => i.id)),
    [activeList]
  );

  const categoryCatalogProducts = useMemo(() => {
    if (!addItemCategory) return [];
    const targetLower = addItemCategory.toLowerCase();
    const q = catalogSearch.trim().toLowerCase();
    return products
      .filter((p) => p.category.toLowerCase() === targetLower)
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          (p.brand && p.brand.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const aInList = activeListProductIds.has(a.id) ? 1 : 0;
        const bInList = activeListProductIds.has(b.id) ? 1 : 0;
        if (aInList !== bInList) return aInList - bInList;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
  }, [addItemCategory, products, catalogSearch, activeListProductIds]);

  const openAddItemModal = (category: string) => {
    const targetLower = category.toLowerCase();
    const hasAvailableCatalogItem = products.some(
      (p) => p.category.toLowerCase() === targetLower && !activeListProductIds.has(p.id)
    );
    setAddItemCategory(category);
    setAddItemMode(hasAvailableCatalogItem ? 'catalog' : 'new');
    setCatalogSearch('');
    setCatalogQtyMap({});
    setNewProdName('');
    setNewProdBrand('');
    setNewProdUnit(units[0]?.abbr ?? 'un');
    setNewProdQty(1);
    setAddItemError(null);
  };

  const adjustCatalogQty = (product: Product, delta: 1 | -1) => {
    const step = getStepForUnit(product.unit);
    setCatalogQtyMap((prev) => {
      const current = prev[product.id] ?? 1;
      const next = Math.max(step, Number((current + delta * step).toFixed(2)));
      return { ...prev, [product.id]: next };
    });
  };

  const handleAddCatalogProduct = (product: Product) => {
    if (!activeList || activeListProductIds.has(product.id)) return;
    const qty = catalogQtyMap[product.id] ?? 1;
    addProductToList(activeList.id, product, qty);
    setCollapsedKeys((prev) => ({
      ...prev,
      [`remaining:${product.category}`]: false,
    }));
    setAddedFeedback(`"${product.name}" adicionado em ${product.category}.`);
  };

  const handleCreateAndAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeList || !addItemCategory) return;
    const trimmedName = newProdName.trim();
    if (!trimmedName) {
      setAddItemError('Informe o nome do produto.');
      return;
    }
    const chosenUnit = newProdUnit || units[0]?.abbr || 'un';
    setAddItemError(null);
    try {
      const created = addProduct({
        name: trimmedName,
        brand: newProdBrand.trim() || undefined,
        category: addItemCategory,
        unit: chosenUnit,
      });
      addProductToList(activeList.id, created, newProdQty);
      setCollapsedKeys((prev) => ({
        ...prev,
        [`remaining:${created.category}`]: false,
      }));
      setAddedFeedback(`"${created.name}" adicionado em ${created.category}.`);
      setAddItemCategory(null);
    } catch (err) {
      setAddItemError(err instanceof Error ? err.message : 'Erro ao adicionar produto.');
    }
  };

  if (!activeList) {
    return (
      <AppShell showBottomNav>
        <main className="flex-1 px-page-margin pt-gutter-2xl pb-28 flex flex-col items-center justify-center text-center gap-gutter-lg">
          <span className="w-14 h-14 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
            <AppIcon name="shopping_cart" size={28} />
          </span>
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Nenhuma lista selecionada
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Crie uma lista para iniciar suas compras no mercado.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('new-list')}
            className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-xl py-gutter-md rounded-full font-label text-label-lg cursor-pointer"
          >
            <AppIcon name="add" size={18} />
            <span>Nova lista</span>
          </button>
        </main>
      </AppShell>
    );
  }

  const handleKeypadKey = (key: string) => {
    if (key === 'clear') {
      setEditCents(0);
    } else if (key === 'back') {
      setEditCents((prev) => Math.floor(prev / 10));
    } else {
      setEditCents((prev) => (prev < 100000 ? prev * 10 + Number(key) : prev));
    }
  };

  const handleConfirmEntry = () => {
    if (!editingItem) return;
    updateListItemEntry(activeList.id, editingItem.id, editQty, editCents / 100);
    setEditingItem(null);
  };

  const renderRemainingRow = (item: ShoppingListItem) => {
    const hasPrice = item.price > 0;
    const subtotal = item.qty * item.price;

    return (
      <article
        key={item.id}
        className="px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low/40 transition-colors"
      >
        <div className="flex items-center gap-gutter-xs min-w-0 flex-1">
          <button
            type="button"
            onClick={() => toggleListItemChecked(activeList.id, item.id)}
            aria-label={`Marcar ${item.name} como comprado`}
            className="w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center shrink-0 cursor-pointer group"
          >
            <span className="w-6 h-6 rounded-full border-2 border-light-outline group-hover:border-light-primary group-active:scale-95 flex items-center justify-center transition-colors duration-state-change" />
          </button>
          <div onClick={() => openKeypad(item)} className="min-w-0 flex-1 cursor-pointer py-0.5">
            <h3 className="font-body text-title-md text-light-on-surface truncate leading-snug">
              {item.name}
            </h3>
            <p className="font-body text-label-md font-normal text-light-on-surface-variant truncate">
              {formatQty(item.qty)} {item.unit}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openKeypad(item)}
          className={`flex flex-col items-end shrink-0 px-gutter-md py-gutter-xs min-h-[40px] justify-center rounded-md transition-colors duration-state-change cursor-pointer ${
            hasPrice
              ? 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
              : 'bg-light-secondary-container/20 text-light-secondary hover:bg-light-secondary-container/30'
          }`}
        >
          <span
            className={
              hasPrice
                ? 'font-mono text-mono-md text-light-primary tabular-nums'
                : 'font-label text-label-md text-light-secondary'
            }
          >
            {hasPrice ? formatBRL(subtotal) : '+ Valor'}
          </span>
          {hasPrice && (
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {formatQty(item.qty)} × {formatBRL(item.price)}
            </span>
          )}
        </button>
      </article>
    );
  };

  const renderCartRow = (item: ShoppingListItem) => {
    const hasPrice = item.price > 0;
    const subtotal = item.qty * item.price;

    return (
      <article
        key={item.id}
        className="px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low/40 transition-colors"
      >
        <div className="flex items-center gap-gutter-xs min-w-0 flex-1">
          <button
            type="button"
            onClick={() => toggleListItemChecked(activeList.id, item.id)}
            aria-label={`Remover ${item.name} do carrinho`}
            className="w-10 h-10 -ml-1.5 rounded-full flex items-center justify-center shrink-0 cursor-pointer group"
          >
            <span className="w-6 h-6 rounded-full bg-light-primary text-light-on-primary group-hover:bg-light-primary-container flex items-center justify-center transition-colors duration-state-change">
              <AppIcon name="check" size={14} filled />
            </span>
          </button>
          <div onClick={() => openKeypad(item)} className="min-w-0 flex-1 cursor-pointer py-0.5">
            <h3 className="font-body text-title-md text-light-on-surface truncate leading-snug">
              {item.name}
            </h3>
            <p className="font-body text-label-md font-normal text-light-on-surface-variant truncate">
              {formatQty(item.qty)} {item.unit} × {formatBRL(item.price)}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openKeypad(item)}
          className={`flex flex-col items-end shrink-0 px-gutter-md py-gutter-xs min-h-[40px] justify-center rounded-md transition-colors duration-state-change cursor-pointer ${
            hasPrice
              ? 'bg-light-surface-variant/60 text-light-primary hover:bg-light-surface-variant'
              : 'bg-light-secondary-container/20 text-light-secondary hover:bg-light-secondary-container/30'
          }`}
        >
          <span
            className={
              hasPrice
                ? 'font-mono text-mono-md tabular-nums'
                : 'font-label text-label-md'
            }
          >
            {hasPrice ? formatBRL(subtotal) : '+ Valor'}
          </span>
        </button>
      </article>
    );
  };

  const renderCategoryCard = (
    group: { category: string; items: ShoppingListItem[]; subtotal: number },
    tab: 'remaining' | 'cart' | 'all'
  ) => {
    const collapsed = isCategoryCollapsed(group.category);
    const panelId = `cat-panel-${tab}-${group.category.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const iconName = categoryIconMap.get(group.category.toLowerCase()) ?? 'category';
    const inCartCount = inCartCountByCategory.get(group.category) ?? 0;
    const pendingInGroup = group.items.filter((i) => !i.checked).length;
    const checkedInGroup = group.items.length - pendingInGroup;
    const checkedSubtotalInGroup = group.items
      .filter((i) => i.checked)
      .reduce((acc, item) => acc + item.qty * item.price, 0);

    return (
      <section
        key={group.category}
        className="bg-light-surface-container-lowest rounded-xl shadow-[0_2px_12px_-4px_rgba(27,28,26,0.06)] border border-light-outline-variant/45 overflow-hidden"
      >
        <div
          className={`flex items-center justify-between gap-gutter-xs px-gutter-md py-gutter-sm sm:px-gutter-lg sm:py-gutter-md bg-light-surface-container-low/65 ${
            !collapsed ? 'border-b border-light-outline-variant/30' : ''
          }`}
        >
          <button
            type="button"
            onClick={() => toggleCategoryCollapse(group.category)}
            aria-expanded={!collapsed}
            aria-controls={panelId}
            className="flex items-center gap-gutter-sm min-w-0 flex-1 text-left cursor-pointer group"
          >
            <span className="w-9 h-9 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
              <AppIcon name={iconName} size={18} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="font-headline text-title-md text-light-on-surface truncate">
                  {group.category}
                </h2>
                <AppIcon
                  name="expand_more"
                  size={18}
                  className={`text-light-on-surface-variant group-hover:text-light-primary transition-transform duration-200 ${
                    collapsed ? '' : 'rotate-180'
                  }`}
                />
              </div>
              <p className="font-label text-label-sm font-normal text-light-on-surface-variant tabular-nums truncate">
                {tab === 'remaining' ? (
                  <>
                    {group.items.length} {group.items.length === 1 ? 'pendente' : 'pendentes'}
                    {inCartCount > 0 ? ` · ${inCartCount} no carrinho` : ''}
                  </>
                ) : tab === 'cart' ? (
                  <>
                    {group.items.length} {group.items.length === 1 ? 'item' : 'itens'}
                    {group.subtotal > 0 ? ` · ${formatBRL(group.subtotal)}` : ''}
                  </>
                ) : (
                  <>
                    {pendingInGroup > 0
                      ? `${pendingInGroup} ${pendingInGroup === 1 ? 'pendente' : 'pendentes'}`
                      : 'Tudo pego'}
                    {checkedInGroup > 0 ? ` · ${checkedInGroup} no carrinho` : ''}
                    {checkedSubtotalInGroup > 0 ? ` · ${formatBRL(checkedSubtotalInGroup)}` : ''}
                  </>
                )}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => openAddItemModal(group.category)}
            aria-label={`Adicionar item em ${group.category}`}
            className="inline-flex items-center gap-1 px-gutter-md py-1.5 min-h-[34px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container active:scale-[0.97] transition-all duration-state-change shrink-0 whitespace-nowrap cursor-pointer font-label text-label-md"
          >
            <AppIcon name="add" size={15} />
            <span>Item</span>
          </button>
        </div>

        {!collapsed && (
          <div id={panelId} className="divide-y divide-light-outline-variant/25">
            {tab === 'remaining'
              ? group.items.map((item) => renderRemainingRow(item))
              : tab === 'cart'
                ? group.items.map((item) => renderCartRow(item))
                : group.items.map((item) =>
                    item.checked ? renderCartRow(item) : renderRemainingRow(item)
                  )}
          </div>
        )}
      </section>
    );
  };

  const hasAvailableNewCatalog =
    addItemCategory !== null &&
    products.some(
      (p) =>
        p.category.toLowerCase() === addItemCategory.toLowerCase() &&
        !activeListProductIds.has(p.id)
    );

  return (
    <AppShell>
      {/* Compact Sticky Header with Segmented Tabs */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-sm md:pt-gutter-lg pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center justify-between gap-gutter-sm mb-gutter-sm">
          <div className="flex items-center gap-gutter-xs min-w-0">
            <button
              type="button"
              onClick={() => navigate('lists')}
              aria-label="Voltar para listas"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change shrink-0 cursor-pointer"
            >
              <AppIcon name="arrow_back" size={18} />
            </button>

            {/* List Selector Pill */}
            <button
              type="button"
              onClick={() => setListModalOpen(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change min-w-0 cursor-pointer"
            >
              <span className="font-label text-label-md truncate">{activeList.name}</span>
              <AppIcon name="expand_more" size={16} />
            </button>
          </div>

          {/* Store Badge */}
          <button
            type="button"
            onClick={() => {
              setCustomStoreInput(activeList.store);
              setStoreModalOpen(true);
            }}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-variant text-light-on-surface-variant hover:bg-light-surface-container-high transition-colors duration-state-change shrink-0 cursor-pointer max-w-[150px] md:max-w-none"
          >
            <AppIcon name="storefront" size={15} />
            <span className="font-label text-label-md truncate">{activeList.store}</span>
          </button>
        </div>

        {/* Compact Progress Strip */}
        <button
          type="button"
          onClick={() => switchTab(activeTab === 'remaining' ? 'cart' : 'remaining')}
          className="w-full flex flex-col gap-1 mb-gutter-xs text-left cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-gutter-md">
            <span className="font-label text-label-md font-normal text-light-on-surface-variant group-hover:text-light-primary transition-colors">
              <span className="font-semibold text-light-on-surface tabular-nums">
                {purchased.length}
              </span>{' '}
              de <span className="tabular-nums">{totalItems}</span> itens no carrinho
            </span>
            <span className="font-mono text-mono-sm text-light-primary tabular-nums">
              {pct}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className="h-full rounded-full bg-light-primary transition-all duration-surface-enter"
              style={{ width: `${pct}%` }}
            />
          </div>
        </button>

        {/* Compact Budget Strip */}
        {(() => {
          const budget = activeList.budget;
          if (!budget || budget <= 0) {
            return (
              <div className="flex justify-end mb-gutter-sm">
                <button
                  type="button"
                  onClick={() => {
                    setBudgetInput('');
                    setBudgetModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1 font-label text-label-sm text-light-primary hover:underline cursor-pointer"
                >
                  <AppIcon name="attach_money" size={13} />
                  <span>Definir orçamento previsto</span>
                </button>
              </div>
            );
          }
          const available = budget - cartTotal;
          const usedPct = Math.round((cartTotal / budget) * 100);
          const barPct = Math.min(100, usedPct);
          const isOver = available < 0;
          const isNear = !isOver && usedPct >= 85;
          return (
            <button
              type="button"
              onClick={() => {
                setBudgetInput(formatBRLInput(budget));
                setBudgetModalOpen(true);
              }}
              aria-label="Editar orçamento previsto da lista"
              className="w-full flex flex-col gap-1 mb-gutter-sm px-gutter-sm py-1.5 rounded-lg bg-light-surface-container-low hover:bg-light-surface-container transition-colors text-left cursor-pointer"
            >
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                  Meta: <span className="font-mono text-light-on-surface tabular-nums font-semibold">{formatBRL(budget)}</span>
                </span>
                <span
                  className={`font-mono text-label-sm tabular-nums font-semibold whitespace-nowrap ${
                    isOver ? 'text-light-error' : isNear ? 'text-warning' : 'text-light-primary'
                  }`}
                >
                  {isOver
                    ? `Excedido ${formatBRL(Math.abs(available))}`
                    : `Disp. ${formatBRL(available)}`}
                </span>
              </div>
              <div className="w-full h-1 rounded-full bg-light-surface-container-high overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-surface-enter ${
                    isOver ? 'bg-light-error' : isNear ? 'bg-warning' : 'bg-light-primary'
                  }`}
                  style={{ width: `${barPct}%` }}
                />
              </div>
            </button>
          );
        })()}

        {/* Product Search */}
        <div className="relative flex items-center mb-gutter-sm">
          <AppIcon
            name="search"
            size={18}
            className="text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
          />
          <input
            type="text"
            inputMode="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar produto na lista..."
            aria-label="Buscar produto na lista"
            className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-10 pr-10 py-2 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Limpar busca"
              onClick={() => setSearchQuery('')}
              className="absolute right-1.5 w-7 h-7 rounded-full flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
            >
              <AppIcon name="close" size={16} />
            </button>
          )}
        </div>

        {/* Primary View Tabs: Faltam, No carrinho, Todos */}
        <div
          role="tablist"
          aria-label="Filtrar itens por status"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-light-surface-container-high"
        >
          <button
            type="button"
            role="tab"
            id="tab-remaining"
            aria-controls="panel-remaining"
            aria-selected={activeTab === 'remaining'}
            onClick={() => switchTab('remaining')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-h-[48px] sm:min-h-[40px] px-1.5 sm:px-2 py-1.5 sm:py-1 rounded-lg font-label text-label-md transition-all duration-state-change cursor-pointer ${
              activeTab === 'remaining'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <AppIcon name="checklist" size={16} className="shrink-0" />
            <span className="inline-flex items-center justify-center gap-1 min-w-0 max-w-full">
              <span className="truncate leading-tight">Faltam</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-label-sm leading-none tabular-nums shrink-0 ${
                  activeTab === 'remaining'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'bg-light-surface-container-lowest/70 text-light-on-surface-variant'
                }`}
              >
                {remainingBadgeCount}
              </span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-cart"
            aria-controls="panel-cart"
            aria-selected={activeTab === 'cart'}
            onClick={() => switchTab('cart')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-h-[48px] sm:min-h-[40px] px-1.5 sm:px-2 py-1.5 sm:py-1 rounded-lg font-label text-label-md transition-all duration-state-change cursor-pointer ${
              activeTab === 'cart'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <AppIcon
              name="shopping_basket"
              size={16}
              filled={activeTab === 'cart'}
              className="shrink-0"
            />
            <span className="inline-flex items-center justify-center gap-1 min-w-0 max-w-full">
              <span className="truncate leading-tight">Carrinho</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-label-sm leading-none tabular-nums shrink-0 ${
                  activeTab === 'cart'
                    ? 'bg-light-primary text-light-on-primary'
                    : purchased.length > 0
                      ? 'bg-light-surface-variant text-light-primary'
                      : 'bg-light-surface-container-lowest/70 text-light-on-surface-variant'
                }`}
              >
                {cartBadgeCount}
              </span>
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-all"
            aria-controls="panel-all"
            aria-selected={activeTab === 'all'}
            onClick={() => switchTab('all')}
            className={`flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 min-h-[48px] sm:min-h-[40px] px-1.5 sm:px-2 py-1.5 sm:py-1 rounded-lg font-label text-label-md transition-all duration-state-change cursor-pointer ${
              activeTab === 'all'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <AppIcon
              name="inventory_2"
              size={16}
              filled={activeTab === 'all'}
              className="shrink-0"
            />
            <span className="inline-flex items-center justify-center gap-1 min-w-0 max-w-full">
              <span className="truncate leading-tight">Todos</span>
              <span
                className={`px-1.5 py-0.5 rounded-full font-mono text-label-sm leading-none tabular-nums shrink-0 ${
                  activeTab === 'all'
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'bg-light-surface-container-lowest/70 text-light-on-surface-variant'
                }`}
              >
                {allBadgeCount}
              </span>
            </span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-lg pb-36 flex flex-col gap-gutter-md">
        {addedFeedback && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-xl bg-light-surface-variant text-light-primary border border-light-primary/20"
          >
            <div className="flex items-center gap-gutter-xs min-w-0">
              <AppIcon name="check_circle" size={16} filled />
              <span className="font-label text-label-md truncate">{addedFeedback}</span>
            </div>
            <div className="flex items-center gap-gutter-xs shrink-0">
              {activeTab === 'cart' && (
                <button
                  type="button"
                  onClick={() => {
                    setAddedFeedback(null);
                    switchTab('remaining');
                  }}
                  className="font-label text-label-md underline cursor-pointer"
                >
                  Ver em Faltam
                </button>
              )}
              <button
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setAddedFeedback(null)}
                className="w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-light-primary/10 cursor-pointer"
              >
                <AppIcon name="close" size={14} />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'remaining' ? (
          <section
            id="panel-remaining"
            role="tabpanel"
            aria-labelledby="tab-remaining"
            className="flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-md">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {isFiltering
                  ? `Mostrando ${filteredRemaining.length} de ${remaining.length} pendentes`
                  : remaining.length > 0
                    ? 'Toque no item para valor ou marque ao pegar'
                    : 'Todos os itens foram pegos'}
              </span>
              {isFiltering ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer"
                >
                  Limpar filtro
                </button>
              ) : (
                !normalizedQuery &&
                remainingGroups.length >= 2 && (
                  <button
                    type="button"
                    onClick={toggleAllGroups}
                    className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {allExpandedCollapsedState ? 'Expandir todas' : 'Recolher todas'}
                  </button>
                )
              )}
            </div>

            {isFiltering && filteredRemaining.length > 0 && filteredPurchased.length > 0 && (
              <button
                type="button"
                onClick={() => switchTab('cart')}
                className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg bg-light-surface-variant/70 text-light-primary hover:bg-light-surface-variant transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-gutter-xs font-label text-label-md">
                  <AppIcon name="shopping_basket" size={16} filled />
                  <span>
                    Também no carrinho: {filteredPurchased.length}{' '}
                    {filteredPurchased.length === 1 ? 'item' : 'itens'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-0.5 font-label text-label-md shrink-0">
                  <span>Ver</span>
                  <AppIcon name="chevron_right" size={16} />
                </span>
              </button>
            )}

            {remaining.length === 0 ? (
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
                <div className="flex items-center gap-gutter-md">
                  <span className="w-11 h-11 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                    <AppIcon name="task_alt" size={24} filled />
                  </span>
                  <div>
                    <p className="font-headline text-title-lg text-light-on-surface">
                      Lista completa!
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Todos os {totalItems} itens já estão no carrinho.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => switchTab('cart')}
                    className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-container-low text-light-primary hover:bg-light-surface-container font-label text-label-md cursor-pointer"
                  >
                    Revisar carrinho ({purchased.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('checkout')}
                    className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
                  >
                    Finalizar compra
                  </button>
                </div>
              </div>
            ) : filteredRemaining.length === 0 ? (
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
                <div className="flex items-start gap-gutter-md">
                  <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                    <AppIcon
                      name={filteredPurchased.length > 0 ? 'shopping_basket' : 'search'}
                      size={20}
                      filled={filteredPurchased.length > 0}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-title-md text-light-on-surface">
                      {filteredPurchased.length > 0
                        ? `Encontrado no carrinho (${filteredPurchased.length})`
                        : 'Nenhum item encontrado'}
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {filteredPurchased.length > 0
                        ? 'Não falta pegar nenhum item para este filtro, mas ele já está no carrinho.'
                        : 'Nenhum item da lista corresponde à busca atual.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {filteredPurchased.length > 0 && (
                    <button
                      type="button"
                      onClick={() => switchTab('cart')}
                      className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                    >
                      Ver no carrinho
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
                  >
                    Limpar filtro
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-start">
                {remainingGroups.map((group) => renderCategoryCard(group, 'remaining'))}
              </div>
            )}
          </section>
        ) : activeTab === 'cart' ? (
          <section
            id="panel-cart"
            role="tabpanel"
            aria-labelledby="tab-cart"
            className="flex flex-col gap-gutter-md"
          >
            {/* Cart Summary Header */}
            <div className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-xl bg-light-surface-container-low">
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {isFiltering
                    ? `Subtotal filtrado (${filteredPurchased.length} de ${purchased.length})`
                    : `${purchased.length} ${purchased.length === 1 ? 'item' : 'itens'} no carrinho`}
                </span>
                <span className="font-mono text-mono-md text-light-primary tabular-nums">
                  {formatBRL(isFiltering ? filteredCartSubtotal : cartTotal)}
                </span>
              </div>
              {isFiltering ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer"
                >
                  Limpar filtro
                </button>
              ) : !normalizedQuery && purchasedGroups.length >= 2 ? (
                <button
                  type="button"
                  onClick={toggleAllGroups}
                  className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer whitespace-nowrap"
                >
                  {allExpandedCollapsedState ? 'Expandir todas' : 'Recolher todas'}
                </button>
              ) : (
                <span className="font-label text-label-sm text-light-on-surface-variant text-right">
                  Toque no item para editar
                </span>
              )}
            </div>

            {isFiltering && filteredPurchased.length > 0 && filteredRemaining.length > 0 && (
              <button
                type="button"
                onClick={() => switchTab('remaining')}
                className="flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-high/70 text-light-on-surface hover:bg-light-surface-container-high transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-gutter-xs font-label text-label-md">
                  <AppIcon name="checklist" size={16} />
                  <span>
                    Ainda faltam pegar: {filteredRemaining.length}{' '}
                    {filteredRemaining.length === 1 ? 'item' : 'itens'}
                  </span>
                </span>
                <span className="inline-flex items-center gap-0.5 font-label text-label-md text-light-primary shrink-0">
                  <span>Ver</span>
                  <AppIcon name="chevron_right" size={16} />
                </span>
              </button>
            )}

            {purchased.length === 0 ? (
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center text-center gap-gutter-md">
                <span className="w-12 h-12 rounded-full bg-light-surface-container-low text-light-on-surface-variant flex items-center justify-center">
                  <AppIcon name="shopping_basket" size={24} />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <p className="font-body text-title-md text-light-on-surface">
                    Seu carrinho está vazio
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Marque os itens na aba Faltam conforme colocar no carrinho.
                  </p>
                </div>
                {remaining.length > 0 && (
                  <button
                    type="button"
                    onClick={() => switchTab('remaining')}
                    className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                  >
                    Ver itens que faltam ({remaining.length})
                  </button>
                )}
              </div>
            ) : filteredPurchased.length === 0 ? (
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
                <div className="flex items-start gap-gutter-md">
                  <span className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant flex items-center justify-center shrink-0">
                    <AppIcon
                      name={filteredRemaining.length > 0 ? 'checklist' : 'search'}
                      size={20}
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-title-md text-light-on-surface">
                      {filteredRemaining.length > 0
                        ? `Ainda falta pegar (${filteredRemaining.length})`
                        : 'Nenhum item no carrinho'}
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {filteredRemaining.length > 0
                        ? 'Esse produto ainda não foi adicionado ao carrinho.'
                        : 'Nenhum item do carrinho corresponde ao filtro atual.'}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  {filteredRemaining.length > 0 && (
                    <button
                      type="button"
                      onClick={() => switchTab('remaining')}
                      className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                    >
                      Ver pendentes
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
                  >
                    Limpar filtro
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-start">
                {purchasedGroups.map((group) => renderCategoryCard(group, 'cart'))}
              </div>
            )}
          </section>
        ) : (
          <section
            id="panel-all"
            role="tabpanel"
            aria-labelledby="tab-all"
            className="flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-md">
              <span className="font-label text-label-md text-light-on-surface-variant">
                {isFiltering
                  ? `Mostrando ${filteredAll.length} de ${totalItems} itens`
                  : totalItems > 0
                    ? `${remaining.length} pendentes · ${purchased.length} no carrinho`
                    : 'Nenhum item nesta lista'}
              </span>
              {isFiltering ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer"
                >
                  Limpar filtro
                </button>
              ) : (
                !normalizedQuery &&
                allGroups.length >= 2 && (
                  <button
                    type="button"
                    onClick={toggleAllGroups}
                    className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    {allExpandedCollapsedState ? 'Expandir todas' : 'Recolher todas'}
                  </button>
                )
              )}
            </div>

            {totalItems === 0 ? (
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-sm">
                <p className="font-headline text-title-lg text-light-on-surface">
                  Lista vazia
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Edite a lista para adicionar produtos ou começar suas compras.
                </p>
              </div>
            ) : filteredAll.length === 0 ? (
              <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
                <div className="flex items-start gap-gutter-md">
                  <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                    <AppIcon name="search" size={20} />
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-title-md text-light-on-surface">
                      Nenhum item encontrado
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      Nenhum item da lista corresponde à busca atual.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="self-start px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
                >
                  Limpar filtro
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-start">
                {allGroups.map((group) => renderCategoryCard(group, 'all'))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Sticky Bottom Checkout Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 shadow-[0_-6px_24px_-6px_rgba(27,28,26,0.08)]">
        <div className="max-w-[430px] md:max-w-5xl mx-auto px-page-margin md:px-6 py-gutter-md flex items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={() => switchTab(activeTab === 'cart' ? 'remaining' : 'cart')}
            aria-label={
              activeTab === 'cart' ? 'Voltar para itens pendentes' : 'Ver itens no carrinho'
            }
            className="flex flex-col text-left cursor-pointer group min-w-0"
          >
            <span className="font-label text-label-md text-light-on-surface-variant group-hover:text-light-primary transition-colors flex items-center gap-1">
              <span>Total no carrinho</span>
              <span className="tabular-nums">({purchased.length})</span>
            </span>
            <span className="font-mono text-mono-lg text-light-primary tabular-nums">
              {formatBRL(cartTotal)}
            </span>
            {activeList.budget && activeList.budget > 0 && (() => {
              const available = activeList.budget - cartTotal;
              const isOver = available < 0;
              return (
                <span
                  className={`font-label text-label-sm tabular-nums ${
                    isOver ? 'text-light-error font-semibold' : 'text-light-on-surface-variant'
                  }`}
                >
                  {isOver
                    ? `Excedido: ${formatBRL(Math.abs(available))}`
                    : `Disp.: ${formatBRL(available)}`}
                </span>
              );
            })()}
          </button>

          <button
            type="button"
            onClick={() => navigate('checkout')}
            className="inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-xl sm:px-gutter-2xl py-gutter-md min-h-[48px] rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change shrink-0 whitespace-nowrap cursor-pointer"
          >
            <span className="font-label text-label-lg">Finalizar compra</span>
          </button>
        </div>
      </footer>

      {/* Add Item to Category Modal */}
      {addItemCategory && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setAddItemCategory(null);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-item-modal-title"
            className="w-full max-w-[430px] md:max-w-lg bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-md max-h-[85vh]"
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                  <AppIcon
                    name={categoryIconMap.get(addItemCategory.toLowerCase()) ?? 'category'}
                    size={20}
                  />
                </span>
                <div className="min-w-0">
                  <h3
                    id="add-item-modal-title"
                    className="font-headline text-headline-md text-light-on-surface truncate"
                  >
                    Adicionar em {addItemCategory}
                  </h3>
                  {activeTab === 'cart' && (
                    <p className="font-label text-label-sm font-normal text-light-on-surface-variant">
                      O item será incluído na aba Faltam.
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setAddItemCategory(null)}
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container shrink-0 cursor-pointer"
              >
                <AppIcon name="close" size={18} />
              </button>
            </div>

            {/* Mode Switcher */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container-high">
              <button
                type="button"
                onClick={() => {
                  setAddItemError(null);
                  setAddItemMode('catalog');
                }}
                className={`min-h-[36px] rounded-lg font-label text-label-md transition-colors cursor-pointer ${
                  addItemMode === 'catalog'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Do catálogo
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddItemError(null);
                  setAddItemMode('new');
                }}
                className={`min-h-[36px] rounded-lg font-label text-label-md transition-colors cursor-pointer ${
                  addItemMode === 'new'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                Novo produto
              </button>
            </div>

            {addItemMode === 'catalog' ? (
              <div className="flex flex-col gap-gutter-sm min-h-0 flex-1">
                {categoryCatalogProducts.length > 4 && (
                  <div className="relative flex items-center">
                    <AppIcon
                      name="search"
                      size={17}
                      className="text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                    />
                    <input
                      type="text"
                      value={catalogSearch}
                      onChange={(e) => setCatalogSearch(e.target.value)}
                      placeholder={`Buscar em ${addItemCategory}...`}
                      className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant pl-9 pr-gutter-md py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex flex-col gap-gutter-xs overflow-y-auto max-h-[45vh] py-0.5 pr-gutter-md">
                  {categoryCatalogProducts.length === 0 ? (
                    <div className="rounded-xl bg-light-surface-container-low p-gutter-lg text-center flex flex-col gap-gutter-sm items-center">
                      <p className="font-body text-body-md text-light-on-surface-variant">
                        {hasAvailableNewCatalog
                          ? 'Nenhum produto encontrado para essa busca.'
                          : `Todos os produtos de ${addItemCategory} já estão na lista.`}
                      </p>
                      <button
                        type="button"
                        onClick={() => setAddItemMode('new')}
                        className="px-gutter-lg py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                      >
                        Cadastrar novo produto
                      </button>
                    </div>
                  ) : (
                    categoryCatalogProducts.map((product) => {
                      const alreadyInList = activeListProductIds.has(product.id);
                      const qty = catalogQtyMap[product.id] ?? 1;
                      return (
                        <div
                          key={product.id}
                          className={`rounded-xl px-gutter-md py-gutter-sm border flex items-center justify-between gap-gutter-sm ${
                            alreadyInList
                              ? 'bg-light-surface-container-low/60 border-light-outline-variant/30 opacity-75'
                              : 'bg-light-surface-container-lowest border-light-outline-variant/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="font-body text-title-md text-light-on-surface truncate leading-snug">
                              {product.name}
                            </p>
                            <p className="font-label text-label-sm font-normal text-light-on-surface-variant truncate">
                              {product.unit}
                              {product.brand ? ` · ${product.brand}` : ''}
                            </p>
                          </div>

                          {alreadyInList ? (
                            <span className="inline-flex items-center gap-1 px-gutter-md py-1 rounded-full bg-light-surface-variant text-light-primary font-label text-label-sm shrink-0">
                              <AppIcon name="check" size={13} filled />
                              <span>Na lista</span>
                            </span>
                          ) : (
                            <div className="flex items-center gap-gutter-xs shrink-0">
                              <div className="flex items-center bg-light-surface-container-low rounded-full p-0.5">
                                <button
                                  type="button"
                                  aria-label={`Diminuir quantidade de ${product.name}`}
                                  onClick={() => adjustCatalogQty(product, -1)}
                                  className="w-6 h-6 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center cursor-pointer"
                                >
                                  <AppIcon name="remove" size={13} />
                                </button>
                                <span className="font-mono text-label-sm text-light-on-surface tabular-nums px-1.5">
                                  {formatQty(qty)}
                                </span>
                                <button
                                  type="button"
                                  aria-label={`Aumentar quantidade de ${product.name}`}
                                  onClick={() => adjustCatalogQty(product, 1)}
                                  className="w-6 h-6 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center cursor-pointer"
                                >
                                  <AppIcon name="add" size={13} />
                                </button>
                              </div>
                              <button
                                type="button"
                                onClick={() => handleAddCatalogProduct(product)}
                                className="inline-flex items-center gap-1 px-gutter-md py-1.5 min-h-[32px] rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm cursor-pointer whitespace-nowrap"
                              >
                                <AppIcon name="add" size={14} />
                                <span>Incluir</span>
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {categoryCatalogProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAddItemMode('new')}
                    className="mt-1 self-center font-label text-label-md text-light-primary hover:underline cursor-pointer"
                  >
                    Não encontrou? Cadastrar novo em {addItemCategory}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleCreateAndAddProduct} className="flex flex-col gap-gutter-md">
                {addItemError && (
                  <div
                    role="alert"
                    className="rounded-lg bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-xs font-body text-body-md"
                  >
                    {addItemError}
                  </div>
                )}

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Nome do produto
                  </span>
                  <input
                    type="text"
                    autoFocus
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="Ex: Maçã Gala, Detergente..."
                    className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-light-on-surface">
                    Marca <span className="text-light-on-surface-variant font-normal">(opcional)</span>
                  </span>
                  <input
                    type="text"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    placeholder="Ex: Ypê, Camil..."
                    className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface">
                      Unidade
                    </span>
                    <select
                      value={newProdUnit}
                      onChange={(e) => {
                        setNewProdUnit(e.target.value);
                        setNewProdQty(1);
                      }}
                      className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none min-h-[42px]"
                    >
                      {units.map((u) => (
                        <option key={u.id} value={u.abbr}>
                          {u.name} ({u.abbr})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface">
                      Quantidade
                    </span>
                    <div className="flex items-center justify-between bg-light-surface-container-low border border-light-outline-variant rounded-md px-2 min-h-[42px]">
                      <button
                        type="button"
                        aria-label="Diminuir quantidade"
                        onClick={() => {
                          const step = getStepForUnit(newProdUnit);
                          setNewProdQty((q) => Math.max(step, Number((q - step).toFixed(2))));
                        }}
                        className="w-7 h-7 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer"
                      >
                        <AppIcon name="remove" size={15} />
                      </button>
                      <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                        {formatQty(newProdQty)}
                      </span>
                      <button
                        type="button"
                        aria-label="Aumentar quantidade"
                        onClick={() => {
                          const step = getStepForUnit(newProdUnit);
                          setNewProdQty((q) => Number((q + step).toFixed(2)));
                        }}
                        className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm cursor-pointer"
                      >
                        <AppIcon name="add" size={15} />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg shadow-sm transition-colors cursor-pointer mt-1"
                >
                  <AppIcon name="add" size={18} />
                  <span>Adicionar à lista</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Bottom-Sheet Keypad for Quantity & Price Entry */}
      {editingItem && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingItem(null);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sheet-item-title"
            className="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
          >
            {/* Sheet Header */}
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {editingItem.category} · {editingItem.unit}
                </span>
                <h3
                  id="sheet-item-title"
                  className="font-headline text-headline-md text-light-on-surface truncate"
                >
                  {editingItem.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Fechar teclado"
                onClick={() => setEditingItem(null)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
              >
                <AppIcon name="close" size={20} />
              </button>
            </div>

            {/* Quantity Stepper & Price Display */}
            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Quantidade
                </span>
                <div className="flex items-center justify-between gap-gutter-sm">
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    onClick={() => {
                      const step = getStepForUnit(editingItem.unit);
                      setEditQty((q) => Math.max(step, Number((q - step).toFixed(2))));
                    }}
                    className="w-9 h-9 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center shadow-sm hover:bg-light-surface-container cursor-pointer"
                  >
                    <AppIcon name="remove" size={18} />
                  </button>
                  <span className="font-mono text-mono-lg text-light-on-surface tabular-nums">
                    {formatQty(editQty)}
                  </span>
                  <button
                    type="button"
                    aria-label="Aumentar quantidade"
                    onClick={() => {
                      const step = getStepForUnit(editingItem.unit);
                      setEditQty((q) => Number((q + step).toFixed(2)));
                    }}
                    className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm hover:bg-light-primary-container cursor-pointer"
                  >
                    <AppIcon name="add" size={18} />
                  </button>
                </div>
              </div>

              <div className="bg-light-surface-container-low rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-xs border-2 border-light-primary">
                <span className="font-label text-label-md text-light-primary">
                  Valor unitário (R$)
                </span>
                <span className="font-mono text-mono-lg text-light-on-surface tabular-nums text-right">
                  {formatPriceOnly(editCents)}
                </span>
              </div>
            </div>

            {/* Numeric Keypad */}
            <div className="grid grid-cols-3 gap-gutter-sm">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                <button
                  key={digit}
                  type="button"
                  onClick={() => handleKeypadKey(digit)}
                  className="h-12 rounded-md bg-light-surface-container-low hover:bg-light-surface-container active:bg-light-surface-container-high font-mono text-mono-md text-light-on-surface transition-colors cursor-pointer"
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                onClick={() => handleKeypadKey('clear')}
                className="h-12 rounded-md bg-light-surface-container hover:bg-light-surface-container-high font-label text-label-md text-light-on-surface-variant transition-colors cursor-pointer"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={() => handleKeypadKey('0')}
                className="h-12 rounded-md bg-light-surface-container-low hover:bg-light-surface-container active:bg-light-surface-container-high font-mono text-mono-md text-light-on-surface transition-colors cursor-pointer"
              >
                0
              </button>
              <button
                type="button"
                aria-label="Apagar dígito"
                onClick={() => handleKeypadKey('back')}
                className="h-12 rounded-md bg-light-surface-container hover:bg-light-surface-container-high text-light-on-surface flex items-center justify-center transition-colors cursor-pointer"
              >
                <AppIcon name="backspace" size={20} />
              </button>
            </div>

            {/* Confirm CTA */}
            <button
              type="button"
              onClick={handleConfirmEntry}
              className="w-full min-h-[52px] inline-flex items-center justify-between gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-lg rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg">Confirmar no carrinho</span>
              <span className="font-mono text-mono-md tabular-nums">
                {formatBRL(editQty * (editCents / 100))}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* List Switcher Modal */}
      {listModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setListModalOpen(false);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="list-modal-title"
            className="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
          >
            <div className="flex items-center justify-between">
              <h3
                id="list-modal-title"
                className="font-headline text-headline-md text-light-on-surface"
              >
                Escolher lista
              </h3>
              <button
                type="button"
                aria-label="Fechar listas"
                onClick={() => setListModalOpen(false)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer"
              >
                <AppIcon name="close" size={20} />
              </button>
            </div>
            <div className="flex flex-col gap-gutter-md max-h-[60vh] overflow-y-auto py-0.5 pr-gutter-md">
              {lists.map((l) => {
                const isCurrent = l.id === activeList.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setActiveListId(l.id);
                      setActiveTab('remaining');
                      setCollapsedKeys({});
                      clearFilters();
                      setListModalOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-gutter-lg rounded-lg transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container'
                    }`}
                  >
                    <div className="text-left">
                      <div className="font-headline text-title-md">{l.name}</div>
                      <div
                        className={`font-body text-body-md ${
                          isCurrent
                            ? 'text-light-on-primary/80'
                            : 'text-light-on-surface-variant'
                        }`}
                      >
                        {l.store} · {l.items.length} itens
                      </div>
                    </div>
                    {isCurrent && (
                      <AppIcon name="check_circle" size={20} filled />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Store Switcher Modal */}
      {storeModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setStoreModalOpen(false);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="store-modal-title"
            className="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
          >
            <div className="flex items-center justify-between">
              <h3
                id="store-modal-title"
                className="font-headline text-headline-md text-light-on-surface"
              >
                Estabelecimento atual
              </h3>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setStoreModalOpen(false)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer"
              >
                <AppIcon name="close" size={20} />
              </button>
            </div>
            <input
              type="text"
              value={customStoreInput}
              onChange={(e) => setCustomStoreInput(e.target.value)}
              placeholder="Nome do mercado"
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                updateListStore(activeList.id, customStoreInput);
                setStoreModalOpen(false);
              }}
              className="w-full min-h-[48px] bg-light-primary text-light-on-primary rounded-full font-label text-label-lg cursor-pointer"
            >
              Confirmar mercado
            </button>
          </div>
        </div>
      )}

      {/* Budget Modal */}
      {budgetModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setBudgetModalOpen(false);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="budget-modal-title"
            className="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3
                  id="budget-modal-title"
                  className="font-headline text-headline-md text-light-on-surface"
                >
                  Orçamento previsto
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Meta de gasto para {activeList.name}
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                onClick={() => setBudgetModalOpen(false)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface cursor-pointer shrink-0"
              >
                <AppIcon name="close" size={20} />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Valor da meta (R$)
              </span>
              <div className="relative flex items-center">
                <span className="font-mono text-mono-md text-light-on-surface-variant absolute left-gutter-lg pointer-events-none">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="0,00"
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-mono text-mono-lg text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </label>

            {(() => {
              const previewBudget = parseBRLInput(budgetInput);
              if (!previewBudget) return null;
              const diff = previewBudget - cartTotal;
              const isOver = diff < 0;
              return (
                <div className="rounded-lg bg-light-surface-container-low px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    No carrinho agora: <strong className="font-mono text-light-on-surface">{formatBRL(cartTotal)}</strong>
                  </span>
                  <span
                    className={`font-mono text-mono-sm font-semibold tabular-nums ${
                      isOver ? 'text-light-error' : 'text-light-primary'
                    }`}
                  >
                    {isOver ? `Excede ${formatBRL(Math.abs(diff))}` : `Restam ${formatBRL(diff)}`}
                  </span>
                </div>
              );
            })()}

            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  updateListBudget(activeList.id, parseBRLInput(budgetInput));
                  setBudgetModalOpen(false);
                }}
                className="w-full min-h-[48px] bg-light-primary text-light-on-primary rounded-full font-label text-label-lg cursor-pointer"
              >
                Salvar orçamento
              </button>
              {activeList.budget && activeList.budget > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    updateListBudget(activeList.id, undefined);
                    setBudgetModalOpen(false);
                  }}
                  className="w-full min-h-[42px] bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error rounded-full font-label text-label-md cursor-pointer transition-colors"
                >
                  Remover orçamento
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};

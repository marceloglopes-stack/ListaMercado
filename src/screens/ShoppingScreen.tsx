import React, { useEffect, useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import type { ShoppingListItem } from '../types';
import { formatBRL, formatPriceOnly, formatQty } from '../utils/format';

export const ShoppingScreen: React.FC = () => {
  const {
    lists,
    activeList,
    setActiveListId,
    toggleListItemChecked,
    updateListItemEntry,
    updateListStore,
    navigate,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'remaining' | 'cart'>('remaining');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todas');
  const [listModalOpen, setListModalOpen] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);
  const [customStoreInput, setCustomStoreInput] = useState('');

  // Keypad sheet state
  const [editingItem, setEditingItem] = useState<ShoppingListItem | null>(null);
  const [editQty, setEditQty] = useState(1);
  const [editCents, setEditCents] = useState(0);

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

  const listCategories = useMemo(() => {
    if (!activeList) return ['Todas'];
    const unique = Array.from(new Set(activeList.items.map((i) => i.category)));
    return ['Todas', ...unique];
  }, [activeList]);

  useEffect(() => {
    if (!listCategories.includes(activeCategory)) {
      setActiveCategory('Todas');
    }
  }, [listCategories, activeCategory]);

  const switchTab = (tab: 'remaining' | 'cart') => {
    setActiveTab(tab);
    if (window.scrollY > 80) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const clearFilters = () => {
    setSearchQuery('');
    setActiveCategory('Todas');
  };

  const remaining = useMemo(
    () => (activeList ? activeList.items.filter((i) => !i.checked) : []),
    [activeList]
  );
  const purchased = useMemo(
    () => (activeList ? activeList.items.filter((i) => i.checked) : []),
    [activeList]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isFiltering = normalizedQuery.length > 0 || activeCategory !== 'Todas';

  const filteredRemaining = useMemo(() => {
    return remaining.filter((item) => {
      const matchCat = activeCategory === 'Todas' || item.category === activeCategory;
      const matchSearch =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery);
      return matchCat && matchSearch;
    });
  }, [remaining, normalizedQuery, activeCategory]);

  const filteredPurchased = useMemo(() => {
    return purchased.filter((item) => {
      const matchCat = activeCategory === 'Todas' || item.category === activeCategory;
      const matchSearch =
        !normalizedQuery ||
        item.name.toLowerCase().includes(normalizedQuery) ||
        item.category.toLowerCase().includes(normalizedQuery);
      return matchCat && matchSearch;
    });
  }, [purchased, normalizedQuery, activeCategory]);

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
    return Array.from(groups.entries()).map(([category, groupItemsList]) => ({
      category,
      items: groupItemsList,
    }));
  };

  const shouldGroupRemaining =
    activeCategory === 'Todas' &&
    filteredRemaining.length >= 6 &&
    new Set(filteredRemaining.map((i) => i.category)).size >= 2;

  const shouldGroupPurchased =
    activeCategory === 'Todas' &&
    filteredPurchased.length >= 6 &&
    new Set(filteredPurchased.map((i) => i.category)).size >= 2;

  const remainingGroups = useMemo(
    () => (shouldGroupRemaining ? groupItems(filteredRemaining) : []),
    [shouldGroupRemaining, filteredRemaining]
  );

  const purchasedGroups = useMemo(
    () => (shouldGroupPurchased ? groupItems(filteredPurchased) : []),
    [shouldGroupPurchased, filteredPurchased]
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

  const renderRemainingCard = (item: ShoppingListItem, hideCategory = false) => {
    const hasPrice = item.price > 0;
    const subtotal = item.qty * item.price;

    return (
      <article
        key={item.id}
        className="bg-light-surface-container-lowest text-light-on-surface rounded-xl px-gutter-md py-gutter-md sm:px-gutter-lg shadow-[0_2px_10px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-sm"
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
              {hideCategory
                ? `${formatQty(item.qty)} ${item.unit}`
                : `${item.category} · ${formatQty(item.qty)} ${item.unit}`}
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

  const renderCartCard = (item: ShoppingListItem, hideCategory = false) => {
    const hasPrice = item.price > 0;
    const subtotal = item.qty * item.price;

    return (
      <article
        key={item.id}
        className="bg-light-surface-container-lowest border border-light-primary/15 text-light-on-surface rounded-xl px-gutter-md py-gutter-md sm:px-gutter-lg flex items-center justify-between gap-gutter-sm"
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
              {hideCategory
                ? `${formatQty(item.qty)} ${item.unit} × ${formatBRL(item.price)}`
                : `${item.category} · ${formatQty(item.qty)} ${item.unit} × ${formatBRL(item.price)}`}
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

  return (
    <AppShell>
      {/* Compact Sticky Header with Segmented Tabs */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-sm md:pt-gutter-lg pb-gutter-sm border-b border-light-outline-variant/40">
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
          className="w-full flex flex-col gap-1 mb-gutter-sm text-left cursor-pointer group"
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

        {/* Primary View Tabs: Faltam pegar vs No carrinho */}
        <div
          role="tablist"
          aria-label="Separar itens pendentes e no carrinho"
          className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container-high mb-gutter-sm"
        >
          <button
            type="button"
            role="tab"
            id="tab-remaining"
            aria-controls="panel-remaining"
            aria-selected={activeTab === 'remaining'}
            onClick={() => switchTab('remaining')}
            className={`flex items-center justify-center gap-gutter-xs min-h-[40px] px-gutter-sm rounded-lg font-label text-label-md transition-all duration-state-change cursor-pointer ${
              activeTab === 'remaining'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <AppIcon name="checklist" size={16} />
            <span className="truncate">Faltam</span>
            <span
              className={`px-1.5 py-0.5 rounded-full font-mono text-label-sm tabular-nums ${
                activeTab === 'remaining'
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'bg-light-surface-container-lowest/70 text-light-on-surface-variant'
              }`}
            >
              {remainingBadgeCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            id="tab-cart"
            aria-controls="panel-cart"
            aria-selected={activeTab === 'cart'}
            onClick={() => switchTab('cart')}
            className={`flex items-center justify-center gap-gutter-xs min-h-[40px] px-gutter-sm rounded-lg font-label text-label-md transition-all duration-state-change cursor-pointer ${
              activeTab === 'cart'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            <AppIcon
              name="shopping_basket"
              size={16}
              filled={activeTab === 'cart'}
            />
            <span className="truncate">No carrinho</span>
            <span
              className={`px-1.5 py-0.5 rounded-full font-mono text-label-sm tabular-nums ${
                activeTab === 'cart'
                  ? 'bg-light-primary text-light-on-primary'
                  : purchased.length > 0
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'bg-light-surface-container-lowest/70 text-light-on-surface-variant'
              }`}
            >
              {cartBadgeCount}
            </span>
          </button>
        </div>

        {/* Product Search & Category Filter */}
        <div className="flex flex-col gap-gutter-xs">
          <div className="relative flex items-center">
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

          {listCategories.length > 2 && (
            <div className="flex items-center gap-gutter-xs overflow-x-auto pt-0.5 pb-0.5">
              {listCategories.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`px-gutter-md py-1 min-h-[30px] rounded-full font-label text-label-md shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-md pb-32 flex flex-col gap-gutter-md">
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
                    ? 'Toque para lançar valor ou marque ao pegar'
                    : 'Todos os itens foram pegos'}
              </span>
              {isFiltering && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="font-label text-label-md text-light-primary hover:underline shrink-0 cursor-pointer"
                >
                  Limpar filtro
                </button>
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
                        : 'Nenhum item da lista corresponde à busca ou categoria atual.'}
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
            ) : shouldGroupRemaining ? (
              <div className="flex flex-col gap-gutter-lg">
                {remainingGroups.map((group) => (
                  <div key={group.category} className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide">
                        {group.category}
                      </h2>
                      <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                        {group.items.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                      {group.items.map((item) => renderRemainingCard(item, true))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                {filteredRemaining.map((item) => renderRemainingCard(item))}
              </div>
            )}
          </section>
        ) : (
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
            ) : shouldGroupPurchased ? (
              <div className="flex flex-col gap-gutter-lg">
                {purchasedGroups.map((group) => (
                  <div key={group.category} className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="font-label text-label-md text-light-on-surface-variant uppercase tracking-wide">
                        {group.category}
                      </h2>
                      <span className="font-mono text-label-sm text-light-on-surface-variant tabular-nums">
                        {group.items.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                      {group.items.map((item) => renderCartCard(item, true))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                {filteredPurchased.map((item) => renderCartCard(item))}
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
                      if (editQty > 0.5) {
                        const step = editingItem.unit === 'kg' ? 0.5 : 1;
                        setEditQty((q) => Math.max(0.5, Number((q - step).toFixed(1))));
                      }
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
                      const step = editingItem.unit === 'kg' ? 0.5 : 1;
                      setEditQty((q) => Number((q + step).toFixed(1)));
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
            <div className="flex flex-col gap-gutter-md max-h-[60vh] overflow-y-auto">
              {lists.map((l) => {
                const isCurrent = l.id === activeList.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      setActiveListId(l.id);
                      setActiveTab('remaining');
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
    </AppShell>
  );
};

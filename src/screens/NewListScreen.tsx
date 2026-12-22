import React, { useEffect, useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';
import type { DeleteCheckResult, ShoppingListItem } from '../types';
import { formatBRLInput, formatQty, parseBRLInput } from '../utils/format';

export const NewListScreen: React.FC = () => {
  const {
    products,
    categories,
    units,
    editingList,
    createList,
    updateList,
    checkDeleteList,
    deleteList,
    navigate,
  } = useApp();

  const isEditing = Boolean(editingList);

  const [name, setName] = useState(
    editingList?.name ?? (products.length > 0 ? 'Compra da Semana' : '')
  );
  const [store, setStore] = useState(
    editingList?.store ?? (products.length > 0 ? 'Atacadão Central' : '')
  );
  const [budgetInput, setBudgetInput] = useState(() => formatBRLInput(editingList?.budget));
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todas');
  const [selectedMap, setSelectedMap] = useState<Record<number, number>>(() => {
    if (editingList) {
      const map: Record<number, number> = {};
      editingList.items.forEach((item) => {
        map[item.id] = item.qty;
      });
      return map;
    }
    const initial: Record<number, number> = {};
    products.slice(0, 3).forEach((p) => {
      initial[p.id] = p.id === 1 ? 2 : p.id === 2 ? 3 : 1;
    });
    return initial;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [savedSummary, setSavedSummary] = useState('');
  const [deleteCheck, setDeleteCheck] = useState<DeleteCheckResult | null>(null);

  useEffect(() => {
    if (editingList) {
      setName(editingList.name);
      setStore(editingList.store);
      setBudgetInput(formatBRLInput(editingList.budget));
      const map: Record<number, number> = {};
      editingList.items.forEach((item) => {
        map[item.id] = item.qty;
      });
      setSelectedMap(map);
    } else {
      setName(products.length > 0 ? 'Compra da Semana' : '');
      setStore(products.length > 0 ? 'Atacadão Central' : '');
      setBudgetInput('');
      const initial: Record<number, number> = {};
      products.slice(0, 3).forEach((p) => {
        initial[p.id] = p.id === 1 ? 2 : p.id === 2 ? 3 : 1;
      });
      setSelectedMap(initial);
    }
    setSearchQuery('');
    setActiveCategory('Todas');
  }, [editingList, products.length]);

  const unitStepByAbbr = useMemo(() => {
    const map = new Map<string, number>();
    units.forEach((u) => {
      map.set(u.abbr.toLowerCase(), u.mode.startsWith('Fracionada') ? 0.5 : 1);
    });
    return map;
  }, [units]);

  const selectedCount = Object.keys(selectedMap).length;

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'Todas' || p.category === activeCategory;
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [products, activeCategory, searchQuery]);

  const toggleProduct = (id: number) => {
    setSelectedMap((prev) => {
      if (prev[id] !== undefined) {
        const next = { ...prev };
        delete next[id];
        return next;
      }
      return { ...prev, [id]: 1 };
    });
  };

  const adjustQty = (id: number, unitAbbr: string, direction: 1 | -1) => {
    const step = unitStepByAbbr.get(unitAbbr.toLowerCase()) ?? 1;
    setSelectedMap((prev) => {
      const current = prev[id] ?? 1;
      const nextQty = Math.max(step, Number((current + direction * step).toFixed(2)));
      return { ...prev, [id]: nextQty };
    });
  };

  const handleSave = () => {
    const finalName = name.trim() || (isEditing ? 'Lista de compras' : 'Nova Lista');
    const finalStore = store.trim() || 'Supermercado';

    const existingById = new Map(
      (editingList?.items ?? []).map((item) => [item.id, item])
    );

    const items: ShoppingListItem[] = products
      .filter((p) => selectedMap[p.id] !== undefined)
      .map((p) => {
        const prevItem = existingById.get(p.id);
        return {
          id: p.id,
          name: p.name,
          category: p.category,
          unit: p.unit,
          qty: selectedMap[p.id],
          price: prevItem?.price ?? 0,
          checked: prevItem?.checked ?? false,
        };
      });

    const parsedBudget = parseBRLInput(budgetInput);

    if (editingList) {
      updateList(editingList.id, finalName, finalStore, items, parsedBudget);
      setSavedSummary(
        `${finalName} (${finalStore}) atualizada com ${items.length} ${
          items.length === 1 ? 'produto' : 'produtos'
        }${parsedBudget ? ` · meta de R$ ${parsedBudget.toFixed(2).replace('.', ',')}` : ''}.`
      );
    } else {
      createList(finalName, finalStore, items, parsedBudget);
      setSavedSummary(
        `${finalName} (${finalStore}) salva com ${items.length} ${
          items.length === 1 ? 'produto' : 'produtos'
        }${parsedBudget ? ` · meta de R$ ${parsedBudget.toFixed(2).replace('.', ',')}` : ''}.`
      );
    }
    setModalOpen(true);
  };

  const categoryTabs = ['Todas', ...categories.map((c) => c.name)];

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('lists')}
              aria-label="Voltar para listas"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change shrink-0 cursor-pointer"
            >
              <AppIcon name="arrow_back" size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                {isEditing ? 'Editar lista' : 'Nova lista'}
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                {isEditing ? 'Atualize os dados e produtos' : 'Monte sua lista de compras'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-gutter-xs shrink-0">
            <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary shrink-0">
              <span className="font-mono text-mono-sm tabular-nums whitespace-nowrap">
                {selectedCount} {selectedCount === 1 ? 'item' : 'itens'}
              </span>
            </span>
            {editingList && (
              <button
                type="button"
                aria-label={`Excluir lista ${editingList.name}`}
                onClick={() => setDeleteCheck(checkDeleteList(editingList.id))}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 transition-colors cursor-pointer"
              >
                <AppIcon name="delete" size={20} />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Form Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-32 flex flex-col gap-gutter-2xl">
        {/* List Identity Card */}
        <section
          aria-labelledby="identity-heading"
          className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-lg"
        >
          <h2
            id="identity-heading"
            className="font-headline text-title-lg text-light-on-surface"
          >
            Dados da lista
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nome da lista
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Compra do Mês, Churrasco..."
                className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Estabelecimento preferido
              </span>
              <div className="relative flex items-center">
                <AppIcon
                  name="storefront"
                  size={20}
                  className="text-light-on-surface-variant absolute left-gutter-lg pointer-events-none"
                />
                <input
                  type="text"
                  value={store}
                  onChange={(e) => setStore(e.target.value)}
                  placeholder="Nome do supermercado"
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Orçamento previsto{' '}
                <span className="font-normal text-light-on-surface-variant">(opcional)</span>
              </span>
              <div className="relative flex items-center">
                <span className="font-mono text-mono-sm text-light-on-surface-variant absolute left-gutter-lg pointer-events-none">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  placeholder="0,00"
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-mono text-mono-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </label>
          </div>
        </section>

        {/* Include Products Section */}
        <section aria-labelledby="products-heading" className="flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2
              id="products-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Incluir produtos
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              Do catálogo
            </span>
          </div>

          {/* Search Product */}
          <label className="flex flex-col">
            <div className="relative flex items-center">
              <AppIcon
                name="search"
                size={20}
                className="text-light-on-surface-variant absolute left-gutter-lg pointer-events-none"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar produto para incluir..."
                className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </div>
          </label>

          {/* Category Filter Chips */}
          <div className="flex items-center gap-gutter-sm overflow-x-auto pt-0.5 pb-gutter-md">
            {categoryTabs.map((cat) => {
              const active = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`px-gutter-lg py-gutter-sm min-h-[38px] rounded-full font-label text-label-md shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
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

          {/* Catalog Product Cards */}
          {products.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Você ainda não tem produtos cadastrados. Salve a lista mesmo assim ou cadastre seus produtos primeiro.
              </p>
              <button
                type="button"
                onClick={() => navigate('products')}
                className="inline-flex items-center gap-gutter-xs px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-variant text-light-primary font-label text-label-md cursor-pointer"
              >
                <AppIcon name="add" size={16} />
                <span>Cadastrar produtos</span>
              </button>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)]">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Nenhum produto encontrado nesta seleção.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
              {filteredProducts.map((item) => {
                const isSelected = selectedMap[item.id] !== undefined;
                const qty = selectedMap[item.id] ?? 1;
                return (
                  <article
                    key={item.id}
                    className={`bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-md transition-colors ${
                      isSelected
                        ? 'border-2 border-light-primary'
                        : 'border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-md min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => toggleProduct(item.id)}
                        aria-label={`${isSelected ? 'Remover' : 'Incluir'} ${item.name}`}
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors duration-state-change cursor-pointer ${
                          isSelected
                            ? 'bg-light-primary text-light-on-primary'
                            : 'border-2 border-light-outline hover:border-light-primary'
                        }`}
                      >
                        {isSelected && (
                          <AppIcon name="check" size={16} />
                        )}
                      </button>
                      <div
                        onClick={() => toggleProduct(item.id)}
                        className="min-w-0 flex-1 cursor-pointer"
                      >
                        <h3 className="font-body text-title-md text-light-on-surface truncate">
                          {item.name}
                        </h3>
                        <p className="font-body text-body-md text-light-on-surface-variant truncate">
                          {item.category} · {item.unit}
                          {item.brand ? ` · ${item.brand}` : ''}
                        </p>
                      </div>
                    </div>

                    {isSelected ? (
                      <div className="flex items-center gap-gutter-xs bg-light-surface-container-low rounded-full p-gutter-xs shrink-0">
                        <button
                          type="button"
                          aria-label={`Diminuir quantidade de ${item.name}`}
                          onClick={() => adjustQty(item.id, item.unit, -1)}
                          className="w-7 h-7 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center shadow-sm cursor-pointer"
                        >
                          <AppIcon name="remove" size={16} />
                        </button>
                        <span className="font-mono text-mono-sm text-light-on-surface tabular-nums px-gutter-xs">
                          {formatQty(qty)}
                        </span>
                        <button
                          type="button"
                          aria-label={`Aumentar quantidade de ${item.name}`}
                          onClick={() => adjustQty(item.id, item.unit, 1)}
                          className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shadow-sm cursor-pointer"
                        >
                          <AppIcon name="add" size={16} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => toggleProduct(item.id)}
                        className="px-gutter-md py-gutter-xs min-h-[36px] rounded-full bg-light-surface-container-low text-light-primary font-label text-label-md hover:bg-light-surface-variant transition-colors shrink-0 whitespace-nowrap cursor-pointer"
                      >
                        Incluir
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Sticky Bottom CTA */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 shadow-[0_-6px_24px_-6px_rgba(27,28,26,0.08)]">
        <div className="max-w-[430px] md:max-w-5xl mx-auto px-page-margin md:px-6 py-gutter-lg flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            className="w-full md:w-auto md:min-w-[280px] min-h-[48px] inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-md rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change cursor-pointer"
          >
            <AppIcon name="playlist_add_check" size={20} />
            <span className="font-label text-label-lg whitespace-nowrap">
              {isEditing ? 'Salvar alterações' : 'Salvar lista'} ({selectedCount}{' '}
              {selectedCount === 1 ? 'produto' : 'produtos'})
            </span>
          </button>
        </div>
      </footer>

      <SuccessModal
        open={modalOpen}
        title={isEditing ? 'Lista atualizada' : 'Lista criada'}
        summary={savedSummary}
        onClose={() => {
          setModalOpen(false);
          navigate('lists');
        }}
      />

      <ConfirmConsistencyModal
        open={Boolean(deleteCheck)}
        title={`Excluir "${editingList?.name ?? ''}"?`}
        message={deleteCheck?.warningMessage ?? ''}
        mode="confirm"
        confirmLabel="Excluir lista"
        onConfirm={() => {
          if (editingList) {
            deleteList(editingList.id);
            setDeleteCheck(null);
            navigate('lists');
          }
        }}
        onCancel={() => setDeleteCheck(null)}
      />
    </AppShell>
  );
};

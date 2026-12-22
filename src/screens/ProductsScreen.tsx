import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { useApp } from '../context/AppContext';
import type { DeleteCheckResult, Product } from '../types';

export const ProductsScreen: React.FC = () => {
  const {
    products,
    categories,
    startNewProduct,
    startEditProduct,
    checkDeleteProduct,
    deleteProduct,
    navigate,
  } = useApp();

  const [activeCategory, setActiveCategory] = useState('Todas');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<{
    product: Product;
    check: DeleteCheckResult;
  } | null>(null);

  const categoryTabs = useMemo(
    () => ['Todas', ...categories.map((c) => c.name)],
    [categories]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      const matchCat = activeCategory === 'Todas' || p.category === activeCategory;
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q));
      return matchCat && matchQ;
    });
  }, [products, activeCategory, searchQuery]);

  const handleRequestDelete = (product: Product) => {
    const check = checkDeleteProduct(product.id);
    setDeleteTarget({ product, check });
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-sm border-b border-light-outline-variant/40 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('cadastros')}
              aria-label="Voltar para cadastros"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
            >
              <AppIcon name="arrow_back" size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Produtos
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                <span className="tabular-nums">{products.length}</span> cadastrados
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewProduct}
            className="inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm min-h-[42px] rounded-full shadow-sm hover:bg-light-primary-container transition-colors shrink-0 whitespace-nowrap cursor-pointer"
          >
            <AppIcon name="add" size={18} />
            <span className="font-label text-label-lg">Novo</span>
          </button>
        </div>

        {/* Search */}
        <label className="flex flex-col gap-gutter-xs">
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
              placeholder="Buscar produto..."
              className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </div>
        </label>

        {/* Category Chips */}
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
      </header>

      {/* Main List */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-gutter-2xl">
        {products.length === 0 ? (
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-md">
            <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
              <AppIcon name="inventory_2" size={24} />
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-title-md text-light-on-surface">
                Nenhum produto cadastrado
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Comece cadastrando seus produtos favoritos para montar suas listas de compras.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewProduct}
              className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-xl py-gutter-sm min-h-[44px] rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              <AppIcon name="add" size={18} />
              <span>Novo produto</span>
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
            {filteredProducts.map((p) => (
              <article
                key={p.id}
                className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-md"
              >
                <div className="min-w-0 flex-1">
                  <h2 className="font-body text-title-md text-light-on-surface truncate">
                    {p.name}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant truncate">
                    {p.category} · {p.unit}
                    {p.brand ? ` · ${p.brand}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditProduct(p)}
                    aria-label={`Editar ${p.name}`}
                    className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="edit" size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(p)}
                    aria-label={`Excluir ${p.name}`}
                    className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="delete" size={18} />
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <ConfirmConsistencyModal
        open={Boolean(deleteTarget)}
        title={`Excluir "${deleteTarget?.product.name ?? ''}"?`}
        message={
          deleteTarget?.check.blockingReason ??
          deleteTarget?.check.warningMessage ??
          ''
        }
        affectedItems={deleteTarget?.check.affectedLabels ?? []}
        mode={deleteTarget?.check.blockingReason ? 'blocked' : 'confirm'}
        confirmLabel={
          deleteTarget && deleteTarget.check.affectedCount > 0
            ? 'Remover das listas e excluir'
            : 'Excluir produto'
        }
        onConfirm={() => {
          if (deleteTarget) {
            deleteProduct(deleteTarget.product.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
};

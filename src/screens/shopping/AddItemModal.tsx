import React from 'react';
import { AppIcon } from '../../components/AppIcon';
import { ModalBase } from '../../components/ModalBase';
import type { Product, UnitOfMeasure } from '../../types';
import { formatQty } from '../../utils/format';

interface AddItemModalProps {
  category: string | null;
  categoryIcon: string;
  activeTab: 'remaining' | 'cart' | 'all';
  mode: 'catalog' | 'new';
  catalogSearch: string;
  catalogProducts: Product[];
  hasAvailableNewCatalog: boolean;
  activeListProductIds: Set<number>;
  catalogQtyMap: Record<number, number>;
  units: UnitOfMeasure[];
  newProdName: string;
  newProdBrand: string;
  newProdUnit: string;
  newProdQty: number;
  error: string | null;
  getStepForUnit: (abbr: string) => number;
  onClose: () => void;
  onChangeMode: (mode: 'catalog' | 'new') => void;
  onChangeCatalogSearch: (value: string) => void;
  onAdjustCatalogQty: (product: Product, delta: 1 | -1) => void;
  onAddCatalogProduct: (product: Product) => void;
  onChangeNewProdName: (value: string) => void;
  onChangeNewProdBrand: (value: string) => void;
  onChangeNewProdUnit: (value: string) => void;
  onChangeNewProdQty: React.Dispatch<React.SetStateAction<number>>;
  onSubmitNewProduct: (e: React.FormEvent) => void;
}

export const AddItemModal: React.FC<AddItemModalProps> = ({
  category,
  categoryIcon,
  activeTab,
  mode,
  catalogSearch,
  catalogProducts,
  hasAvailableNewCatalog,
  activeListProductIds,
  catalogQtyMap,
  units,
  newProdName,
  newProdBrand,
  newProdUnit,
  newProdQty,
  error,
  getStepForUnit,
  onClose,
  onChangeMode,
  onChangeCatalogSearch,
  onAdjustCatalogQty,
  onAddCatalogProduct,
  onChangeNewProdName,
  onChangeNewProdBrand,
  onChangeNewProdUnit,
  onChangeNewProdQty,
  onSubmitNewProduct,
}) => (
  <ModalBase
    open={Boolean(category)}
    onClose={onClose}
    variant="sheet"
    ariaLabelledBy="add-item-modal-title"
    panelClassName="w-full max-w-[430px] md:max-w-lg bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-md max-h-[85vh]"
  >
    {category && (
      <>
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
              <AppIcon name={categoryIcon} size={20} />
            </span>
            <div className="min-w-0">
              <h3
                id="add-item-modal-title"
                className="font-headline text-headline-md text-light-on-surface truncate"
              >
                Adicionar em {category}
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
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container shrink-0 cursor-pointer"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-light-surface-container-high">
          <button
            type="button"
            onClick={() => onChangeMode('catalog')}
            className={`min-h-[36px] rounded-lg font-label text-label-md transition-colors cursor-pointer ${
              mode === 'catalog'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Do catálogo
          </button>
          <button
            type="button"
            onClick={() => onChangeMode('new')}
            className={`min-h-[36px] rounded-lg font-label text-label-md transition-colors cursor-pointer ${
              mode === 'new'
                ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:text-light-on-surface'
            }`}
          >
            Novo produto
          </button>
        </div>

        {mode === 'catalog' ? (
          <div className="flex flex-col gap-gutter-sm min-h-0 flex-1">
            {catalogProducts.length > 4 && (
              <div className="relative flex items-center">
                <AppIcon
                  name="search"
                  size={17}
                  className="text-light-on-surface-variant absolute left-gutter-md pointer-events-none"
                />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => onChangeCatalogSearch(e.target.value)}
                  placeholder={`Buscar em ${category}...`}
                  className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant pl-9 pr-gutter-md py-2 font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            )}

            <div className="flex flex-col gap-gutter-xs overflow-y-auto max-h-[45vh] py-0.5 pr-gutter-md">
              {catalogProducts.length === 0 ? (
                <div className="rounded-xl bg-light-surface-container-low p-gutter-lg text-center flex flex-col gap-gutter-sm items-center">
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {hasAvailableNewCatalog
                      ? 'Nenhum produto encontrado para essa busca.'
                      : `Todos os produtos de ${category} já estão na lista.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => onChangeMode('new')}
                    className="px-gutter-lg py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                  >
                    Cadastrar novo produto
                  </button>
                </div>
              ) : (
                catalogProducts.map((product) => {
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
                              onClick={() => onAdjustCatalogQty(product, -1)}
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
                              onClick={() => onAdjustCatalogQty(product, 1)}
                              className="w-6 h-6 rounded-full bg-light-surface-container-lowest text-light-on-surface flex items-center justify-center cursor-pointer"
                            >
                              <AppIcon name="add" size={13} />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => onAddCatalogProduct(product)}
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

            {catalogProducts.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeMode('new')}
                className="mt-1 self-center font-label text-label-md text-light-primary hover:underline cursor-pointer"
              >
                Não encontrou? Cadastrar novo em {category}
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={onSubmitNewProduct} className="flex flex-col gap-gutter-md">
            {error && (
              <div
                role="alert"
                className="rounded-lg bg-light-error-container text-light-on-error-container px-gutter-md py-gutter-xs font-body text-body-md"
              >
                {error}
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
                onChange={(e) => onChangeNewProdName(e.target.value)}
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
                onChange={(e) => onChangeNewProdBrand(e.target.value)}
                placeholder="Ex: Ypê, Camil..."
                className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface">Unidade</span>
                <select
                  value={newProdUnit}
                  onChange={(e) => {
                    onChangeNewProdUnit(e.target.value);
                    onChangeNewProdQty(1);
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
                <span className="font-label text-label-md text-light-on-surface">Quantidade</span>
                <div className="flex items-center justify-between bg-light-surface-container-low border border-light-outline-variant rounded-md px-2 min-h-[42px]">
                  <button
                    type="button"
                    aria-label="Diminuir quantidade"
                    onClick={() => {
                      const step = getStepForUnit(newProdUnit);
                      onChangeNewProdQty((q) => Math.max(step, Number((q - step).toFixed(2))));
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
                      onChangeNewProdQty((q) => Number((q + step).toFixed(2)));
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
      </>
    )}
  </ModalBase>
);

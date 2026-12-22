import React, { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';

export const NewProductScreen: React.FC = () => {
  const {
    categories,
    units,
    editingProduct,
    addProduct,
    updateProduct,
    navigate,
  } = useApp();

  const isEditing = Boolean(editingProduct);

  const [name, setName] = useState(editingProduct?.name ?? '');
  const [brand, setBrand] = useState(editingProduct?.brand ?? '');
  const [selectedCat, setSelectedCat] = useState(
    editingProduct?.category ?? categories[0]?.name ?? ''
  );
  const [selectedUnit, setSelectedUnit] = useState(
    editingProduct?.unit ?? units[0]?.abbr ?? ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [savedSummary, setSavedSummary] = useState('');

  useEffect(() => {
    setName(editingProduct?.name ?? '');
    setBrand(editingProduct?.brand ?? '');
    setSelectedCat(editingProduct?.category ?? categories[0]?.name ?? '');
    setSelectedUnit(editingProduct?.unit ?? units[0]?.abbr ?? '');
    setErrorMsg(null);
  }, [editingProduct, categories, units]);

  const handleSave = () => {
    const finalName = name.trim();
    if (!finalName) {
      setErrorMsg('Informe o nome do produto.');
      return;
    }
    if (!selectedCat) {
      setErrorMsg('Cadastre e selecione uma categoria antes de salvar o produto.');
      return;
    }
    if (!selectedUnit) {
      setErrorMsg('Cadastre e selecione uma unidade de medida antes de salvar o produto.');
      return;
    }

    try {
      if (editingProduct) {
        updateProduct(editingProduct.id, {
          name: finalName,
          brand,
          category: selectedCat,
          unit: selectedUnit,
        });
        setSavedSummary(`${finalName} (${selectedCat} · ${selectedUnit}) atualizado no catálogo.`);
      } else {
        addProduct({
          name: finalName,
          brand,
          category: selectedCat,
          unit: selectedUnit,
        });
        setSavedSummary(`${finalName} (${selectedCat} · ${selectedUnit}) salvo no catálogo.`);
      }
      setErrorMsg(null);
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar produto.');
    }
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('products')}
            aria-label="Voltar para produtos"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {isEditing ? 'Editar produto' : 'Novo produto'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEditing ? 'Atualize os dados do item no catálogo' : 'Adicione ao catálogo de compras'}
            </p>
          </div>
        </div>
      </header>

      {/* Main Form */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-36 flex flex-col gap-gutter-2xl">
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-light-error-container text-light-on-error-container px-gutter-lg py-gutter-md font-body text-body-md"
          >
            {errorMsg}
          </div>
        )}

        {/* Product Name & Brand */}
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Nome do produto
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Macarrão Espaguete 500 g"
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Marca preferida (opcional)
            </span>
            <input
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="Ex: Barilla, Camil, Pilão"
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>
        </section>

        {/* Category Selection */}
        <section aria-labelledby="cat-heading" className="flex flex-col gap-gutter-md">
          <h2 id="cat-heading" className="font-headline text-title-lg text-light-on-surface">
            Categoria
          </h2>
          {categories.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Nenhuma categoria cadastrada ainda.
              </p>
              <button
                type="button"
                onClick={() => navigate('categories')}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-variant text-light-primary font-label text-label-md shrink-0 cursor-pointer"
              >
                <AppIcon name="add" size={16} />
                <span>Cadastrar categoria</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {categories.map((cat) => {
                const active = selectedCat === cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedCat(cat.name)}
                    className={`px-gutter-lg py-gutter-sm min-h-[40px] rounded-full font-label text-label-md transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Unit Selection */}
        <section aria-labelledby="unit-heading" className="flex flex-col gap-gutter-md">
          <h2 id="unit-heading" className="font-headline text-title-lg text-light-on-surface">
            Unidade de medida padrão
          </h2>
          {units.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-lg border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Nenhuma unidade cadastrada ainda.
              </p>
              <button
                type="button"
                onClick={() => navigate('units')}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-variant text-light-primary font-label text-label-md shrink-0 cursor-pointer"
              >
                <AppIcon name="add" size={16} />
                <span>Cadastrar unidade</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-4 md:grid-cols-8 gap-gutter-sm">
              {units.map((u) => {
                const active = selectedUnit === u.abbr;
                return (
                  <button
                    key={u.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedUnit(u.abbr)}
                    className={`py-gutter-md px-gutter-xs rounded-xl flex flex-col items-center gap-gutter-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <span className="font-mono text-mono-md">{u.abbr}</span>
                    <span className="font-label text-label-md truncate max-w-full px-1">
                      {u.name}
                    </span>
                  </button>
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
            className="w-full md:w-auto md:min-w-[260px] min-h-[52px] inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-lg rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change cursor-pointer"
          >
            <AppIcon name="check" size={20} />
            <span className="font-label text-label-lg">
              {isEditing ? 'Salvar alterações' : 'Salvar produto'}
            </span>
          </button>
        </div>
      </footer>

      <SuccessModal
        open={modalOpen}
        title={isEditing ? 'Produto atualizado' : 'Produto cadastrado'}
        summary={savedSummary}
        onClose={() => {
          setModalOpen(false);
          navigate('products');
        }}
      />
    </AppShell>
  );
};

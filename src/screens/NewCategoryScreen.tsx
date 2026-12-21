import React, { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';

const CATEGORY_ICONS = [
  { icon: 'rice_bowl', label: 'Ícone mercearia' },
  { icon: 'local_drink', label: 'Ícone bebidas' },
  { icon: 'soap', label: 'Ícone higiene' },
  { icon: 'icecream', label: 'Ícone congelados' },
  { icon: 'pets', label: 'Ícone pet' },
  { icon: 'bakery_dining', label: 'Ícone padaria' },
  { icon: 'nutrition', label: 'Ícone hortifruti' },
  { icon: 'cleaning_services', label: 'Ícone limpeza' },
  { icon: 'set_meal', label: 'Ícone açougue' },
  { icon: 'egg_alt', label: 'Ícone laticínios' },
  { icon: 'home_repair_service', label: 'Ícone utilidades' },
  { icon: 'category', label: 'Ícone geral' },
];

export const NewCategoryScreen: React.FC = () => {
  const {
    products,
    editingCategory,
    addCategory,
    updateCategory,
    navigate,
  } = useApp();

  const isEditing = Boolean(editingCategory);

  const [name, setName] = useState(editingCategory?.name ?? '');
  const [selectedIcon, setSelectedIcon] = useState(editingCategory?.icon ?? 'local_drink');
  const [defaultCollapsed, setDefaultCollapsed] = useState(
    Boolean(editingCategory?.defaultCollapsed)
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [savedSummary, setSavedSummary] = useState('');

  useEffect(() => {
    setName(editingCategory?.name ?? '');
    setSelectedIcon(editingCategory?.icon ?? 'local_drink');
    setDefaultCollapsed(Boolean(editingCategory?.defaultCollapsed));
    setErrorMsg(null);
  }, [editingCategory]);

  const linkedCount = editingCategory
    ? products.filter((p) => p.category === editingCategory.name).length
    : 0;

  const handleSave = () => {
    const finalName = name.trim();
    if (!finalName) {
      setErrorMsg('Informe o nome da categoria.');
      return;
    }

    try {
      if (editingCategory) {
        updateCategory(editingCategory.id, {
          name: finalName,
          icon: selectedIcon,
          defaultCollapsed,
        });
        setSavedSummary(`Setor "${finalName}" atualizado e aplicado aos produtos vinculados.`);
      } else {
        addCategory({
          name: finalName,
          icon: selectedIcon,
          defaultCollapsed,
        });
        setSavedSummary(`Setor "${finalName}" pronto para classificar produtos.`);
      }
      setErrorMsg(null);
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar categoria.');
    }
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('categories')}
            aria-label="Voltar para categorias"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {isEditing ? 'Editar categoria' : 'Nova categoria'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEditing
                ? 'Atualize o nome e o ícone deste setor'
                : 'Organize os setores do mercado'}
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

        {/* Live Preview */}
        <section aria-label="Pré-visualização" className="flex flex-col gap-gutter-sm">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Pré-visualização
          </span>
          <article className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center gap-gutter-md">
            <span className="w-11 h-11 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
              <AppIcon name={selectedIcon} size={22} />
            </span>
            <div className="min-w-0">
              <h2 className="font-body text-title-md text-light-on-surface truncate">
                {name.trim() || 'Nova categoria'}
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant">
                <span className="tabular-nums">{linkedCount}</span>{' '}
                {linkedCount === 1 ? 'produto' : 'produtos'} ·{' '}
                {defaultCollapsed ? 'Inicia recolhida' : 'Inicia aberta'}
              </p>
            </div>
          </article>
        </section>

        {/* Form Inputs */}
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Nome da categoria
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Bebidas, Higiene Pessoal, Pet"
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <div className="flex flex-col gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface">
              Ícone do setor
            </span>
            <div className="grid grid-cols-4 md:grid-cols-6 gap-gutter-sm">
              {CATEGORY_ICONS.map((item) => {
                const active = selectedIcon === item.icon;
                return (
                  <button
                    key={item.icon}
                    type="button"
                    aria-label={item.label}
                    aria-pressed={active}
                    onClick={() => setSelectedIcon(item.icon)}
                    className={`h-12 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                    }`}
                  >
                    <AppIcon name={item.icon} size={22} />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <div>
              <span className="font-label text-label-md text-light-on-surface">
                Exibição inicial em &ldquo;Ir às compras&rdquo;
              </span>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Define se o card desta categoria abre expandido ou recolhido por padrão.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                aria-pressed={!defaultCollapsed}
                onClick={() => setDefaultCollapsed(false)}
                className={`min-h-[44px] px-gutter-md py-gutter-sm rounded-xl inline-flex items-center justify-center gap-gutter-xs font-label text-label-md transition-colors cursor-pointer ${
                  !defaultCollapsed
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <AppIcon name="unfold_more" size={18} />
                <span>Aberta</span>
              </button>
              <button
                type="button"
                aria-pressed={defaultCollapsed}
                onClick={() => setDefaultCollapsed(true)}
                className={`min-h-[44px] px-gutter-md py-gutter-sm rounded-xl inline-flex items-center justify-center gap-gutter-xs font-label text-label-md transition-colors cursor-pointer ${
                  defaultCollapsed
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
                }`}
              >
                <AppIcon name="unfold_less" size={18} />
                <span>Recolhida</span>
              </button>
            </div>
          </div>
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
              {isEditing ? 'Salvar alterações' : 'Salvar categoria'}
            </span>
          </button>
        </div>
      </footer>

      <SuccessModal
        open={modalOpen}
        title={isEditing ? 'Categoria atualizada' : 'Categoria cadastrada'}
        summary={savedSummary}
        onClose={() => {
          setModalOpen(false);
          navigate('categories');
        }}
      />
    </AppShell>
  );
};

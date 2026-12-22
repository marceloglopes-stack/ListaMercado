import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { useApp } from '../context/AppContext';
import type { Category, DeleteCheckResult } from '../types';

export const CategoriesScreen: React.FC = () => {
  const {
    categories,
    products,
    startNewCategory,
    startEditCategory,
    reorderCategories,
    setCategoriesPresentation,
    checkDeleteCategory,
    deleteCategory,
    navigate,
  } = useApp();

  const [deleteTarget, setDeleteTarget] = useState<{
    category: Category;
    check: DeleteCheckResult;
  } | null>(null);
  const [draggingId, setDraggingId] = useState<number | null>(null);
  const [dragOverId, setDragOverId] = useState<number | null>(null);

  const reassignOptions = useMemo(() => {
    if (!deleteTarget) return [];
    return categories
      .filter((c) => c.id !== deleteTarget.category.id)
      .map((c) => ({ id: c.id, label: c.name }));
  }, [categories, deleteTarget]);

  const activePreset = useMemo<'expanded' | 'collapsed' | 'first-open' | 'custom'>(() => {
    if (categories.length === 0) return 'expanded';
    const allOpen = categories.every((c) => !c.defaultCollapsed);
    if (allOpen) return 'expanded';
    const allCollapsed = categories.every((c) => Boolean(c.defaultCollapsed));
    if (allCollapsed) return 'collapsed';
    const onlyFirstOpen = categories.every((c, idx) =>
      idx === 0 ? !c.defaultCollapsed : Boolean(c.defaultCollapsed)
    );
    if (onlyFirstOpen) return 'first-open';
    return 'custom';
  }, [categories]);

  const collapsedCount = useMemo(
    () => categories.filter((c) => Boolean(c.defaultCollapsed)).length,
    [categories]
  );

  const handleRequestDelete = (category: Category) => {
    const check = checkDeleteCategory(category.id);
    setDeleteTarget({ category, check });
  };

  const handleMove = (index: number, delta: -1 | 1) => {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= categories.length) return;
    const ids = categories.map((c) => c.id);
    const [moved] = ids.splice(index, 1);
    ids.splice(targetIndex, 0, moved);
    reorderCategories(ids);
  };

  const handleDropOn = (targetId: number) => {
    if (draggingId === null || draggingId === targetId) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const ids = categories.map((c) => c.id);
    const fromIdx = ids.indexOf(draggingId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingId(null);
      setDragOverId(null);
      return;
    }
    const [moved] = ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, moved);
    reorderCategories(ids);
    setDraggingId(null);
    setDragOverId(null);
  };

  const presetOptions: Array<{
    key: 'expanded' | 'first-open' | 'collapsed';
    label: string;
    icon: string;
  }> = [
    { key: 'expanded', label: 'Todas abertas', icon: 'unfold_more' },
    { key: 'first-open', label: '1ª aberta', icon: 'checklist' },
    { key: 'collapsed', label: 'Todas recolhidas', icon: 'unfold_less' },
  ];

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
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
                Categorias
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                <span className="tabular-nums">{categories.length}</span> setores · ordem usada em Ir às compras
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewCategory}
            className="inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm min-h-[42px] rounded-full shadow-sm hover:bg-light-primary-container transition-colors shrink-0 whitespace-nowrap cursor-pointer"
          >
            <AppIcon name="add" size={18} />
            <span className="font-label text-label-lg">Nova</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-gutter-2xl flex flex-col gap-gutter-lg">
        {/* Shopping Screen Presentation Card */}
        <section
          aria-label="Apresentação em Ir às compras"
          className="bg-light-surface-container-lowest rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-xs">
            <div className="min-w-0">
              <h2 className="font-headline text-title-md text-light-on-surface">
                Exibição em &ldquo;Ir às compras&rdquo;
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant text-balance">
                Arraste ou use as setas para definir a ordem dos corredores. Escolha também como os cards abrem por padrão.
              </p>
            </div>
            {activePreset === 'custom' && (
              <span className="font-label text-label-sm text-light-primary bg-light-surface-variant px-gutter-sm py-1 rounded-full self-start sm:self-center shrink-0 whitespace-nowrap">
                Personalizado ({collapsedCount} recolh.)
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-gutter-xs">
            {presetOptions.map((opt) => {
              const active = activePreset === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoriesPresentation(opt.key)}
                  className={`min-h-[40px] px-gutter-sm py-gutter-xs rounded-lg inline-flex items-center justify-center gap-1.5 font-label text-label-md transition-colors cursor-pointer text-center ${
                    active
                      ? 'bg-light-primary text-light-on-primary shadow-sm'
                      : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container border border-light-outline-variant/60'
                  }`}
                >
                  <AppIcon name={opt.icon} size={15} className="hidden sm:inline" />
                  <span className="leading-tight">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Ordered Categories List */}
        <section aria-label="Ordem das categorias" className="flex flex-col gap-gutter-sm">
          {categories.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
                <AppIcon name="category" size={24} />
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <p className="font-headline text-title-md text-light-on-surface">
                  Nenhuma categoria cadastrada
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Cadastre as categorias dos corredores para organizar seus produtos e compras.
                </p>
              </div>
              <button
                type="button"
                onClick={startNewCategory}
                className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-xl py-gutter-sm min-h-[44px] rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
              >
                <AppIcon name="add" size={18} />
                <span>Nova categoria</span>
              </button>
            </div>
          ) : categories.map((cat, idx) => {
            const count = products.filter((p) => p.category === cat.name).length;
            const isFirst = idx === 0;
            const isLast = idx === categories.length - 1;
            const isCollapsed = Boolean(cat.defaultCollapsed);
            const isDragging = draggingId === cat.id;
            const isDragOver = dragOverId === cat.id && draggingId !== cat.id;

            return (
              <article
                key={cat.id}
                draggable
                onDragStart={(e) => {
                  setDraggingId(cat.id);
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', String(cat.id));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== cat.id) setDragOverId(cat.id);
                }}
                onDragLeave={() => {
                  if (dragOverId === cat.id) setDragOverId(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDropOn(cat.id);
                }}
                onDragEnd={() => {
                  setDraggingId(null);
                  setDragOverId(null);
                }}
                className={`bg-light-surface-container-lowest rounded-xl px-gutter-md py-gutter-md sm:px-gutter-xl sm:py-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-sm sm:gap-gutter-md transition-all ${
                  isDragging ? 'opacity-50 scale-[0.99]' : ''
                } ${
                  isDragOver
                    ? 'ring-2 ring-light-primary bg-light-surface-variant/25'
                    : ''
                }`}
              >
                <div className="flex items-center gap-gutter-sm sm:gap-gutter-md min-w-0">
                  {/* Drag Handle + Position */}
                  <div className="flex items-center gap-1 shrink-0 text-light-on-surface-variant">
                    <span
                      title="Arrastar para reordenar"
                      className="hidden sm:inline-flex cursor-grab active:cursor-grabbing p-0.5 hover:text-light-on-surface"
                    >
                      <AppIcon name="drag_indicator" size={18} />
                    </span>
                    <span className="w-7 h-7 rounded-full bg-light-surface-container-low text-light-on-surface-variant font-mono text-mono-sm font-semibold tabular-nums flex items-center justify-center">
                      {idx + 1}
                    </span>
                  </div>

                  {/* Category Icon */}
                  <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                    <AppIcon name={cat.icon} size={20} />
                  </span>

                  {/* Name & Metadata */}
                  <div className="min-w-0">
                    <h2 className="font-body text-title-md text-light-on-surface truncate">
                      {cat.name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-body text-label-md font-normal text-light-on-surface-variant">
                      <span>
                        <span className="tabular-nums">{count}</span>{' '}
                        {count === 1 ? 'produto' : 'produtos'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          isCollapsed ? 'text-light-on-surface-variant' : 'text-light-primary font-medium'
                        }
                      >
                        {isCollapsed ? 'Recolhida' : 'Aberta'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1 sm:gap-gutter-xs shrink-0">
                  {/* Reorder Buttons */}
                  <div className="flex flex-col sm:flex-row gap-0.5 sm:gap-1 mr-0.5 sm:mr-1">
                    <button
                      type="button"
                      disabled={isFirst}
                      onClick={() => handleMove(idx, -1)}
                      aria-label={`Subir ${cat.name}`}
                      title="Mover para cima"
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <AppIcon name="arrow_upward" size={16} />
                    </button>
                    <button
                      type="button"
                      disabled={isLast}
                      onClick={() => handleMove(idx, 1)}
                      aria-label={`Descer ${cat.name}`}
                      title="Mover para baixo"
                      className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <AppIcon name="arrow_downward" size={16} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => startEditCategory(cat)}
                    aria-label={`Editar ${cat.name}`}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="edit" size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(cat)}
                    aria-label={`Excluir ${cat.name}`}
                    className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="delete" size={18} />
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      <ConfirmConsistencyModal
        open={Boolean(deleteTarget)}
        title={`Excluir "${deleteTarget?.category.name ?? ''}"?`}
        message={
          deleteTarget?.check.blockingReason ??
          deleteTarget?.check.warningMessage ??
          ''
        }
        affectedItems={deleteTarget?.check.affectedLabels ?? []}
        mode={
          deleteTarget?.check.blockingReason
            ? 'blocked'
            : deleteTarget?.check.allowReassign
              ? 'reassign'
              : 'confirm'
        }
        reassignLabel="Mover produtos vinculados para"
        reassignOptions={reassignOptions}
        confirmLabel={
          deleteTarget?.check.allowReassign
            ? 'Mover e excluir categoria'
            : 'Excluir categoria'
        }
        onConfirm={(targetCategoryId) => {
          if (deleteTarget) {
            deleteCategory(deleteTarget.category.id, targetCategoryId);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
};

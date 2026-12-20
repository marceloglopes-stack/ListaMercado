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
    checkDeleteCategory,
    deleteCategory,
    navigate,
  } = useApp();

  const [deleteTarget, setDeleteTarget] = useState<{
    category: Category;
    check: DeleteCheckResult;
  } | null>(null);

  const reassignOptions = useMemo(() => {
    if (!deleteTarget) return [];
    return categories
      .filter((c) => c.id !== deleteTarget.category.id)
      .map((c) => ({ id: c.id, label: c.name }));
  }, [categories, deleteTarget]);

  const handleRequestDelete = (category: Category) => {
    const check = checkDeleteCategory(category.id);
    setDeleteTarget({ category, check });
  };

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
                <span className="tabular-nums">{categories.length}</span> setores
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

      {/* Main List */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-gutter-2xl">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {categories.map((cat) => {
            const count = products.filter((p) => p.category === cat.name).length;
            return (
              <article
                key={cat.id}
                className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                    <AppIcon name={cat.icon} size={20} />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-body text-title-md text-light-on-surface truncate">
                      {cat.name}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      <span className="tabular-nums">{count}</span>{' '}
                      {count === 1 ? 'produto' : 'produtos'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditCategory(cat)}
                    aria-label={`Editar ${cat.name}`}
                    className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="edit" size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(cat)}
                    aria-label={`Excluir ${cat.name}`}
                    className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="delete" size={18} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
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

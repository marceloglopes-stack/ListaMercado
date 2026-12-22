import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { useApp } from '../context/AppContext';
import type { DeleteCheckResult, UnitOfMeasure } from '../types';

export const UnitsScreen: React.FC = () => {
  const {
    units,
    products,
    startNewUnit,
    startEditUnit,
    checkDeleteUnit,
    deleteUnit,
    navigate,
  } = useApp();

  const [deleteTarget, setDeleteTarget] = useState<{
    unit: UnitOfMeasure;
    check: DeleteCheckResult;
  } | null>(null);

  const reassignOptions = useMemo(() => {
    if (!deleteTarget) return [];
    return units
      .filter((u) => u.id !== deleteTarget.unit.id)
      .map((u) => ({ id: u.id, label: `${u.name} (${u.abbr})` }));
  }, [units, deleteTarget]);

  const handleRequestDelete = (unit: UnitOfMeasure) => {
    const check = checkDeleteUnit(unit.id);
    setDeleteTarget({ unit, check });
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
                Unidades de medida
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                <span className="tabular-nums">{units.length}</span> cadastradas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewUnit}
            className="inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm min-h-[42px] rounded-full shadow-sm hover:bg-light-primary-container transition-colors shrink-0 whitespace-nowrap cursor-pointer"
          >
            <AppIcon name="add" size={18} />
            <span className="font-label text-label-lg">Nova</span>
          </button>
        </div>
      </header>

      {/* Main List */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-gutter-2xl">
        {units.length === 0 ? (
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-md">
            <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
              <AppIcon name="straighten" size={24} />
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-title-md text-light-on-surface">
                Nenhuma unidade cadastrada
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Cadastre unidades como un, kg, L ou pct para usar nos seus produtos.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewUnit}
              className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-xl py-gutter-sm min-h-[44px] rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              <AppIcon name="add" size={18} />
              <span>Nova unidade</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {units.map((u) => {
            const count = products.filter((p) => p.unit === u.abbr).length;
            return (
              <article
                key={u.id}
                className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-md"
              >
                <div className="flex items-center gap-gutter-md min-w-0">
                  <span className="w-11 h-11 rounded-full bg-light-surface-variant text-light-primary font-mono text-mono-md flex items-center justify-center shrink-0">
                    {u.abbr}
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-body text-title-md text-light-on-surface truncate">
                      {u.name}
                    </h2>
                    <p className="font-body text-body-md text-light-on-surface-variant truncate">
                      {u.mode} · <span className="tabular-nums">{count}</span>{' '}
                      {count === 1 ? 'produto' : 'produtos'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditUnit(u)}
                    aria-label={`Editar ${u.name}`}
                    className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="edit" size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRequestDelete(u)}
                    aria-label={`Excluir ${u.name}`}
                    className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                  >
                    <AppIcon name="delete" size={18} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
        )}
      </main>

      <ConfirmConsistencyModal
        open={Boolean(deleteTarget)}
        title={`Excluir "${deleteTarget?.unit.name ?? ''}"?`}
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
        reassignLabel="Reatribuir produtos para a unidade"
        reassignOptions={reassignOptions}
        confirmLabel={
          deleteTarget?.check.allowReassign
            ? 'Reatribuir e excluir unidade'
            : 'Excluir unidade'
        }
        onConfirm={(targetUnitId) => {
          if (deleteTarget) {
            deleteUnit(deleteTarget.unit.id, targetUnitId);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
};

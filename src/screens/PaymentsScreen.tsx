import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { useApp } from '../context/AppContext';
import type { DeleteCheckResult, PaymentMethod } from '../types';

export const PaymentsScreen: React.FC = () => {
  const {
    payments,
    startNewPayment,
    startEditPayment,
    checkDeletePayment,
    deletePayment,
    navigate,
  } = useApp();

  const [deleteTarget, setDeleteTarget] = useState<{
    payment: PaymentMethod;
    check: DeleteCheckResult;
  } | null>(null);

  const handleRequestDelete = (payment: PaymentMethod) => {
    const check = checkDeletePayment(payment.id);
    setDeleteTarget({ payment, check });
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
                Formas de pagamento
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant">
                <span className="tabular-nums">{payments.length}</span> cadastradas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewPayment}
            className="inline-flex items-center justify-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-lg py-gutter-sm min-h-[42px] rounded-full shadow-sm hover:bg-light-primary-container transition-colors shrink-0 whitespace-nowrap cursor-pointer"
          >
            <AppIcon name="add" size={18} />
            <span className="font-label text-label-lg">Nova</span>
          </button>
        </div>
      </header>

      {/* Main List */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-gutter-2xl">
        {payments.length === 0 ? (
          <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col items-center gap-gutter-md">
            <span className="w-12 h-12 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center">
              <AppIcon name="payments" size={24} />
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-headline text-title-md text-light-on-surface">
                Nenhuma forma de pagamento cadastrada
              </p>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Cadastre Pix, cartão ou dinheiro para registrar suas compras no caixa.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewPayment}
              className="inline-flex items-center gap-gutter-xs bg-light-primary text-light-on-primary px-gutter-xl py-gutter-sm min-h-[44px] rounded-full font-label text-label-lg hover:bg-light-primary-container transition-colors cursor-pointer"
            >
              <AppIcon name="add" size={18} />
              <span>Nova forma de pagamento</span>
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
          {payments.map((m) => (
            <article
              key={m.id}
              className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex items-center justify-between gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-md min-w-0">
                <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                  <AppIcon name={m.icon} size={20} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-body text-title-md text-light-on-surface truncate">
                    {m.name}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant truncate">
                    {m.detail}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  onClick={() => startEditPayment(m)}
                  aria-label={`Editar ${m.name}`}
                  className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-variant flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                >
                  <AppIcon name="edit" size={18} />
                </button>
                <button
                  type="button"
                  onClick={() => handleRequestDelete(m)}
                  aria-label={`Excluir ${m.name}`}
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
        title={`Excluir "${deleteTarget?.payment.name ?? ''}"?`}
        message={
          deleteTarget?.check.blockingReason ??
          deleteTarget?.check.warningMessage ??
          ''
        }
        affectedItems={deleteTarget?.check.affectedLabels ?? []}
        mode={deleteTarget?.check.blockingReason ? 'blocked' : 'confirm'}
        confirmLabel="Excluir forma de pagamento"
        onConfirm={() => {
          if (deleteTarget) {
            deletePayment(deleteTarget.payment.id);
            setDeleteTarget(null);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
};

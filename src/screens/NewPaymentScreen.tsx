import React, { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';
import type { PaymentType } from '../types';

const PAYMENT_OPTIONS: Array<{ type: PaymentType; icon: string }> = [
  { type: 'Cartão de Crédito', icon: 'credit_card' },
  { type: 'Vale-Alimentação', icon: 'badge' },
  { type: 'Cartão de Débito', icon: 'payments' },
  { type: 'Pix', icon: 'qr_code_2' },
  { type: 'Dinheiro', icon: 'attach_money' },
];

export const NewPaymentScreen: React.FC = () => {
  const { editingPayment, addPayment, updatePayment, navigate } = useApp();

  const isEditing = Boolean(editingPayment);

  const [name, setName] = useState(editingPayment?.name ?? '');
  const [detail, setDetail] = useState(editingPayment?.detail ?? '');
  const [selectedType, setSelectedType] = useState<PaymentType>(
    editingPayment?.type ?? 'Cartão de Crédito'
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [savedSummary, setSavedSummary] = useState('');

  useEffect(() => {
    setName(editingPayment?.name ?? '');
    setDetail(editingPayment?.detail ?? '');
    setSelectedType(editingPayment?.type ?? 'Cartão de Crédito');
    setErrorMsg(null);
  }, [editingPayment]);

  const handleSave = () => {
    const finalName = name.trim();
    if (!finalName) {
      setErrorMsg('Informe o nome ou apelido da forma de pagamento.');
      return;
    }

    const opt = PAYMENT_OPTIONS.find((o) => o.type === selectedType) ?? PAYMENT_OPTIONS[0];
    try {
      if (editingPayment) {
        updatePayment(editingPayment.id, {
          name: finalName,
          detail: detail.trim() || selectedType,
          type: selectedType,
          icon: opt.icon,
        });
        setSavedSummary(`${finalName} (${selectedType}) atualizada com sucesso.`);
      } else {
        addPayment({
          name: finalName,
          detail: detail.trim() || selectedType,
          type: selectedType,
          icon: opt.icon,
        });
        setSavedSummary(`${finalName} (${selectedType}) disponível na finalização.`);
      }
      setErrorMsg(null);
      setModalOpen(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Erro ao salvar forma de pagamento.'
      );
    }
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('payments')}
            aria-label="Voltar para formas de pagamento"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors shrink-0 cursor-pointer"
          >
            <AppIcon name="arrow_back" size={20} />
          </button>
          <div className="min-w-0">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              {isEditing ? 'Editar forma de pagamento' : 'Nova forma de pagamento'}
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {isEditing
                ? 'Atualize os detalhes usados ao finalizar compras'
                : 'Use ao finalizar suas compras'}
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

        {/* Description & Detail */}
        <section className="bg-light-surface-container-lowest rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Nome ou apelido
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Cartão Itaú, Sodexo Alimentação"
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface">
              Detalhe (opcional)
            </span>
            <input
              type="text"
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              placeholder="Ex: Final 9012, Conta principal"
              className="w-full rounded-md bg-light-surface-container-low border border-light-outline-variant px-gutter-lg py-gutter-md font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
            />
          </label>
        </section>

        {/* Type Selection */}
        <section aria-labelledby="type-heading" className="flex flex-col gap-gutter-md">
          <h2 id="type-heading" className="font-headline text-title-lg text-light-on-surface">
            Tipo de pagamento
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {PAYMENT_OPTIONS.map((opt) => {
              const active = selectedType === opt.type;
              return (
                <button
                  key={opt.type}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedType(opt.type)}
                  className={`w-full bg-light-surface-container-lowest rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-2 border-light-primary shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)]'
                      : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-center gap-gutter-md">
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      <AppIcon name={opt.icon} size={20} />
                    </span>
                    <span className="font-body text-title-md text-light-on-surface">
                      {opt.type}
                    </span>
                  </div>
                  <AppIcon
                    name={active ? 'check_circle' : 'radio_button_unchecked'}
                    size={22}
                    filled={active}
                    className={active ? 'text-light-primary' : 'text-light-outline-variant'}
                  />
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Sticky Bottom CTA */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 shadow-[0_-6px_24px_-6px_rgba(27,28,26,0.08)]">
        <div className="max-w-[430px] md:max-w-5xl mx-auto px-page-margin md:px-6 py-gutter-lg flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            className="w-full md:w-auto md:min-w-[280px] min-h-[52px] inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-lg rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] transition-all duration-state-change cursor-pointer"
          >
            <AppIcon name="check" size={20} />
            <span className="font-label text-label-lg">
              {isEditing ? 'Salvar alterações' : 'Salvar forma de pagamento'}
            </span>
          </button>
        </div>
      </footer>

      <SuccessModal
        open={modalOpen}
        title={isEditing ? 'Forma atualizada' : 'Forma cadastrada'}
        summary={savedSummary}
        onClose={() => {
          setModalOpen(false);
          navigate('payments');
        }}
      />
    </AppShell>
  );
};

import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { SuccessModal } from '../components/SuccessModal';
import { useApp } from '../context/AppContext';
import {
  formatBRL,
  formatBRLInput,
  formatISOToBR,
  formatQty,
  getTodayISO,
  getYesterdayISO,
  parseBRLInput,
} from '../utils/format';

export const CheckoutScreen: React.FC = () => {
  const { activeList, payments, registerPurchase, updateListBudget, navigate } = useApp();

  const todayISO = getTodayISO();
  const yesterdayISO = getYesterdayISO();

  const [itemsExpanded, setItemsExpanded] = useState(false);
  const [dateISO, setDateISO] = useState(todayISO);
  const [storeName, setStoreName] = useState(activeList?.store || '');
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState(() => formatBRLInput(activeList?.budget));
  const [selectedPaymentId, setSelectedPaymentId] = useState<number>(
    payments[0]?.id ?? 1
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmSummary, setConfirmSummary] = useState('');

  const checkedItems = useMemo(() => {
    if (!activeList) return [];
    const checked = activeList.items.filter((i) => i.checked);
    return checked.length > 0 ? checked : activeList.items;
  }, [activeList]);

  const cartTotal = useMemo(
    () => checkedItems.reduce((acc, item) => acc + item.qty * item.price, 0),
    [checkedItems]
  );

  const effectiveBudget = editingBudget
    ? parseBRLInput(budgetInput)
    : activeList?.budget;

  const selectedPayment = useMemo(
    () => payments.find((p) => p.id === selectedPaymentId) ?? payments[0],
    [payments, selectedPaymentId]
  );

  const handleSaveBudgetInline = () => {
    if (!activeList) return;
    const parsed = parseBRLInput(budgetInput);
    updateListBudget(activeList.id, parsed);
    setEditingBudget(false);
  };

  const handleRegister = () => {
    if (!activeList || !selectedPayment) return;
    const finalStore = storeName.trim() || 'Supermercado';
    const finalBudget = editingBudget ? parseBRLInput(budgetInput) : activeList.budget;
    if (editingBudget) {
      updateListBudget(activeList.id, finalBudget);
    }
    const recordItems = checkedItems.map((item) => ({
      name:
        item.unit === 'kg'
          ? `${formatQty(item.qty)} kg ${item.name}`
          : `${formatQty(item.qty)}× ${item.name}`,
      subtotal: Number((item.qty * item.price).toFixed(2)),
    }));

    registerPurchase({
      listId: activeList.id,
      store: finalStore,
      dateISO,
      payment: selectedPayment,
      total: Number(cartTotal.toFixed(2)),
      budget: finalBudget,
      listName: activeList.name,
      items: recordItems,
    });

    setConfirmSummary(
      `${finalStore} · ${formatISOToBR(dateISO)} · ${selectedPayment.name} · ${formatBRL(
        cartTotal
      )}`
    );
    setModalOpen(true);
  };

  return (
    <AppShell>
      {/* Contextual Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40">
        <div className="flex items-center justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <button
              type="button"
              onClick={() => navigate('shopping')}
              aria-label="Voltar para o carrinho"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change shrink-0 cursor-pointer"
            >
              <AppIcon name="arrow_back" size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-headline-md text-light-on-surface">
                Finalizar compra
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant truncate">
                {activeList?.name ?? 'Compra avulsa'}
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-on-surface-variant shrink-0">
            <AppIcon name="shopping_basket" size={16} />
            <span className="font-label text-label-md tabular-nums whitespace-nowrap">
              {checkedItems.length} {checkedItems.length === 1 ? 'item' : 'itens'}
            </span>
          </span>
        </div>
      </header>

      {/* Main Form Content */}
      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-36 flex flex-col gap-gutter-2xl">
        {/* Purchase Summary Card */}
        <section aria-labelledby="summary-heading">
          <article className="bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md">
              <div>
                <span
                  id="summary-heading"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  Total apurado no carrinho
                </span>
                <div className="font-mono text-mono-lg text-light-primary tabular-nums mt-gutter-xs">
                  {formatBRL(cartTotal)}
                </div>
              </div>
              <button
                type="button"
                aria-expanded={itemsExpanded}
                onClick={() => setItemsExpanded((prev) => !prev)}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs min-h-[38px] rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap cursor-pointer"
              >
                <span className="font-label text-label-md">Ver itens</span>
                <AppIcon name={itemsExpanded ? 'expand_less' : 'expand_more'} size={16} />
              </button>
            </header>

            {/* Budget Comparison (Previsto x Realizado) */}
            <div className="rounded-lg bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs">
              {editingBudget ? (
                <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
                  <div className="relative flex items-center flex-1">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant absolute left-3 pointer-events-none">
                      R$
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      autoFocus
                      value={budgetInput}
                      onChange={(e) => setBudgetInput(e.target.value)}
                      placeholder="Meta prevista (0,00)"
                      className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-10 pr-3 py-2 font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-gutter-xs shrink-0">
                    <button
                      type="button"
                      onClick={handleSaveBudgetInline}
                      className="px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBudgetInput(formatBRLInput(activeList?.budget));
                        setEditingBudget(false);
                      }}
                      className="px-gutter-md py-2 rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : effectiveBudget && effectiveBudget > 0 ? (() => {
                const diff = effectiveBudget - cartTotal;
                const isOver = diff < 0;
                const ratio = Math.min(100, Math.round((cartTotal / effectiveBudget) * 100));
                return (
                  <>
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        Orçamento previsto:{' '}
                        <span className="font-mono text-light-on-surface tabular-nums font-semibold">
                          {formatBRL(effectiveBudget)}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setBudgetInput(formatBRLInput(effectiveBudget));
                          setEditingBudget(true);
                        }}
                        className="font-label text-label-sm text-light-primary hover:underline cursor-pointer shrink-0"
                      >
                        Editar meta
                      </button>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-surface-enter ${
                          isOver ? 'bg-light-error' : ratio >= 85 ? 'bg-warning' : 'bg-light-primary'
                        }`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between gap-gutter-sm text-label-sm">
                      <span
                        className={`font-label font-semibold ${
                          isOver ? 'text-light-error' : 'text-light-primary'
                        }`}
                      >
                        {isOver
                          ? `Acima da meta em ${formatBRL(Math.abs(diff))}`
                          : diff === 0
                            ? 'Exatamente no limite previsto'
                            : `Economia de ${formatBRL(diff)}`}
                      </span>
                      <span className="font-mono text-light-on-surface-variant tabular-nums">
                        {Math.round((cartTotal / effectiveBudget) * 100)}% usado
                      </span>
                    </div>
                  </>
                );
              })() : (
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-body text-body-md text-light-on-surface-variant">
                    Nenhum orçamento previsto para esta lista.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBudgetInput('');
                      setEditingBudget(true);
                    }}
                    className="font-label text-label-md text-light-primary hover:underline cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    + Definir meta
                  </button>
                </div>
              )}
            </div>

            {itemsExpanded && (
              <div className="border-t border-light-outline-variant/50 pt-gutter-md flex flex-col gap-gutter-sm">
                {checkedItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-gutter-md"
                  >
                    <span className="font-body text-body-md text-light-on-surface">
                      {item.unit === 'kg'
                        ? `${formatQty(item.qty)} kg ${item.name}`
                        : `${formatQty(item.qty)}× ${item.name}`}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {formatBRL(item.qty * item.price)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-2xl">
          {/* Date Section */}
          <section aria-labelledby="date-heading" className="flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-md">
              <h2
                id="date-heading"
                className="font-headline text-title-lg text-light-on-surface"
              >
                Data da compra
              </h2>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => setDateISO(todayISO)}
                  className={`px-gutter-md py-gutter-xs min-h-[34px] rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                    dateISO === todayISO
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                  }`}
                >
                  Hoje
                </button>
                <button
                  type="button"
                  onClick={() => setDateISO(yesterdayISO)}
                  className={`px-gutter-md py-gutter-xs min-h-[34px] rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                    dateISO === yesterdayISO
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                  }`}
                >
                  Ontem
                </button>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <div className="relative flex items-center">
                <AppIcon
                  name="calendar_today"
                  size={20}
                  className="text-light-on-surface-variant absolute left-gutter-lg pointer-events-none"
                />
                <input
                  type="date"
                  value={dateISO}
                  onChange={(e) => setDateISO(e.target.value)}
                  className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-mono text-mono-md text-light-on-surface focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </label>
          </section>

          {/* Store / Establishment Section */}
          <section aria-labelledby="store-heading" className="flex flex-col gap-gutter-md">
            <h2
              id="store-heading"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Estabelecimento
            </h2>

            <label className="flex flex-col gap-gutter-xs">
              <div className="relative flex items-center">
                <AppIcon
                  name="storefront"
                  size={20}
                  className="text-light-on-surface-variant absolute left-gutter-lg pointer-events-none"
                />
                <input
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="Nome do supermercado"
                  className="w-full rounded-md bg-light-surface-container-lowest border border-light-outline-variant pl-11 pr-gutter-lg py-gutter-md font-body text-body-lg text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary/20 focus:outline-none"
                />
              </div>
            </label>
          </section>
        </div>

        {/* Payment Method Section */}
        <section aria-labelledby="payment-heading" className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2
              id="payment-heading"
              className="font-headline text-title-lg text-light-on-surface"
            >
              Forma de pagamento
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              Selecione uma
            </span>
          </div>

          {payments.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-xl border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Cadastre uma forma de pagamento para finalizar esta compra.
              </p>
              <button
                type="button"
                onClick={() => navigate('payments')}
                className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm min-h-[40px] rounded-full bg-light-surface-variant text-light-primary font-label text-label-md shrink-0 cursor-pointer"
              >
                <AppIcon name="add" size={16} />
                <span>Cadastrar pagamento</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {payments.map((method) => {
                const active = selectedPayment?.id === method.id;
                return (
                  <button
                    key={method.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedPaymentId(method.id)}
                    className={`w-full bg-light-surface-container-lowest rounded-xl p-gutter-lg flex items-center justify-between gap-gutter-md transition-colors duration-state-change text-left cursor-pointer ${
                      active
                        ? 'border-2 border-light-primary shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)]'
                        : 'border border-light-outline-variant hover:bg-light-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          active
                            ? 'bg-light-primary text-light-on-primary'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        <AppIcon name={method.icon} size={20} />
                      </span>
                      <div className="min-w-0">
                        <div className="font-body text-title-md text-light-on-surface truncate">
                          {method.name}
                        </div>
                        <div className="font-body text-body-md text-light-on-surface-variant truncate">
                          {method.detail}
                        </div>
                      </div>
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
          )}
        </section>
      </main>

      {/* Sticky Bottom Action Bar */}
      <footer className="fixed bottom-0 left-0 right-0 z-30 bg-light-surface-container-lowest border-t border-light-outline-variant/40 shadow-[0_-6px_24px_-6px_rgba(27,28,26,0.08)]">
        <div className="max-w-[430px] md:max-w-5xl mx-auto px-page-margin md:px-6 py-gutter-lg flex justify-end">
          <button
            type="button"
            disabled={!activeList || !selectedPayment}
            onClick={handleRegister}
            className="w-full md:w-auto md:min-w-[300px] min-h-[52px] inline-flex items-center justify-center gap-gutter-sm bg-light-primary text-light-on-primary px-gutter-2xl py-gutter-lg rounded-full shadow-sm hover:bg-light-primary-container active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-state-change cursor-pointer"
          >
            <AppIcon name="check" size={20} />
            <span className="font-label text-label-lg whitespace-nowrap">
              Registrar compra · {formatBRL(cartTotal)}
            </span>
          </button>
        </div>
      </footer>

      <SuccessModal
        open={modalOpen}
        title="Compra registrada"
        summary={confirmSummary}
        icon="task_alt"
        onClose={() => {
          setModalOpen(false);
          navigate('history');
        }}
      />
    </AppShell>
  );
};

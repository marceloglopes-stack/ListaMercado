import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { useApp } from '../context/AppContext';
import type { PurchaseRecord } from '../types';
import { formatBRL, getMonthLabelFromISO } from '../utils/format';
import { BudgetCompareChart } from './history/BudgetCompareChart';
import {
  formatVariancePct,
  type BudgetComparePoint,
  type ChartMode,
  type ChartPoint,
  type PeriodFilter,
} from './history/metrics';
import { PurchaseDetailModal } from './history/PurchaseDetailModal';
import { SpendingTrendChart } from './history/SpendingTrendChart';

export const HistoryScreen: React.FC = () => {
  const { purchases, deletePurchase } = useApp();

  const [activePeriod, setActivePeriod] = useState<PeriodFilter>('mes');
  const [chartMode, setChartMode] = useState<ChartMode>('orcamento');
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseRecord | null>(null);
  const [purchaseToDelete, setPurchaseToDelete] = useState<PurchaseRecord | null>(null);
  const [activePointIdx, setActivePointIdx] = useState<number | null>(null);
  const [activeCompareIdx, setActiveCompareIdx] = useState<number | null>(null);

  const latestMonthPrefix = useMemo(() => {
    if (purchases.length === 0) return new Date().toISOString().slice(0, 7);
    const sorted = [...purchases].sort((a, b) => b.dateISO.localeCompare(a.dateISO));
    return sorted[0].dateISO.slice(0, 7);
  }, [purchases]);

  const currentMonthLabel = useMemo(
    () => getMonthLabelFromISO(`${latestMonthPrefix}-01`),
    [latestMonthPrefix]
  );

  const filteredPurchases = useMemo(() => {
    if (activePeriod === 'todas') return purchases;
    if (activePeriod === 'mes') {
      return purchases.filter((p) => p.dateISO.startsWith(latestMonthPrefix));
    }
    const [y, m] = latestMonthPrefix.split('-').map(Number);
    const cutoff = new Date(y, m - 3, 1);
    const cutoffISO = cutoff.toISOString().slice(0, 10);
    return purchases.filter((p) => p.dateISO >= cutoffISO);
  }, [purchases, activePeriod, latestMonthPrefix]);

  const totalSpent = useMemo(
    () => filteredPurchases.reduce((acc, p) => acc + p.total, 0),
    [filteredPurchases]
  );
  const avgTicket = filteredPurchases.length > 0 ? totalSpent / filteredPurchases.length : 0;

  const budgetMetrics = useMemo(() => {
    const withBudget = filteredPurchases.filter((p) => p.budget && p.budget > 0);
    const plannedTotal = withBudget.reduce((acc, p) => acc + (p.budget ?? 0), 0);
    const actualOnBudgeted = withBudget.reduce((acc, p) => acc + p.total, 0);
    const balance = plannedTotal - actualOnBudgeted;
    const withinCount = withBudget.filter((p) => p.total <= (p.budget ?? 0)).length;
    return {
      count: withBudget.length,
      plannedTotal,
      actualOnBudgeted,
      balance,
      withinCount,
    };
  }, [filteredPurchases]);

  const prevMonthDeltaText = useMemo(() => {
    if (activePeriod !== 'mes') return `${filteredPurchases.length} no período`;
    const [y, m] = latestMonthPrefix.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const prevPrefix = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(
      2,
      '0'
    )}`;
    const prevTotal = purchases
      .filter((p) => p.dateISO.startsWith(prevPrefix))
      .reduce((acc, p) => acc + p.total, 0);
    if (prevTotal <= 0) return 'Mês atual';
    const pct = ((totalSpent - prevTotal) / prevTotal) * 100;
    const sign = pct > 0 ? '+' : '';
    const prevShort = getMonthLabelFromISO(`${prevPrefix}-01`).slice(0, 3).toLowerCase();
    return `${sign}${pct.toFixed(1).replace('.', ',')}% vs ${prevShort}`;
  }, [activePeriod, filteredPurchases.length, latestMonthPrefix, purchases, totalSpent]);

  const compareSeries = useMemo<BudgetComparePoint[]>(() => {
    const withBudget = filteredPurchases
      .filter((p) => p.budget && p.budget > 0)
      .slice()
      .sort((a, b) => a.dateISO.localeCompare(b.dateISO) || a.id - b.id);

    if (withBudget.length === 0) return [];

    if (activePeriod === 'mes' || withBudget.length <= 6) {
      return withBudget.map((p) => ({
        label: `${p.listName || p.store} (${p.date.slice(0, 5)})`,
        sublabel: p.listName ? p.store : undefined,
        shortLabel: p.date.slice(0, 5),
        planned: p.budget ?? 0,
        actual: p.total,
      }));
    }

    const byMonth = new Map<string, { planned: number; actual: number; count: number }>();
    for (const p of withBudget) {
      const key = p.dateISO.slice(0, 7);
      const curr = byMonth.get(key) ?? { planned: 0, actual: 0, count: 0 };
      curr.planned += p.budget ?? 0;
      curr.actual += p.total;
      curr.count += 1;
      byMonth.set(key, curr);
    }

    return [...byMonth.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([monthKey, stats]) => {
        const label = getMonthLabelFromISO(`${monthKey}-01`);
        return {
          label: `${label} (${stats.count} ${stats.count === 1 ? 'compra' : 'compras'})`,
          shortLabel: label.slice(0, 3),
          planned: stats.planned,
          actual: stats.actual,
        };
      });
  }, [filteredPurchases, activePeriod]);

  const compareMax = useMemo(() => {
    const maxVal = Math.max(...compareSeries.flatMap((s) => [s.planned, s.actual]), 0);
    return maxVal > 0 ? maxVal * 1.18 : 100;
  }, [compareSeries]);

  const monthlySeries = useMemo<ChartPoint[]>(() => {
    const byMonth = new Map<string, number>();
    purchases.forEach((p) => {
      const key = p.dateISO.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) ?? 0) + p.total);
    });
    return [...byMonth.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([monthKey, value]) => {
        const label = getMonthLabelFromISO(`${monthKey}-01`);
        return {
          label,
          shortLabel: label.slice(0, 3),
          value,
          highlight: monthKey === latestMonthPrefix,
        };
      });
  }, [purchases, latestMonthPrefix]);

  const storeSeries = useMemo<ChartPoint[]>(() => {
    const byStore = new Map<string, number>();
    filteredPurchases.forEach((p) => {
      byStore.set(p.store, (byStore.get(p.store) ?? 0) + p.total);
    });
    return [...byStore.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], idx) => ({
        label,
        shortLabel: label.length > 10 ? `${label.slice(0, 9)}…` : label,
        value,
        highlight: idx === 0,
      }));
  }, [filteredPurchases]);

  const switchPeriod = (period: PeriodFilter) => {
    setActivePeriod(period);
    setActiveCompareIdx(null);
    setActivePointIdx(null);
  };

  const handleConfirmDeletePurchase = () => {
    if (!purchaseToDelete) return;
    deletePurchase(purchaseToDelete.id);
    if (selectedPurchase?.id === purchaseToDelete.id) {
      setSelectedPurchase(null);
    }
    setPurchaseToDelete(null);
    setActivePointIdx(null);
    setActiveCompareIdx(null);
  };

  return (
    <AppShell showBottomNav>
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-light-on-surface">Histórico</h1>
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-on-surface-variant">
            <AppIcon name="analytics" size={16} />
            <span className="font-label text-label-md">Indicadores</span>
          </span>
        </div>

        <div className="flex items-center gap-gutter-sm overflow-x-auto">
          {(
            [
              { key: 'mes', label: currentMonthLabel },
              { key: 'trimestre', label: 'Últimos 3 meses' },
              { key: 'todas', label: 'Todas' },
            ] as const
          ).map((period) => (
            <button
              key={period.key}
              type="button"
              aria-pressed={activePeriod === period.key}
              onClick={() => switchPeriod(period.key)}
              className={`inline-flex items-center px-gutter-lg py-gutter-sm min-h-[38px] rounded-full font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap cursor-pointer ${
                activePeriod === period.key
                  ? 'bg-light-primary text-light-on-primary'
                  : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
              }`}
            >
              {period.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 px-page-margin md:px-6 pt-gutter-xl pb-28 md:pb-12 flex flex-col gap-gutter-2xl">
        {/* KPI Dashboard Row */}
        <section
          aria-label="Resumo financeiro"
          className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch"
        >
          <article className="h-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Realizado
            </span>
            <div className="font-mono text-mono-lg text-light-primary tabular-nums">
              {formatBRL(totalSpent)}
            </div>
            <div className="inline-flex items-center gap-gutter-xs self-start px-gutter-sm py-gutter-xs rounded-full bg-light-surface-variant text-light-on-surface-variant">
              <AppIcon
                name={prevMonthDeltaText.startsWith('-') ? 'trending_down' : 'trending_up'}
                size={14}
                className="text-light-primary"
              />
              <span className="font-label text-label-sm">{prevMonthDeltaText}</span>
            </div>
          </article>

          <article className="h-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Previsto (meta)
            </span>
            <div className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {budgetMetrics.count > 0 ? formatBRL(budgetMetrics.plannedTotal) : '—'}
            </div>
            <span className="font-body text-label-md font-normal text-light-on-surface-variant">
              {budgetMetrics.count > 0
                ? `${budgetMetrics.count} de ${filteredPurchases.length} com meta`
                : 'Sem metas no período'}
            </span>
          </article>

          <article className="h-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              {budgetMetrics.count === 0
                ? 'Previsto × Real.'
                : budgetMetrics.balance >= 0
                  ? 'Economia'
                  : 'Acima da meta'}
            </span>
            <div
              className={`font-mono text-mono-lg tabular-nums ${
                budgetMetrics.count === 0
                  ? 'text-light-on-surface-variant'
                  : budgetMetrics.balance >= 0
                    ? 'text-light-primary'
                    : 'text-light-error'
              }`}
            >
              {budgetMetrics.count > 0 ? formatBRL(Math.abs(budgetMetrics.balance)) : '—'}
            </div>
            {budgetMetrics.count > 0 ? (
              <span
                className={`inline-flex items-center gap-1 self-start px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${
                  budgetMetrics.balance >= 0
                    ? 'bg-light-surface-variant text-light-primary'
                    : 'bg-light-error-container text-light-on-error-container'
                }`}
              >
                <AppIcon
                  name={budgetMetrics.balance >= 0 ? 'trending_down' : 'trending_up'}
                  size={13}
                />
                <span>
                  {formatVariancePct(budgetMetrics.plannedTotal, budgetMetrics.actualOnBudgeted)} ·{' '}
                  {budgetMetrics.withinCount}/{budgetMetrics.count} ok
                </span>
              </span>
            ) : (
              <span className="font-body text-label-md font-normal text-light-on-surface-variant">
                Defina meta nas listas
              </span>
            )}
          </article>

          <article className="h-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-lg shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col justify-between gap-gutter-sm">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Ticket médio
            </span>
            <div className="font-mono text-mono-lg text-light-on-surface tabular-nums">
              {formatBRL(avgTicket)}
            </div>
            <span className="font-body text-label-md font-normal text-light-on-surface-variant">
              {filteredPurchases.length}{' '}
              {filteredPurchases.length === 1 ? 'compra' : 'compras'}
            </span>
          </article>
        </section>

        {/* Comparison Chart Card */}
        <section aria-labelledby="chart-heading">
          <article className="bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] flex flex-col gap-gutter-lg">
            <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
              <div>
                <h2
                  id="chart-heading"
                  className="font-headline text-title-lg text-light-on-surface"
                >
                  {chartMode === 'orcamento' ? 'Previsto × Realizado' : 'Comparativo'}
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  {chartMode === 'orcamento'
                    ? 'Compare o orçamento planejado com o total pago'
                    : chartMode === 'mensal'
                      ? 'Evolução mensal de gastos'
                      : 'Total acumulado por estabelecimento'}
                </p>
              </div>

              <div className="inline-flex items-center bg-light-surface-container-low p-gutter-xs rounded-full shrink-0 self-start sm:self-auto">
                {(
                  [
                    { key: 'orcamento', label: 'Prev × Real' },
                    { key: 'mensal', label: 'Mês' },
                    { key: 'mercado', label: 'Mercado' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.key}
                    type="button"
                    onClick={() => {
                      setChartMode(mode.key);
                      if (mode.key === 'orcamento') setActiveCompareIdx(null);
                      else setActivePointIdx(null);
                    }}
                    className={`px-gutter-md py-gutter-xs min-h-[34px] rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                      chartMode === mode.key
                        ? 'bg-light-primary text-light-on-primary'
                        : 'text-light-on-surface-variant hover:text-light-on-surface'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </header>

            {chartMode === 'orcamento' ? (
              <BudgetCompareChart
                series={compareSeries}
                maxVal={compareMax}
                activeIdx={activeCompareIdx}
                onSelectIdx={setActiveCompareIdx}
              />
            ) : (
              <SpendingTrendChart
                series={chartMode === 'mensal' ? monthlySeries : storeSeries}
                mode={chartMode}
                activeIdx={activePointIdx}
                onSelectIdx={setActivePointIdx}
              />
            )}
          </article>
        </section>

        {/* Registered Purchases List */}
        <section aria-labelledby="history-list-heading" className="flex flex-col gap-gutter-lg">
          <div className="flex items-center justify-between gap-gutter-md">
            <h2
              id="history-list-heading"
              className="font-headline text-headline-md text-light-on-surface"
            >
              Compras registradas (
              <span className="tabular-nums">{filteredPurchases.length}</span>)
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant">
              Toque para detalhes
            </span>
          </div>

          {filteredPurchases.length === 0 ? (
            <div className="bg-light-surface-container-lowest rounded-xl p-gutter-2xl text-center shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)]">
              <p className="font-body text-body-md text-light-on-surface-variant">
                Nenhuma compra registrada neste período.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {filteredPurchases.map((p) => {
                const hasBudget = Boolean(p.budget && p.budget > 0);
                const diff = hasBudget ? (p.budget ?? 0) - p.total : 0;
                const isOver = diff < 0;
                return (
                  <article
                    key={p.id}
                    className="w-full bg-light-surface-container-lowest text-light-on-surface rounded-xl p-gutter-lg sm:p-gutter-xl shadow-[0_4px_16px_-4px_rgba(27,28,26,0.06)] hover:bg-light-surface-container-low transition-colors duration-state-change flex flex-col gap-gutter-sm"
                  >
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => setSelectedPurchase(p)}
                        className="flex items-center justify-between gap-gutter-md min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-gutter-md min-w-0 flex-1">
                          <span className="w-10 h-10 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
                            <AppIcon name={p.paymentIcon} size={20} />
                          </span>
                          <div className="min-w-0">
                            <h3 className="font-body text-title-md text-light-on-surface truncate">
                              {p.store}
                            </h3>
                            <p className="font-body text-body-md text-light-on-surface-variant truncate">
                              {p.date} · {p.payment}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          <span className="font-mono text-mono-md text-light-primary tabular-nums">
                            {formatBRL(p.total)}
                          </span>
                          <span className="font-label text-label-md text-light-on-surface-variant">
                            {p.items.length} {p.items.length === 1 ? 'item' : 'itens'}
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setPurchaseToDelete(p)}
                        aria-label={`Excluir compra em ${p.store} de ${p.date}`}
                        className="w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface-variant hover:text-light-error hover:bg-light-error-container/40 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <AppIcon name="delete" size={18} />
                      </button>
                    </div>

                    {hasBudget && (
                      <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/35">
                        <span className="font-label text-label-sm text-light-on-surface-variant truncate">
                          {p.listName ? `${p.listName} · ` : ''}
                          Previsto:{' '}
                          <span className="font-mono text-light-on-surface tabular-nums font-semibold">
                            {formatBRL(p.budget ?? 0)}
                          </span>
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-label-sm tabular-nums font-semibold whitespace-nowrap shrink-0 ${
                            isOver
                              ? 'bg-light-error-container text-light-on-error-container'
                              : 'bg-light-surface-variant text-light-primary'
                          }`}
                        >
                          {isOver
                            ? `+${formatBRL(Math.abs(diff))}`
                            : diff === 0
                              ? 'No limite'
                              : `Econ. ${formatBRL(diff)}`}
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <PurchaseDetailModal
        purchase={selectedPurchase}
        onClose={() => setSelectedPurchase(null)}
        onRequestDelete={(p) => setPurchaseToDelete(p)}
      />

      <ConfirmConsistencyModal
        open={Boolean(purchaseToDelete)}
        title={`Excluir compra em "${purchaseToDelete?.store ?? ''}"?`}
        message={
          purchaseToDelete
            ? `O registro de ${purchaseToDelete.date} (${formatBRL(
                purchaseToDelete.total
              )}) e seus itens serão removidos permanentemente do histórico.`
            : ''
        }
        affectedItems={
          purchaseToDelete
            ? [
                `${purchaseToDelete.items.length} ${
                  purchaseToDelete.items.length === 1 ? 'item registrado' : 'itens registrados'
                } no recibo`,
                `Forma de pagamento: ${purchaseToDelete.payment}`,
              ]
            : []
        }
        mode="confirm"
        confirmLabel="Excluir compra"
        onConfirm={handleConfirmDeletePurchase}
        onCancel={() => setPurchaseToDelete(null)}
      />
    </AppShell>
  );
};

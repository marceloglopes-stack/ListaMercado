import React, { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { AppShell } from '../components/AppShell';
import { ConfirmConsistencyModal } from '../components/ConfirmConsistencyModal';
import { useApp } from '../context/AppContext';
import type { PurchaseRecord } from '../types';
import { formatBRL, getMonthLabelFromISO } from '../utils/format';

type PeriodFilter = 'mes' | 'trimestre' | 'todas';
type ChartMode = 'orcamento' | 'mensal' | 'mercado';

interface ChartPoint {
  label: string;
  shortLabel: string;
  value: number;
  highlight: boolean;
}

interface BudgetComparePoint {
  label: string;
  sublabel?: string;
  shortLabel: string;
  planned: number;
  actual: number;
}

const formatCompactBRL = (value: number): string => {
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${Math.round(value)}`;
};

const formatVariancePct = (planned: number, actual: number): string => {
  if (planned <= 0) return '0%';
  const pct = ((actual - planned) / planned) * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1).replace('.', ',')}%`;
};

export const HistoryScreen: React.FC = () => {
  const { purchases, deletePurchase } = useApp();

  const [activePeriod, setActivePeriod] = useState<PeriodFilter>('mes');
  const [chartMode, setChartMode] = useState<ChartMode>('orcamento');
  const [selectedPurchase, setSelectedPurchase] = useState<PurchaseRecord | null>(null);
  const [purchaseToDelete, setPurchaseToDelete] = useState<PurchaseRecord | null>(null);
  const [activePointIdx, setActivePointIdx] = useState<number | null>(null);
  const [activeCompareIdx, setActiveCompareIdx] = useState<number | null>(null);

  // Determine the latest month in purchases (typically 2026-12)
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
    // Últimos 3 meses relative to latestMonthPrefix
    const [y, m] = latestMonthPrefix.split('-').map(Number);
    const cutoff = new Date(y, m - 3, 1);
    const cutoffISO = cutoff.toISOString().slice(0, 10);
    return purchases.filter((p) => p.dateISO >= cutoffISO);
  }, [purchases, activePeriod, latestMonthPrefix]);

  const totalSpent = useMemo(
    () => filteredPurchases.reduce((acc, p) => acc + p.total, 0),
    [filteredPurchases]
  );
  const avgTicket =
    filteredPurchases.length > 0 ? totalSpent / filteredPurchases.length : 0;

  // Planned vs Actual metrics across purchases with defined budget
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

  // Dynamic comparison vs previous month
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

  // Comparative series: Previsto x Realizado (by purchase when <= 6, else aggregated by month)
  const compareSeries = useMemo<BudgetComparePoint[]>(() => {
    const withBudget = filteredPurchases
      .filter((p) => p.budget && p.budget > 0)
      .slice()
      .sort((a, b) => a.dateISO.localeCompare(b.dateISO) || a.id - b.id);

    if (withBudget.length === 0) return [];

    if (activePeriod === 'mes' || withBudget.length <= 6) {
      return withBudget.map((p) => {
        const displayTitle = p.listName || p.store;
        return {
          label: `${displayTitle} (${p.date.slice(0, 5)})`,
          sublabel: p.listName ? p.store : undefined,
          shortLabel: p.date.slice(0, 5),
          planned: p.budget ?? 0,
          actual: p.total,
        };
      });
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
    const maxVal = Math.max(
      ...compareSeries.flatMap((s) => [s.planned, s.actual]),
      0
    );
    return maxVal > 0 ? maxVal * 1.18 : 100;
  }, [compareSeries]);

  const focusedCompare = useMemo(() => {
    if (compareSeries.length === 0) return null;
    if (activeCompareIdx !== null && compareSeries[activeCompareIdx]) {
      return { ...compareSeries[activeCompareIdx], idx: activeCompareIdx };
    }
    const lastIdx = compareSeries.length - 1;
    return { ...compareSeries[lastIdx], idx: lastIdx };
  }, [compareSeries, activeCompareIdx]);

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
    const entries = [...byStore.entries()].sort((a, b) => b[1] - a[1]);
    return entries.map(([label, value], idx) => ({
      label,
      shortLabel: label.length > 10 ? `${label.slice(0, 9)}…` : label,
      value,
      highlight: idx === 0,
    }));
  }, [filteredPurchases]);

  const chartSeries = chartMode === 'mensal' ? monthlySeries : storeSeries;
  const rawMax = Math.max(...chartSeries.map((s) => s.value), 0);
  const chartMax = rawMax > 0 ? rawMax * 1.15 : 100;

  // Responsive SVG chart dimensions
  const chartWidth = 560;
  const chartHeight = 220;
  const padLeft = 58;
  const padRight = 24;
  const padTop = 28;
  const padBottom = 38;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const chartPoints = useMemo(() => {
    return chartSeries.map((row, idx) => {
      const x =
        chartSeries.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (chartSeries.length - 1)) * plotW;
      const y = padTop + plotH - (row.value / chartMax) * plotH;
      return { ...row, x, y, idx };
    });
  }, [chartSeries, chartMax, plotW, plotH]);

  const linePath = useMemo(() => {
    if (chartPoints.length < 2) return '';
    return chartPoints
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
  }, [chartPoints]);

  const areaPath = useMemo(() => {
    if (chartPoints.length < 2) return '';
    const baselineY = padTop + plotH;
    const first = chartPoints[0];
    const last = chartPoints[chartPoints.length - 1];
    return `${linePath} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
  }, [chartPoints, linePath, plotH]);

  const yTicks = useMemo(() => {
    const maxVal = chartMode === 'orcamento' ? compareMax : chartMax;
    return [0, 0.5, 1].map((ratio) => ({
      value: maxVal * ratio,
      y: padTop + plotH - ratio * plotH,
    }));
  }, [chartMode, compareMax, chartMax, plotH]);

  const focusedPoint = useMemo(() => {
    if (chartPoints.length === 0) return null;
    if (activePointIdx !== null && chartPoints[activePointIdx]) {
      return chartPoints[activePointIdx];
    }
    return chartPoints.find((pt) => pt.highlight) ?? chartPoints[chartPoints.length - 1];
  }, [chartPoints, activePointIdx]);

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
      {/* Header */}
      <header className="sticky top-12 md:top-16 z-20 bg-light-surface/95 backdrop-blur-sm px-page-margin md:px-6 pt-gutter-md md:pt-gutter-xl pb-gutter-md border-b border-light-outline-variant/40 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-md">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Histórico
          </h1>
          <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-on-surface-variant">
            <AppIcon name="analytics" size={16} />
            <span className="font-label text-label-md">Indicadores</span>
          </span>
        </div>

        {/* Period Filter Chips */}
        <div className="flex items-center gap-gutter-sm overflow-x-auto">
          <button
            type="button"
            aria-pressed={activePeriod === 'mes'}
            onClick={() => {
              setActivePeriod('mes');
              setActiveCompareIdx(null);
              setActivePointIdx(null);
            }}
            className={`inline-flex items-center px-gutter-lg py-gutter-sm min-h-[38px] rounded-full font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap cursor-pointer ${
              activePeriod === 'mes'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            {currentMonthLabel}
          </button>
          <button
            type="button"
            aria-pressed={activePeriod === 'trimestre'}
            onClick={() => {
              setActivePeriod('trimestre');
              setActiveCompareIdx(null);
              setActivePointIdx(null);
            }}
            className={`inline-flex items-center px-gutter-lg py-gutter-sm min-h-[38px] rounded-full font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap cursor-pointer ${
              activePeriod === 'trimestre'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            Últimos 3 meses
          </button>
          <button
            type="button"
            aria-pressed={activePeriod === 'todas'}
            onClick={() => {
              setActivePeriod('todas');
              setActiveCompareIdx(null);
              setActivePointIdx(null);
            }}
            className={`inline-flex items-center px-gutter-lg py-gutter-sm min-h-[38px] rounded-full font-label text-label-md transition-colors duration-state-change shrink-0 whitespace-nowrap cursor-pointer ${
              activePeriod === 'todas'
                ? 'bg-light-primary text-light-on-primary'
                : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container'
            }`}
          >
            Todas
          </button>
        </div>
      </header>

      {/* Main Content */}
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
              {budgetMetrics.count > 0
                ? formatBRL(Math.abs(budgetMetrics.balance))
                : '—'}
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
                <button
                  type="button"
                  onClick={() => {
                    setChartMode('orcamento');
                    setActiveCompareIdx(null);
                  }}
                  className={`px-gutter-md py-gutter-xs min-h-[34px] rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                    chartMode === 'orcamento'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Prev × Real
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChartMode('mensal');
                    setActivePointIdx(null);
                  }}
                  className={`px-gutter-md py-gutter-xs min-h-[34px] rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                    chartMode === 'mensal'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Mês
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChartMode('mercado');
                    setActivePointIdx(null);
                  }}
                  className={`px-gutter-md py-gutter-xs min-h-[34px] rounded-full font-label text-label-md transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                    chartMode === 'mercado'
                      ? 'bg-light-primary text-light-on-primary'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  Mercado
                </button>
              </div>
            </header>

            {chartMode === 'orcamento' ? (
              compareSeries.length === 0 ? (
                <div className="rounded-lg bg-light-surface-container-low p-gutter-xl text-center flex flex-col gap-gutter-xs">
                  <p className="font-body text-title-md text-light-on-surface">
                    Nenhuma compra com orçamento neste período
                  </p>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Defina uma meta prevista de gasto ao criar ou editar suas listas para acompanhar a análise comparativa aqui.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {/* Focused bar readout */}
                  {focusedCompare && (() => {
                    const diff = focusedCompare.planned - focusedCompare.actual;
                    const isOver = diff < 0;
                    return (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low">
                        <div className="min-w-0">
                          <div className="font-body text-title-md text-light-on-surface truncate">
                            {focusedCompare.label}
                          </div>
                          {focusedCompare.sublabel && (
                            <div className="font-label text-label-sm font-normal text-light-on-surface-variant truncate">
                              {focusedCompare.sublabel}
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0">
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            Previsto:{' '}
                            <strong className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                              {formatBRL(focusedCompare.planned)}
                            </strong>
                          </span>
                          <span className="font-label text-label-sm text-light-on-surface-variant">
                            Realizado:{' '}
                            <strong
                              className={`font-mono text-mono-sm tabular-nums ${
                                isOver ? 'text-light-error' : 'text-light-primary'
                              }`}
                            >
                              {formatBRL(focusedCompare.actual)}
                            </strong>
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-mono text-label-sm tabular-nums font-semibold ${
                              isOver
                                ? 'bg-light-error-container text-light-on-error-container'
                                : 'bg-light-surface-variant text-light-primary'
                            }`}
                          >
                            {isOver
                              ? `+${formatBRL(Math.abs(diff))}`
                              : `-${formatBRL(diff)}`}{' '}
                            ({formatVariancePct(focusedCompare.planned, focusedCompare.actual)})
                          </span>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Grouped Bar Chart SVG */}
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                      role="img"
                      aria-label="Gráfico de barras comparando orçamento previsto e valor realizado"
                      className="w-full h-auto min-w-[300px] select-none"
                    >
                      {yTicks.map((tick) => (
                        <g key={tick.value}>
                          <line
                            x1={padLeft}
                            y1={tick.y}
                            x2={chartWidth - padRight}
                            y2={tick.y}
                            stroke="#C0C9BF"
                            strokeWidth="1"
                            strokeDasharray={tick.value === 0 ? undefined : '4 4'}
                            opacity={tick.value === 0 ? 0.9 : 0.6}
                          />
                          <text
                            x={padLeft - 8}
                            y={tick.y + 4}
                            textAnchor="end"
                            fill="#404942"
                            fontSize="11"
                            fontFamily="var(--font-mono)"
                          >
                            {formatCompactBRL(tick.value)}
                          </text>
                        </g>
                      ))}

                      {compareSeries.map((pt, idx) => {
                        const slotW = plotW / compareSeries.length;
                        const centerX = padLeft + slotW * idx + slotW / 2;
                        const barW = Math.min(26, Math.max(12, slotW * 0.28));
                        const gap = 4;
                        const baselineY = padTop + plotH;

                        const plannedH = Math.max(2, (pt.planned / compareMax) * plotH);
                        const actualH = Math.max(2, (pt.actual / compareMax) * plotH);
                        const isOver = pt.actual > pt.planned;
                        const isFocused = focusedCompare?.idx === idx;

                        return (
                          <g
                            key={`${pt.label}-${idx}`}
                            onClick={() => setActiveCompareIdx(idx)}
                            onMouseEnter={() => setActiveCompareIdx(idx)}
                            className="cursor-pointer"
                          >
                            <rect
                              x={padLeft + slotW * idx + 4}
                              y={padTop}
                              width={Math.max(20, slotW - 8)}
                              height={plotH + 28}
                              rx="8"
                              fill={isFocused ? '#DCE5DB' : 'transparent'}
                              opacity={isFocused ? 0.35 : 0}
                            />

                            {/* Planned Bar */}
                            <rect
                              x={centerX - barW - gap / 2}
                              y={baselineY - plannedH}
                              width={barW}
                              height={plannedH}
                              rx="4"
                              fill="#C0C9BF"
                            />

                            {/* Actual Bar */}
                            <rect
                              x={centerX + gap / 2}
                              y={baselineY - actualH}
                              width={barW}
                              height={actualH}
                              rx="4"
                              fill={isOver ? '#BA1A1A' : '#004526'}
                            />

                            {(isFocused || compareSeries.length <= 4) && (
                              <text
                                x={centerX + gap / 2 + barW / 2}
                                y={Math.max(14, baselineY - actualH - 6)}
                                textAnchor="middle"
                                fill={isOver ? '#BA1A1A' : '#004526'}
                                fontSize="10.5"
                                fontWeight="700"
                                fontFamily="var(--font-mono)"
                              >
                                {formatCompactBRL(pt.actual)}
                              </text>
                            )}

                            <text
                              x={centerX}
                              y={chartHeight - 12}
                              textAnchor="middle"
                              fill={isFocused ? '#1B1C1A' : '#404942'}
                              fontSize="11.5"
                              fontWeight={isFocused ? 700 : 500}
                              fontFamily="var(--font-body)"
                            >
                              {pt.shortLabel}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Legend */}
                  <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 pt-1 font-label text-label-sm text-light-on-surface-variant">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-light-outline-variant" />
                      <span>Previsto (meta)</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-light-primary" />
                      <span>Dentro da meta</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-light-error" />
                      <span>Acima da meta</span>
                    </span>
                  </div>
                </div>
              )
            ) : chartPoints.length === 0 ? (
              <div className="rounded-lg bg-light-surface-container-low p-gutter-xl text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Nenhuma compra registrada para exibir no gráfico.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                {/* Active / highlighted data point readout */}
                {focusedPoint && (
                  <div className="flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-light-primary shrink-0" />
                      <span className="font-body text-body-md text-light-on-surface truncate">
                        {focusedPoint.label}
                      </span>
                    </div>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums shrink-0">
                      {formatBRL(focusedPoint.value)}
                    </span>
                  </div>
                )}

                {/* Inline SVG Line Chart */}
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                    role="img"
                    aria-label={
                      chartMode === 'mensal'
                        ? 'Gráfico de linha com a evolução mensal de gastos'
                        : 'Gráfico de linha com o total acumulado por estabelecimento'
                    }
                    className="w-full h-auto min-w-[300px] select-none"
                  >
                    <defs>
                      <linearGradient id="historyLineArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#004526" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#004526" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {yTicks.map((tick) => (
                      <g key={tick.value}>
                        <line
                          x1={padLeft}
                          y1={tick.y}
                          x2={chartWidth - padRight}
                          y2={tick.y}
                          stroke="#C0C9BF"
                          strokeWidth="1"
                          strokeDasharray={tick.value === 0 ? undefined : '4 4'}
                          opacity={tick.value === 0 ? 0.9 : 0.6}
                        />
                        <text
                          x={padLeft - 8}
                          y={tick.y + 4}
                          textAnchor="end"
                          fill="#404942"
                          fontSize="11"
                          fontFamily="var(--font-mono)"
                        >
                          {formatCompactBRL(tick.value)}
                        </text>
                      </g>
                    ))}

                    {areaPath && <path d={areaPath} fill="url(#historyLineArea)" />}

                    {linePath && (
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#004526"
                        strokeWidth="2.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}

                    {chartPoints.map((pt) => {
                      const isFocused = focusedPoint?.idx === pt.idx;
                      return (
                        <g
                          key={`${pt.label}-${pt.idx}`}
                          onClick={() => setActivePointIdx(pt.idx)}
                          onMouseEnter={() => setActivePointIdx(pt.idx)}
                          className="cursor-pointer"
                        >
                          <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />

                          {isFocused && (
                            <line
                              x1={pt.x}
                              y1={pt.y}
                              x2={pt.x}
                              y2={padTop + plotH}
                              stroke="#004526"
                              strokeWidth="1"
                              strokeDasharray="3 3"
                              opacity="0.35"
                            />
                          )}

                          {isFocused && (
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r="9"
                              fill="#004526"
                              opacity="0.14"
                            />
                          )}

                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isFocused ? 5.5 : 4.25}
                            fill={isFocused ? '#004526' : '#FFFFFF'}
                            stroke="#004526"
                            strokeWidth="2.5"
                          />

                          {(isFocused || chartPoints.length <= 4) && (
                            <text
                              x={pt.x}
                              y={Math.max(14, pt.y - 12)}
                              textAnchor="middle"
                              fill={isFocused ? '#004526' : '#404942'}
                              fontSize="11"
                              fontWeight={isFocused ? 700 : 500}
                              fontFamily="var(--font-mono)"
                            >
                              {formatCompactBRL(pt.value)}
                            </text>
                          )}

                          <text
                            x={pt.x}
                            y={chartHeight - 12}
                            textAnchor="middle"
                            fill={isFocused ? '#004526' : '#404942'}
                            fontSize="11.5"
                            fontWeight={isFocused ? 700 : 500}
                            fontFamily="var(--font-body)"
                          >
                            {pt.shortLabel}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              </div>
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

      {/* Purchase Detail Bottom Sheet */}
      {selectedPurchase && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedPurchase(null);
          }}
          className="fixed inset-0 z-40 bg-light-on-surface/40 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-6"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-store-title"
            className="w-full max-w-[430px] md:max-w-md bg-light-surface-container-lowest rounded-t-xl md:rounded-xl p-gutter-xl shadow-[0_-8px_32px_rgba(27,28,26,0.14)] flex flex-col gap-gutter-lg max-h-[85vh] overflow-hidden"
          >
            <div className="flex items-start justify-between gap-gutter-md shrink-0">
              <div className="min-w-0">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  {selectedPurchase.date} · {selectedPurchase.payment}
                </span>
                <h3
                  id="detail-store-title"
                  className="font-headline text-headline-md text-light-on-surface truncate"
                >
                  {selectedPurchase.store}
                </h3>
                {selectedPurchase.listName && (
                  <p className="font-label text-label-sm text-light-on-surface-variant truncate">
                    Lista: {selectedPurchase.listName}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Fechar detalhes"
                onClick={() => setSelectedPurchase(null)}
                className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-light-surface-container-low text-light-on-surface hover:bg-light-surface-container cursor-pointer shrink-0"
              >
                <AppIcon name="close" size={20} />
              </button>
            </div>

            {selectedPurchase.budget && selectedPurchase.budget > 0 && (() => {
              const budget = selectedPurchase.budget;
              const diff = budget - selectedPurchase.total;
              const isOver = diff < 0;
              const barPct = Math.min(100, Math.round((selectedPurchase.total / budget) * 100));
              return (
                <div className="rounded-xl bg-light-surface-container-low p-gutter-md flex flex-col gap-gutter-xs shrink-0">
                  <div className="flex items-center justify-between gap-gutter-sm text-label-md">
                    <span className="text-light-on-surface-variant">
                      Previsto:{' '}
                      <strong className="font-mono text-light-on-surface tabular-nums">
                        {formatBRL(budget)}
                      </strong>
                    </span>
                    <span
                      className={`font-mono text-label-sm font-semibold tabular-nums ${
                        isOver ? 'text-light-error' : 'text-light-primary'
                      }`}
                    >
                      {formatVariancePct(budget, selectedPurchase.total)}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
                    <div
                      className={`h-full rounded-full ${isOver ? 'bg-light-error' : 'bg-light-primary'}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <span
                    className={`font-label text-label-sm font-semibold ${
                      isOver ? 'text-light-error' : 'text-light-primary'
                    }`}
                  >
                    {isOver
                      ? `Acima da meta em ${formatBRL(Math.abs(diff))}`
                      : diff === 0
                        ? 'Exatamente no limite previsto'
                        : `Economia de ${formatBRL(diff)}`}
                  </span>
                </div>
              );
            })()}

            <div className="flex flex-col gap-gutter-sm border-y border-light-outline-variant/50 py-gutter-md overflow-y-auto">
              {selectedPurchase.items.map((item, idx) => (
                <div
                  key={`${item.name}-${idx}`}
                  className="flex items-center justify-between gap-gutter-md"
                >
                  <span className="font-body text-body-md text-light-on-surface">
                    {item.name}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums shrink-0">
                    {formatBRL(item.subtotal)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between shrink-0">
              <span className="font-label text-label-lg text-light-on-surface-variant">
                Total pago
              </span>
              <span className="font-mono text-mono-lg text-light-primary tabular-nums">
                {formatBRL(selectedPurchase.total)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setPurchaseToDelete(selectedPurchase)}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-error-container/50 text-light-error hover:bg-light-error-container transition-colors font-label text-label-lg cursor-pointer shrink-0"
            >
              <AppIcon name="delete" size={18} />
              <span>Excluir registro de compra</span>
            </button>
          </div>
        </div>
      )}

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

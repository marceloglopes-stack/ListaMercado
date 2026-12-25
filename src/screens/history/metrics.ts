export type PeriodFilter = 'mes' | 'trimestre' | 'todas';
export type ChartMode = 'orcamento' | 'mensal' | 'mercado';

export interface ChartPoint {
  label: string;
  shortLabel: string;
  value: number;
  highlight: boolean;
}

export interface BudgetComparePoint {
  label: string;
  sublabel?: string;
  shortLabel: string;
  planned: number;
  actual: number;
}

export const CHART_LAYOUT = {
  width: 560,
  height: 220,
  padLeft: 58,
  padRight: 24,
  padTop: 28,
  padBottom: 38,
  plotW: 560 - 58 - 24,
  plotH: 220 - 28 - 38,
} as const;

export function formatCompactBRL(value: number): string {
  if (value >= 1000) {
    return `R$ ${(value / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return `R$ ${Math.round(value)}`;
}

export function formatVariancePct(planned: number, actual: number): string {
  if (planned <= 0) return '0%';
  const pct = ((actual - planned) / planned) * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1).replace('.', ',')}%`;
}

export function computeYTicks(maxVal: number): Array<{ value: number; y: number }> {
  return [0, 0.5, 1].map((ratio) => ({
    value: maxVal * ratio,
    y: CHART_LAYOUT.padTop + CHART_LAYOUT.plotH - ratio * CHART_LAYOUT.plotH,
  }));
}

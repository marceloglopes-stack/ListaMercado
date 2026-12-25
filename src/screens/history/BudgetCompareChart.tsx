import React from 'react';
import { formatBRL } from '../../utils/format';
import {
  CHART_LAYOUT,
  computeYTicks,
  formatCompactBRL,
  formatVariancePct,
  type BudgetComparePoint,
} from './metrics';

interface BudgetCompareChartProps {
  series: BudgetComparePoint[];
  maxVal: number;
  activeIdx: number | null;
  onSelectIdx: (idx: number) => void;
}

export const BudgetCompareChart: React.FC<BudgetCompareChartProps> = ({
  series,
  maxVal,
  activeIdx,
  onSelectIdx,
}) => {
  if (series.length === 0) {
    return (
      <div className="rounded-lg bg-light-surface-container-low p-gutter-xl text-center flex flex-col gap-gutter-xs">
        <p className="font-body text-title-md text-light-on-surface">
          Nenhuma compra com orçamento neste período
        </p>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Defina uma meta prevista de gasto ao criar ou editar suas listas para acompanhar a análise comparativa aqui.
        </p>
      </div>
    );
  }

  const focusedIdx = activeIdx !== null && series[activeIdx] ? activeIdx : series.length - 1;
  const focused = { ...series[focusedIdx], idx: focusedIdx };
  const diff = focused.planned - focused.actual;
  const isOverFocused = diff < 0;
  const yTicks = computeYTicks(maxVal);
  const { width, height, padLeft, padRight, padTop, plotW, plotH } = CHART_LAYOUT;

  return (
    <div className="flex flex-col gap-gutter-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low">
        <div className="min-w-0">
          <div className="font-body text-title-md text-light-on-surface truncate">
            {focused.label}
          </div>
          {focused.sublabel && (
            <div className="font-label text-label-sm font-normal text-light-on-surface-variant truncate">
              {focused.sublabel}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 shrink-0">
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Previsto:{' '}
            <strong className="font-mono text-mono-sm text-light-on-surface tabular-nums">
              {formatBRL(focused.planned)}
            </strong>
          </span>
          <span className="font-label text-label-sm text-light-on-surface-variant">
            Realizado:{' '}
            <strong
              className={`font-mono text-mono-sm tabular-nums ${
                isOverFocused ? 'text-light-error' : 'text-light-primary'
              }`}
            >
              {formatBRL(focused.actual)}
            </strong>
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-mono text-label-sm tabular-nums font-semibold ${
              isOverFocused
                ? 'bg-light-error-container text-light-on-error-container'
                : 'bg-light-surface-variant text-light-primary'
            }`}
          >
            {isOverFocused ? `+${formatBRL(Math.abs(diff))}` : `-${formatBRL(diff)}`} (
            {formatVariancePct(focused.planned, focused.actual)})
          </span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Gráfico de barras comparando orçamento previsto e valor realizado"
          className="w-full h-auto min-w-[300px] select-none"
        >
          {yTicks.map((tick) => (
            <g key={tick.value}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={width - padRight}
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

          {series.map((pt, idx) => {
            const slotW = plotW / series.length;
            const centerX = padLeft + slotW * idx + slotW / 2;
            const barW = Math.min(26, Math.max(12, slotW * 0.28));
            const gap = 4;
            const baselineY = padTop + plotH;

            const plannedH = Math.max(2, (pt.planned / maxVal) * plotH);
            const actualH = Math.max(2, (pt.actual / maxVal) * plotH);
            const isOver = pt.actual > pt.planned;
            const isFocused = focused.idx === idx;

            return (
              <g
                key={`${pt.label}-${idx}`}
                onClick={() => onSelectIdx(idx)}
                onMouseEnter={() => onSelectIdx(idx)}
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
                <rect
                  x={centerX - barW - gap / 2}
                  y={baselineY - plannedH}
                  width={barW}
                  height={plannedH}
                  rx="4"
                  fill="#C0C9BF"
                />
                <rect
                  x={centerX + gap / 2}
                  y={baselineY - actualH}
                  width={barW}
                  height={actualH}
                  rx="4"
                  fill={isOver ? '#BA1A1A' : '#004526'}
                />
                {(isFocused || series.length <= 4) && (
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
                  y={height - 12}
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
  );
};

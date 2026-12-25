import React, { useMemo } from 'react';
import { formatBRL } from '../../utils/format';
import {
  CHART_LAYOUT,
  computeYTicks,
  formatCompactBRL,
  type ChartPoint,
} from './metrics';

interface SpendingTrendChartProps {
  series: ChartPoint[];
  mode: 'mensal' | 'mercado';
  activeIdx: number | null;
  onSelectIdx: (idx: number) => void;
}

export const SpendingTrendChart: React.FC<SpendingTrendChartProps> = ({
  series,
  mode,
  activeIdx,
  onSelectIdx,
}) => {
  const { width, height, padLeft, padRight, padTop, plotW, plotH } = CHART_LAYOUT;
  const rawMax = Math.max(...series.map((s) => s.value), 0);
  const chartMax = rawMax > 0 ? rawMax * 1.15 : 100;

  const chartPoints = useMemo(
    () =>
      series.map((row, idx) => {
        const x =
          series.length === 1
            ? padLeft + plotW / 2
            : padLeft + (idx / (series.length - 1)) * plotW;
        const y = padTop + plotH - (row.value / chartMax) * plotH;
        return { ...row, x, y, idx };
      }),
    [series, chartMax, padLeft, padTop, plotW, plotH]
  );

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
  }, [chartPoints, linePath, padTop, plotH]);

  if (chartPoints.length === 0) {
    return (
      <div className="rounded-lg bg-light-surface-container-low p-gutter-xl text-center">
        <p className="font-body text-body-md text-light-on-surface-variant">
          Nenhuma compra registrada para exibir no gráfico.
        </p>
      </div>
    );
  }

  const focusedPoint =
    activeIdx !== null && chartPoints[activeIdx]
      ? chartPoints[activeIdx]
      : chartPoints.find((pt) => pt.highlight) ?? chartPoints[chartPoints.length - 1];
  const yTicks = computeYTicks(chartMax);

  return (
    <div className="flex flex-col gap-gutter-sm">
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

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={
            mode === 'mensal'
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
                onClick={() => onSelectIdx(pt.idx)}
                onMouseEnter={() => onSelectIdx(pt.idx)}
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
                  <circle cx={pt.x} cy={pt.y} r="9" fill="#004526" opacity="0.14" />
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
                  y={height - 12}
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
  );
};

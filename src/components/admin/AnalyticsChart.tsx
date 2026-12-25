import React, { useState, useMemo } from 'react';
import { BarChart3 } from 'lucide-react';

export interface TimeSeriesPoint {
  label: string;
  value: number;
  secondary?: number;
}

export const AreaSplineChart: React.FC<{
  data: TimeSeriesPoint[];
  height?: number;
  color?: string;
  valueLabel?: string;
  emptyMessage?: string;
}> = ({
  data,
  height = 220,
  color = '#DC143C',
  valueLabel = 'Requests',
  emptyMessage = 'No recorded traffic events for this date range yet.',
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const gradId = React.useId().replace(/:/g, '');

  const hasData = data.length > 0 && data.some((d) => d.value > 0);

  const chart = useMemo(() => {
    const width = 760;
    const padLeft = 46;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const maxRaw = Math.max(...data.map((d) => d.value), 1);
    const stepBase = Math.pow(10, Math.floor(Math.log10(maxRaw)));
    const niceMax = Math.max(4, Math.ceil(maxRaw / stepBase) * stepBase);

    const points = data.map((d, i) => {
      const x =
        data.length === 1
          ? padLeft + plotW / 2
          : padLeft + (i / (data.length - 1)) * plotW;
      const y = padTop + plotH - (d.value / niceMax) * plotH;
      return { x, y, ...d };
    });

    let linePath = '';
    let areaPath = '';
    if (points.length === 1) {
      linePath = `M ${padLeft} ${points[0].y.toFixed(1)} L ${padLeft + plotW} ${points[0].y.toFixed(1)}`;
      areaPath = `${linePath} L ${padLeft + plotW} ${(padTop + plotH).toFixed(1)} L ${padLeft} ${(padTop + plotH).toFixed(1)} Z`;
    } else if (points.length > 1) {
      linePath = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const cx = (prev.x + curr.x) / 2;
        linePath += ` C ${cx.toFixed(1)} ${prev.y.toFixed(1)}, ${cx.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      }
      const last = points[points.length - 1];
      areaPath = `${linePath} L ${last.x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`;
    }

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      y: padTop + plotH - t * plotH,
      label: Math.round(t * niceMax),
    }));

    const maxXLabels = Math.min(7, points.length);
    const xLabelIndices = new Set<number>();
    if (points.length > 0) {
      for (let i = 0; i < maxXLabels; i++) {
        const idx =
          maxXLabels === 1
            ? 0
            : Math.round((i / (maxXLabels - 1)) * (points.length - 1));
        xLabelIndices.add(idx);
      }
    }

    return {
      width,
      padLeft,
      padRight,
      padTop,
      padBottom,
      plotW,
      plotH,
      points,
      linePath,
      areaPath,
      yTicks,
      xLabelIndices,
    };
  }, [data, height]);

  if (!hasData) {
    return (
      <div
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center dark:border-white/10 dark:bg-white/[0.02]"
        style={{ height }}
      >
        <BarChart3 className="mb-2 h-6 w-6 text-slate-300 dark:text-slate-600" />
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </p>
      </div>
    );
  }

  const activePoint =
    hoveredIdx !== null && chart.points[hoveredIdx]
      ? chart.points[hoveredIdx]
      : null;

  return (
    <div className="relative w-full select-none" onMouseLeave={() => setHoveredIdx(null)}>
      <svg
        viewBox={`0 0 ${chart.width} ${height}`}
        className="h-auto w-full overflow-visible"
        role="img"
        aria-label={`${valueLabel} trend chart`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + Y labels */}
        {chart.yTicks.map((tick, i) => (
          <g key={i}>
            <line
              x1={chart.padLeft}
              x2={chart.width - chart.padRight}
              y1={tick.y}
              y2={tick.y}
              stroke="currentColor"
              className="text-slate-200/80 dark:text-white/[0.07]"
              strokeDasharray={i === 0 ? undefined : '3 3'}
            />
            <text
              x={chart.padLeft - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="fill-slate-400 text-[10px] font-medium tabular-nums dark:fill-slate-500"
            >
              {tick.label >= 1000 ? `${(tick.label / 1000).toFixed(tick.label % 1000 === 0 ? 0 : 1)}k` : tick.label}
            </text>
          </g>
        ))}

        {/* Area & spline */}
        <path d={chart.areaPath} fill={`url(#${gradId})`} />
        <path
          d={chart.linePath}
          fill="none"
          stroke={color}
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* X axis labels */}
        {chart.points.map((pt, i) =>
          chart.xLabelIndices.has(i) ? (
            <text
              key={i}
              x={pt.x}
              y={height - 8}
              textAnchor="middle"
              className="fill-slate-400 text-[10px] font-medium dark:fill-slate-500"
            >
              {pt.label}
            </text>
          ) : null
        )}

        {/* Interactive hover guide */}
        {activePoint && (
          <g>
            <line
              x1={activePoint.x}
              x2={activePoint.x}
              y1={chart.padTop}
              y2={chart.padTop + chart.plotH}
              stroke={color}
              strokeOpacity="0.35"
              strokeDasharray="3 3"
            />
            <circle
              cx={activePoint.x}
              cy={activePoint.y}
              r="5.5"
              fill={color}
              stroke="#fff"
              strokeWidth="2.5"
            />
          </g>
        )}

        {/* Invisible hit targets */}
        {chart.points.map((pt, i) => {
          const prevX = i === 0 ? chart.padLeft : (chart.points[i - 1].x + pt.x) / 2;
          const nextX =
            i === chart.points.length - 1
              ? chart.width - chart.padRight
              : (pt.x + chart.points[i + 1].x) / 2;
          return (
            <rect
              key={i}
              x={prevX}
              y={chart.padTop}
              width={Math.max(4, nextX - prevX)}
              height={chart.plotH}
              fill="transparent"
              onMouseEnter={() => setHoveredIdx(i)}
              className="cursor-crosshair"
            />
          );
        })}
      </svg>

      {activePoint && (
        <div
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 shadow-lg dark:border-white/15 dark:bg-[#1E1E26]"
          style={{
            left: `${Math.min(88, Math.max(12, (activePoint.x / chart.width) * 100))}%`,
          }}
        >
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {activePoint.label}
          </div>
          <div className="text-xs font-bold text-slate-900 tabular-nums dark:text-white">
            {activePoint.value.toLocaleString('en-US')} {valueLabel}
          </div>
        </div>
      )}
    </div>
  );
};

export const HorizontalBarBreakdown: React.FC<{
  items: Array<{ label: string; value: number; color?: string; hint?: string }>;
  emptyMessage?: string;
}> = ({ items, emptyMessage = 'No breakdown data recorded yet.' }) => {
  const maxVal = Math.max(...items.map((i) => i.value), 0);
  if (items.length === 0 || maxVal === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-white/[0.02] dark:text-slate-400">
        {emptyMessage}
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = Math.max(2, Math.round((item.value / maxVal) * 100));
        return (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                {item.label}
              </span>
              <span className="shrink-0 font-semibold text-slate-900 tabular-nums dark:text-white">
                {item.value.toLocaleString('en-US')}
                {item.hint ? (
                  <span className="ml-1 font-normal text-slate-400">({item.hint})</span>
                ) : null}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/[0.07]">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${pct}%`,
                  backgroundColor: item.color || '#DC143C',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

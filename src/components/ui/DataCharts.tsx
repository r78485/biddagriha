import React, { useMemo, useState } from 'react';
import { toBengaliNumber } from '../../utils/bengaliUtils';

export interface ChartSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface PieDonutChartProps {
  slices: ChartSlice[];
  size?: number;
  variant?: 'pie' | 'donut';
  innerRadiusRatio?: number;
  centerLabel?: string;
  centerSublabel?: string;
  interactive?: boolean;
  isBn?: boolean;
  className?: string;
  emptyLabel?: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

function describePieSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  const largeArc = sweep > 180 ? 1 : 0;
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);

  if (innerR <= 0.1) {
    return [
      `M ${cx} ${cy}`,
      `L ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
      `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
      'Z'
    ].join(' ');
  }

  const innerStart = polarToCartesian(cx, cy, innerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    'Z'
  ].join(' ');
}

/**
 * Crisp, zero-dependency, print-safe SVG Pie & Donut Chart.
 * Renders cleanly in both interactive dashboards and PDF/print documents.
 */
export const PieDonutChart: React.FC<PieDonutChartProps> = ({
  slices,
  size = 112,
  variant = 'pie',
  innerRadiusRatio = 0.56,
  centerLabel,
  centerSublabel,
  interactive = true,
  isBn = false,
  className = '',
  emptyLabel
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const nonZeroSlices = useMemo(() => slices.filter((s) => s.value > 0), [slices]);
  const total = useMemo(
    () => nonZeroSlices.reduce((acc, item) => acc + item.value, 0),
    [nonZeroSlices]
  );

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 4;
  const innerR = variant === 'donut' ? outerR * innerRadiusRatio : 0;

  const computedArcs = useMemo(() => {
    if (total <= 0) return [];
    let currentAngle = 0;
    return nonZeroSlices.map((slice) => {
      const pct = (slice.value / total) * 100;
      const angle = (slice.value / total) * 360;
      const startAngle = currentAngle;
      const endAngle = currentAngle + angle;
      currentAngle = endAngle;
      return {
        ...slice,
        pct,
        startAngle,
        endAngle
      };
    });
  }, [nonZeroSlices, total]);

  const hoveredArc = hoveredId ? computedArcs.find((a) => a.id === hoveredId) : null;

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={centerLabel || 'Distribution Chart'}
        className="overflow-visible"
      >
        {total <= 0 ? (
          <circle
            cx={cx}
            cy={cy}
            r={outerR}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={variant === 'donut' ? outerR - innerR : 2}
            strokeDasharray="3 3"
          />
        ) : computedArcs.length === 1 ? (
          <>
            <circle
              cx={cx}
              cy={cy}
              r={outerR}
              fill={computedArcs[0].color}
              onMouseEnter={() => interactive && setHoveredId(computedArcs[0].id)}
              onMouseLeave={() => interactive && setHoveredId(null)}
              onClick={() =>
                interactive &&
                setHoveredId((prev) => (prev === computedArcs[0].id ? null : computedArcs[0].id))
              }
            >
              <title>
                {`${computedArcs[0].label}: ${
                  isBn ? toBengaliNumber(computedArcs[0].value) : computedArcs[0].value
                } (100%)`}
              </title>
            </circle>
            {innerR > 0 && <circle cx={cx} cy={cy} r={innerR} fill="currentColor" className="text-white dark:text-slate-900" />}
          </>
        ) : (
          computedArcs.map((arc) => {
            const isHovered = interactive && hoveredId === arc.id;
            const d = describePieSlice(
              cx,
              cy,
              isHovered ? outerR + 2 : outerR,
              innerR,
              arc.startAngle,
              arc.endAngle
            );
            return (
              <path
                key={arc.id}
                d={d}
                fill={arc.color}
                stroke="#ffffff"
                strokeWidth={size < 90 ? 1 : 1.5}
                className={interactive ? 'transition-all duration-150 cursor-pointer' : ''}
                opacity={hoveredId && !isHovered ? 0.65 : 1}
                onMouseEnter={() => interactive && setHoveredId(arc.id)}
                onMouseLeave={() => interactive && setHoveredId(null)}
                onClick={() =>
                  interactive && setHoveredId((prev) => (prev === arc.id ? null : arc.id))
                }
              >
                <title>
                  {`${arc.label}: ${
                    isBn ? toBengaliNumber(arc.value) : arc.value
                  } (${isBn ? toBengaliNumber(arc.pct.toFixed(1)) : arc.pct.toFixed(1)}%)`}
                </title>
              </path>
            );
          })
        )}
      </svg>

      {variant === 'donut' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-2">
          {total <= 0 ? (
            <span className="text-[10px] font-semibold text-slate-400">
              {emptyLabel || (isBn ? 'ডাটা নেই' : 'No data')}
            </span>
          ) : hoveredArc ? (
            <>
              <span className="text-sm font-bold font-mono leading-none text-slate-900 dark:text-slate-100">
                {isBn ? toBengaliNumber(hoveredArc.value) : hoveredArc.value}
              </span>
              <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[72px] mt-0.5">
                {hoveredArc.label}
              </span>
            </>
          ) : (
            <>
              {centerLabel && (
                <span className="text-sm font-bold font-mono leading-none text-slate-900 dark:text-slate-100">
                  {centerLabel}
                </span>
              )}
              {centerSublabel && (
                <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                  {centerSublabel}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

export interface BarDatum {
  id: string;
  label: string;
  value: number;
  secondaryValue?: number;
  color?: string;
  secondaryColor?: string;
  hint?: string;
}

interface VerticalBarChartProps {
  data: BarDatum[];
  height?: number;
  isBn?: boolean;
  primaryLabel?: string;
  secondaryLabel?: string;
  emptyText?: string;
}

/**
 * Clean, interactive vertical bar chart with tabular tooltips and hairline gridlines.
 * Driven strictly by real dataset values (zero synthetic placeholders).
 */
export const VerticalBarChart: React.FC<VerticalBarChartProps> = ({
  data,
  height = 176,
  isBn = false,
  primaryLabel,
  secondaryLabel,
  emptyText
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const maxVal = useMemo(() => {
    const m = Math.max(
      0,
      ...data.map((d) => Math.max(d.value, d.secondaryValue ?? 0))
    );
    return m <= 0 ? 1 : m;
  }, [data]);

  const hasSecondary = useMemo(
    () => data.some((d) => typeof d.secondaryValue === 'number'),
    [data]
  );

  if (data.length === 0) {
    return (
      <div
        className="flex items-center justify-center text-xs text-slate-400 dark:text-slate-500 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl"
        style={{ height }}
      >
        {emptyText || (isBn ? 'প্রদর্শনের জন্য কোনো ডাটা নেই' : 'No data available')}
      </div>
    );
  }

  const hoveredItem = hoveredId ? data.find((d) => d.id === hoveredId) : null;
  const minChartWidth = data.length > 6 ? data.length * 46 : undefined;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] min-h-[18px]">
        <div className="flex flex-wrap items-center gap-3 text-slate-500 dark:text-slate-400 font-medium">
          {primaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600 dark:bg-indigo-400 inline-block" />
              {primaryLabel}
            </span>
          )}
          {hasSecondary && secondaryLabel && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-500 dark:bg-teal-400 inline-block" />
              {secondaryLabel}
            </span>
          )}
        </div>
        {hoveredItem && (
          <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 font-mono tabular-nums">
            {hoveredItem.label}: {isBn ? toBengaliNumber(hoveredItem.value) : hoveredItem.value}
            {typeof hoveredItem.secondaryValue === 'number' &&
              ` / ${isBn ? toBengaliNumber(hoveredItem.secondaryValue) : hoveredItem.secondaryValue}`}
          </div>
        )}
      </div>

      <div className="overflow-x-auto no-scrollbar scroll-touch -mx-1 px-1">
        <div style={minChartWidth ? { minWidth: `${minChartWidth}px` } : undefined}>
          <div
            className="relative flex items-end gap-1.5 sm:gap-2.5 pt-5 pb-1 border-b border-slate-200 dark:border-slate-700/80"
            style={{ height }}
          >
            {/* Subtle horizontal reference gridlines */}
            <div className="pointer-events-none absolute inset-x-0 top-5 bottom-1 flex flex-col justify-between">
              <div className="border-t border-dashed border-slate-100 dark:border-slate-800/80" />
              <div className="border-t border-dashed border-slate-100 dark:border-slate-800/80" />
              <div className="border-t border-dashed border-slate-100 dark:border-slate-800/80" />
            </div>

            {data.map((item) => {
              const primaryPct = Math.max(item.value > 0 ? 4 : 0, (item.value / maxVal) * 100);
              const secondaryPct =
                typeof item.secondaryValue === 'number'
                  ? Math.max(item.secondaryValue > 0 ? 4 : 0, (item.secondaryValue / maxVal) * 100)
                  : 0;
              const isActive = hoveredId === item.id;

              return (
                <div
                  key={item.id}
                  onMouseEnter={() => setHoveredId(item.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => setHoveredId((prev) => (prev === item.id ? null : item.id))}
                  className="relative flex-1 min-w-0 h-full flex flex-col justify-end items-center group cursor-pointer"
                >
                  <div className="w-full flex-1 flex items-end justify-center gap-1 px-0.5">
                    <div className="relative flex-1 max-w-[26px] h-full flex items-end">
                      <div
                        className="w-full rounded-t-md transition-all duration-200"
                        style={{
                          height: `${primaryPct}%`,
                          backgroundColor: item.color || '#4f46e5',
                          opacity: hoveredId && !isActive ? 0.5 : 1
                        }}
                        title={`${item.label}: ${item.value}`}
                      />
                      {item.value > 0 && (
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[9px] font-mono font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                          {isBn ? toBengaliNumber(item.value) : item.value}
                        </span>
                      )}
                    </div>

                    {hasSecondary && typeof item.secondaryValue === 'number' && (
                      <div className="relative flex-1 max-w-[20px] h-full flex items-end">
                        <div
                          className="w-full rounded-t-md transition-all duration-200"
                          style={{
                            height: `${secondaryPct}%`,
                            backgroundColor: item.secondaryColor || '#14b8a6',
                            opacity: hoveredId && !isActive ? 0.5 : 0.9
                          }}
                          title={`${item.label} (${secondaryLabel || ''}): ${item.secondaryValue}`}
                        />
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* X-Axis Labels */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 mt-1.5">
            {data.map((item) => (
              <div
                key={`${item.id}_lbl`}
                className="flex-1 min-w-0 text-center text-[10px] font-semibold text-slate-600 dark:text-slate-400 truncate"
                title={item.hint || item.label}
              >
                {item.label}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

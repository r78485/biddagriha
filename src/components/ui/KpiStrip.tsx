import React from 'react';
import { Link } from 'react-router-dom';

export interface KpiStripItem {
  id: string;
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: React.ComponentType<{ className?: string }>;
  accentClass?: string;
  to?: string;
  onClick?: () => void;
}

interface KpiStripProps {
  items: KpiStripItem[];
  className?: string;
}

/**
 * Kestrel-inspired compact segmented KPI strip.
 * Replaces repetitive oversized card grids with a unified hairline-divided bar.
 */
export const KpiStrip: React.FC<KpiStripProps> = ({ items, className = '' }) => {
  if (items.length === 0) return null;

  const gridCols =
    items.length <= 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : items.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : items.length === 4
      ? 'grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5';

  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden ${className}`}
    >
      <div
        className={`grid ${gridCols} gap-px bg-slate-200/80 dark:bg-slate-800`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const inner = (
            <div className="px-3 py-2.5 sm:px-4 sm:py-3 flex items-start justify-between gap-2 h-full bg-white dark:bg-slate-900 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                  {item.label}
                </div>
                <div className="mt-1 text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50 font-mono tabular-nums leading-none">
                  {item.value}
                </div>
                {item.sublabel && (
                  <div className="mt-1 text-[10.5px] sm:text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                    {item.sublabel}
                  </div>
                )}
              </div>
              {Icon && (
                <div
                  className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    item.accentClass ||
                    'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
              )}
            </div>
          );

          if (item.to) {
            return (
              <Link
                key={item.id}
                to={item.to}
                className="block bg-white dark:bg-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
              >
                {inner}
              </Link>
            );
          }

          if (item.onClick) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="w-full text-left bg-white dark:bg-slate-900 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500"
              >
                {inner}
              </button>
            );
          }

          return <div key={item.id} className="bg-white dark:bg-slate-900">{inner}</div>;
        })}
      </div>
    </div>
  );
};

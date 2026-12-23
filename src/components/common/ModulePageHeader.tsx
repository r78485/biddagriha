import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface ModulePageHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  tabs?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

/**
 * Canonical shared module header across Biddalok workspaces.
 * Enforces one semantic <h1>, clickable breadcrumbs, logically grouped actions,
 * and optional integrated tab navigation without stacked duplicate cards.
 */
export const ModulePageHeader: React.FC<ModulePageHeaderProps> = ({
  title,
  subtitle,
  icon,
  breadcrumbs,
  badge,
  actions,
  tabs,
  compact = false,
  className = '',
}) => {
  return (
    <div
      className={`bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-2xs overflow-hidden print:hidden ${className}`}
    >
      <div
        className={`flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 ${
          compact ? 'px-3.5 py-2.5 sm:px-4' : 'px-3.5 py-3 sm:px-5 sm:py-3.5'
        }`}
      >
        <div className="min-w-0 flex items-start gap-2.5 sm:gap-3">
          {icon && (
            <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
              {icon}
            </div>
          )}
          <div className="min-w-0 flex-1">
            {breadcrumbs && breadcrumbs.length > 0 && (
              <nav
                aria-label="Breadcrumb"
                className="flex items-center flex-wrap gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-0.5"
              >
                {breadcrumbs.map((crumb, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <React.Fragment key={`${crumb.label}-${idx}`}>
                      {idx > 0 && <ChevronRight className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0" />}
                      {crumb.to && !isLast ? (
                        <Link
                          to={crumb.to}
                          className="hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
                        >
                          {crumb.label}
                        </Link>
                      ) : (
                        <span className={isLast ? 'text-slate-700 dark:text-slate-200 font-semibold' : ''}>
                          {crumb.label}
                        </span>
                      )}
                    </React.Fragment>
                  );
                })}
              </nav>
            )}
            <div className="flex items-center flex-wrap gap-2">
              <h1
                className={`font-bold text-slate-900 dark:text-slate-50 tracking-tight leading-snug ${
                  compact ? 'text-base sm:text-lg' : 'text-base sm:text-xl'
                }`}
              >
                {title}
              </h1>
              {badge}
            </div>
            {subtitle && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">{subtitle}</p>
            )}
          </div>
        </div>

        {actions && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 max-w-full">{actions}</div>
        )}
      </div>

      {tabs && (
        <div className="px-3.5 sm:px-5 py-2 bg-slate-50/80 dark:bg-slate-950/50 border-t border-slate-200/80 dark:border-slate-800 overflow-x-auto no-scrollbar scroll-touch">
          {tabs}
        </div>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleSectionProps {
  title: string;
  subtitle?: string;
  icon?: React.ComponentType<{ className?: string }>;
  badge?: React.ReactNode;
  headerRight?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (nextOpen: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export function CollapsibleSection({
  title,
  subtitle,
  icon: Icon,
  badge,
  headerRight,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  children,
  className = '',
}: CollapsibleSectionProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const toggle = () => {
    const next = !isOpen;
    if (controlledOpen === undefined) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  return (
    <section className={`bg-white rounded-2xl border border-slate-200 overflow-hidden ${className}`}>
      <div className="flex items-center justify-between gap-2 px-4 py-3.5 sm:px-5 sm:py-4 bg-white">
        <button
          type="button"
          onClick={toggle}
          aria-expanded={isOpen}
          className="flex-1 min-w-0 flex items-center gap-3 text-right min-h-[44px]"
        >
          {Icon && (
            <div className="w-9 h-9 rounded-xl bg-[#F1F5F9] text-slate-800 flex items-center justify-center shrink-0">
              <Icon className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                {title}
              </h3>
              {badge}
            </div>
            {subtitle && (
              <p className="text-[11px] sm:text-xs text-slate-500 truncate mt-0.5">{subtitle}</p>
            )}
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {headerRight && <div className="shrink-0 flex items-center gap-2">{headerRight}</div>}
      </div>

      {isOpen && (
        <div className="px-4 pb-4 pt-3 sm:px-5 sm:pb-5 sm:pt-4 border-t border-slate-100 space-y-4">
          {children}
        </div>
      )}
    </section>
  );
}

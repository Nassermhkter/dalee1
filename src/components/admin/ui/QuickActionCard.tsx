import React from 'react';
import { ChevronLeft } from 'lucide-react';

interface QuickActionCardProps {
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  variant?: 'primary' | 'default';
  badge?: string | number;
}

export function QuickActionCard({
  title,
  subtitle,
  icon: Icon,
  onClick,
  variant = 'default',
  badge,
}: QuickActionCardProps) {
  const isPrimary = variant === 'primary';
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group w-full min-h-[64px] rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 text-right transition-all active:scale-[0.99] border ${
        isPrimary
          ? 'bg-slate-900 border-slate-900 text-white hover:bg-slate-800 shadow-xs'
          : 'bg-white border-slate-200 text-slate-900 hover:border-slate-300 hover:bg-slate-50/80'
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isPrimary ? 'bg-white/15 text-white' : 'bg-[#F1F5F9] text-slate-900'
          }`}
        >
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-xs sm:text-sm font-extrabold truncate">
              {title}
            </span>
            {badge !== undefined && badge !== 0 && badge !== '' && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 ${
                  isPrimary ? 'bg-white text-slate-900' : 'bg-slate-900 text-white'
                }`}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <div
              className={`text-[11px] truncate mt-0.5 ${
                isPrimary ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <ChevronLeft
        className={`w-4 h-4 shrink-0 transition-transform group-hover:-translate-x-0.5 ${
          isPrimary ? 'text-slate-300' : 'text-slate-400'
        }`}
      />
    </button>
  );
}

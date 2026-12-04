import React from 'react';
import { ChevronLeft } from 'lucide-react';

interface StatisticsCardProps {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass?: string;
  sublabel?: string;
  onClick?: () => void;
  className?: string;
}

export function StatisticsCard({
  label,
  value,
  icon: Icon,
  accentClass = 'text-slate-900',
  sublabel,
  onClick,
  className = '',
}: StatisticsCardProps) {
  const formattedValue =
    typeof value === 'number' ? new Intl.NumberFormat('ar-SA').format(value) : value;

  const content = (
    <>
      <div className="min-w-0 text-right">
        <div className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">{label}</div>
        <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">
          {formattedValue}
        </div>
        {sublabel && <div className="text-[11px] text-slate-400 mt-0.5 truncate">{sublabel}</div>}
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <div
          className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center ${accentClass}`}
        >
          <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
        </div>
        {onClick && <ChevronLeft className="w-4 h-4 text-slate-300 hidden sm:block" />}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full bg-white rounded-2xl border border-slate-200 hover:border-slate-300 hover:bg-slate-50/50 active:scale-[0.99] transition-all p-3.5 sm:p-5 flex items-center justify-between gap-2 text-right min-h-[82px] ${className}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={`bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 flex items-center justify-between gap-2 ${className}`}
    >
      {content}
    </div>
  );
}

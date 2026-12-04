import React from 'react';

interface LoadingStateProps {
  rows?: number;
  variant?: 'cards' | 'list';
}

export function LoadingState({ rows = 4, variant = 'list' }: LoadingStateProps) {
  if (variant === 'cards') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-28 bg-white rounded-2xl border border-slate-200 animate-pulse p-4 space-y-3"
          >
            <div className="h-3 w-24 bg-slate-100 rounded" />
            <div className="h-6 w-16 bg-slate-200/80 rounded" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="p-4 flex items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-12 h-12 rounded-xl bg-slate-100 shrink-0" />
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-2/3 bg-slate-200/70 rounded" />
              <div className="h-2.5 w-1/3 bg-slate-100 rounded" />
            </div>
          </div>
          <div className="h-8 w-20 bg-slate-100 rounded-xl shrink-0" />
        </div>
      ))}
    </div>
  );
}

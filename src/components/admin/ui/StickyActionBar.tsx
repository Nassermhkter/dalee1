import React from 'react';

interface StickyActionBarProps {
  visible?: boolean;
  aboveBottomNav?: boolean;
  statusText?: string;
  children: React.ReactNode;
}

export function StickyActionBar({
  visible = true,
  aboveBottomNav = true,
  statusText,
  children,
}: StickyActionBarProps) {
  if (!visible) return null;

  return (
    <div
      className={`sticky z-20 rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-lg px-3.5 py-2.5 sm:px-5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
        aboveBottomNav ? 'bottom-[68px] lg:bottom-4' : 'bottom-0'
      }`}
    >
      {statusText ? (
        <span className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl self-start sm:self-auto">
          {statusText}
        </span>
      ) : (
        <div className="hidden sm:block" />
      )}
      <div className="flex items-center justify-end gap-2 w-full sm:w-auto">{children}</div>
    </div>
  );
}

import React, { useState } from 'react';
import { SlidersHorizontal, X, RotateCcw } from 'lucide-react';

interface FilterDrawerProps {
  activeCount: number;
  onReset?: () => void;
  searchSlot?: React.ReactNode;
  children: React.ReactNode;
  title?: string;
}

export function FilterDrawer({
  activeCount,
  onReset,
  searchSlot,
  children,
  title = 'تصفية النتائج',
}: FilterDrawerProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 space-y-3">
      {/* Mobile Search + Filter Trigger */}
      <div className="flex items-center gap-2 md:hidden">
        {searchSlot && <div className="flex-1 min-w-0">{searchSlot}</div>}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={`inline-flex items-center justify-center gap-1.5 px-3.5 min-h-[44px] rounded-xl border text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
            activeCount > 0
              ? 'bg-slate-900 border-slate-900 text-white'
              : 'bg-[#F8FAFC] border-slate-200 text-slate-800 hover:bg-slate-100'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>تصفية</span>
          {activeCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-white text-slate-900 text-[10px] font-extrabold tabular-nums">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {/* Desktop Inline Filters */}
      <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
        {searchSlot && <div className="lg:col-span-2">{searchSlot}</div>}
        {children}
        {activeCount > 0 && onReset && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط</span>
          </button>
        )}
      </div>

      {/* Mobile Bottom Sheet Drawer */}
      {open && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div className="fixed inset-0" onClick={() => setOpen(false)} />
          <div className="relative z-10 w-full bg-white rounded-t-3xl border-t border-slate-200 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-4 max-h-[85vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="font-display text-base font-extrabold text-slate-900">{title}</div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3">{children}</div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
              {onReset && (
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                    setOpen(false);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-[#F8FAFC] text-xs font-bold text-slate-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>مسح</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex-1 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold"
              >
                تطبيق التصفية
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

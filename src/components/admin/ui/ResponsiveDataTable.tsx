import React from 'react';

interface ResponsiveDataTableProps<T> {
  items: T[];
  keyExtractor: (item: T) => string | number;
  renderMobileCard: (item: T) => React.ReactNode;
  headers: Array<{ key: string; label: string; className?: string }>;
  renderDesktopRow: (item: T) => React.ReactNode;
}

export function ResponsiveDataTable<T>({
  items,
  keyExtractor,
  renderMobileCard,
  headers,
  renderDesktopRow,
}: ResponsiveDataTableProps<T>) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      {/* Mobile Card List */}
      <div className="md:hidden divide-y divide-slate-100">
        {items.map((item) => (
          <React.Fragment key={keyExtractor(item)}>{renderMobileCard(item)}</React.Fragment>
        ))}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-right text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              {headers.map((h) => (
                <th key={h.key} className={`py-3.5 px-4 font-bold whitespace-nowrap ${h.className || ''}`}>
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((item) => (
              <React.Fragment key={keyExtractor(item)}>{renderDesktopRow(item)}</React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

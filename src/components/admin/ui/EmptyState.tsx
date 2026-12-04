import React from 'react';

interface EmptyStateProps {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-12 text-center space-y-3">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#F1F5F9] text-slate-600 flex items-center justify-center mx-auto">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <div className="space-y-1 max-w-md mx-auto">
        <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">{title}</h3>
        {description && <p className="text-xs text-slate-500 leading-relaxed">{description}</p>}
      </div>
      {action && <div className="pt-2 flex justify-center">{action}</div>}
    </div>
  );
}

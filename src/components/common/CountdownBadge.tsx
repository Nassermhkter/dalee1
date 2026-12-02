import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { computeCountdown } from '../../lib/format.ts';

export function CountdownBadge({
  expiresAt,
  variant = 'compact',
}: {
  expiresAt: string | null | undefined;
  variant?: 'compact' | 'detailed';
}) {
  const { getServerNowMs } = usePlatform();
  const [nowMs, setNowMs] = useState(() => getServerNowMs());

  useEffect(() => {
    if (!expiresAt) return;
    setNowMs(getServerNowMs());
    const timer = setInterval(() => {
      setNowMs(getServerNowMs());
    }, 1000);
    return () => clearInterval(timer);
  }, [expiresAt, getServerNowMs]);

  if (!expiresAt) return null;
  const parts = computeCountdown(expiresAt, nowMs);
  if (!parts) return null;

  if (parts.expired) {
    return (
      <div className="flex items-center gap-1.5 text-xs font-medium text-red-700 tabular-nums">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>انتهى الإعلان</span>
      </div>
    );
  }

  if (variant === 'detailed') {
    const pad = (n: number) => String(n).padStart(2, '0');
    return (
      <div className="rounded-xl border border-slate-200 bg-[#F1F5F9] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 mb-3">
          <Clock className="w-4 h-4 text-slate-600" />
          <span>باقي على انتهاء الإعلان</span>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
          <div className="bg-white rounded-lg py-2 px-1 border border-slate-200">
            <div className="text-lg font-bold text-slate-900">{pad(parts.days)}</div>
            <div className="text-[11px] text-slate-500">أيام</div>
          </div>
          <div className="bg-white rounded-lg py-2 px-1 border border-slate-200">
            <div className="text-lg font-bold text-slate-900">{pad(parts.hours)}</div>
            <div className="text-[11px] text-slate-500">ساعة</div>
          </div>
          <div className="bg-white rounded-lg py-2 px-1 border border-slate-200">
            <div className="text-lg font-bold text-slate-900">{pad(parts.minutes)}</div>
            <div className="text-[11px] text-slate-500">دقيقة</div>
          </div>
          <div className="bg-white rounded-lg py-2 px-1 border border-slate-200">
            <div className="text-lg font-bold text-slate-900">{pad(parts.seconds)}</div>
            <div className="text-[11px] text-slate-500">ثانية</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600 tabular-nums">
      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
      <span className="truncate">متبقي: {parts.label}</span>
    </div>
  );
}

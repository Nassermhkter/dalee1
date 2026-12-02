import React, { useEffect, useState } from 'react';
import {
  FileText,
  CheckCircle2,
  Clock,
  FileEdit,
  Star,
  Layers,
  Inbox,
  Bell,
  Eye,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { AD_STATUS_LABELS, formatArabicDateTime, REQUEST_STATUS_LABELS } from '../../lib/format.ts';
import { AdRequestItem, AdStatus, RequestStatus } from '../../types/daleel.ts';

interface DashboardData {
  kpis: {
    totalAds: number;
    activeAds: number;
    expiredAds: number;
    draftAds: number;
    pausedAds: number;
    archivedAds: number;
    featuredAds: number;
    totalCategories: number;
    totalRequests: number;
    newRequests: number;
    unreadMessages: number;
    totalViews: number;
  };
  charts: {
    statusBreakdown: Record<string, number>;
    categoryDistribution: Array<{ name: string; count: number }>;
    adsGrowth: Array<{ label: string; count: number }>;
    dailyViews: Array<{ label: string; count: number }>;
    monthlyViews: Array<{ label: string; count: number }>;
  };
  recentRequests: AdRequestItem[];
  recentLogs: Array<{
    id: number;
    adminEmail: string;
    action: string;
    entityType: string;
    createdAt: string;
  }>;
}

function SimpleBarChart({
  data,
  color = '#2563EB',
  emptyText = 'لا توجد بيانات زمنية مسجلة بعد',
}: {
  data: Array<{ label: string; count: number }>;
  color?: string;
  emptyText?: string;
}) {
  if (!data || data.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-slate-400">
        {emptyText}
      </div>
    );
  }
  const maxVal = Math.max(...data.map((d) => d.count), 1);

  return (
    <div className="h-48 flex items-end gap-2 pt-6 pb-2">
      {data.map((item) => {
        const pct = Math.max(Math.round((item.count / maxVal) * 100), 4);
        return (
          <div key={item.label} className="flex-1 flex flex-col items-center gap-1.5 min-w-0">
            <span className="text-[11px] font-bold text-[#172554] tabular-nums">{item.count}</span>
            <div className="w-full h-32 bg-slate-100 rounded-t-lg flex items-end overflow-hidden">
              <div
                style={{ height: `${pct}%`, backgroundColor: color }}
                className="w-full rounded-t-lg transition-all duration-300"
              />
            </div>
            <span className="text-[10px] text-slate-500 truncate w-full text-center tabular-nums">
              {item.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function AdminDashboardView({ onNavigateTab }: { onNavigateTab: (tab: string) => void }) {
  const { getFreshToken } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewsMode, setViewsMode] = useState<'daily' | 'monthly'>('daily');

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminFetch<DashboardData>('/api/admin/dashboard', getFreshToken)
      .then((res) => {
        if (active) {
          setData(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'تعذر تحميل لوحة المعلومات');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getFreshToken]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-28 bg-white rounded-2xl border border-slate-200 animate-pulse" />
        ))}
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-red-700 text-sm">
        {error || 'تعذر تحميل البيانات'}
      </div>
    );
  }

  const kpiCards = [
    { label: 'إجمالي الإعلانات', value: data.kpis.totalAds, icon: FileText, accent: 'text-[#172554]' },
    { label: 'الإعلانات النشطة', value: data.kpis.activeAds, icon: CheckCircle2, accent: 'text-emerald-600' },
    { label: 'الإعلانات المنتهية', value: data.kpis.expiredAds, icon: Clock, accent: 'text-red-600' },
    { label: 'الإعلانات المسودة', value: data.kpis.draftAds, icon: FileEdit, accent: 'text-slate-600' },
    { label: 'الإعلانات المميزة', value: data.kpis.featuredAds, icon: Star, accent: 'text-[#F59E0B]' },
    { label: 'إجمالي التصنيفات', value: data.kpis.totalCategories, icon: Layers, accent: 'text-[#2563EB]' },
    { label: 'إجمالي طلبات الإعلان', value: data.kpis.totalRequests, icon: Inbox, accent: 'text-[#172554]' },
    { label: 'الطلبات الجديدة', value: data.kpis.newRequests, icon: Bell, accent: 'text-amber-600' },
    { label: 'إجمالي المشاهدات', value: data.kpis.totalViews, icon: Eye, accent: 'text-[#2563EB]' },
  ];

  const totalCatAds = Math.max(
    data.charts.categoryDistribution.reduce((acc, c) => acc + c.count, 0),
    1
  );

  const statusEntries = Object.entries(data.charts.statusBreakdown);
  const totalStatusAds = Math.max(
    statusEntries.reduce((acc, [, v]) => acc + v, 0),
    1
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          const isLastOdd = idx === kpiCards.length - 1 && kpiCards.length % 2 === 1;
          return (
            <div
              key={kpi.label}
              className={`bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-5 flex items-center justify-between gap-2 ${
                isLastOdd ? 'col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
                  {kpi.label}
                </div>
                <div className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 sm:mt-1.5 tabular-nums">
                  {new Intl.NumberFormat('ar-SA').format(kpi.value)}
                </div>
              </div>
              <div
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-xl bg-slate-50 flex items-center justify-center shrink-0 ${kpi.accent}`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Views Chart (Daily / Monthly Toggle) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
              المشاهدات {viewsMode === 'daily' ? 'اليومية' : 'الشهرية'}
            </h3>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0">
              <button
                type="button"
                onClick={() => setViewsMode('daily')}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-md transition-colors ${
                  viewsMode === 'daily' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                يومي
              </button>
              <button
                type="button"
                onClick={() => setViewsMode('monthly')}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-bold rounded-md transition-colors ${
                  viewsMode === 'monthly' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                شهري
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[260px]">
              <SimpleBarChart
                data={viewsMode === 'daily' ? data.charts.dailyViews : data.charts.monthlyViews}
                color="#0F172A"
                emptyText="ستظهر إحصائيات المشاهدات فور زيارة الزوار لصفحات الإعلانات"
              />
            </div>
          </div>
        </div>

        {/* Ads Growth */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
          <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 mb-2">
            نمو الإعلانات (آخر 6 أشهر)
          </h3>
          <div className="overflow-x-auto">
            <div className="min-w-[260px]">
              <SimpleBarChart data={data.charts.adsGrowth} color="#334155" />
            </div>
          </div>
        </div>

        {/* Category Distribution */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#172554]">
            توزيع الإعلانات حسب التصنيف
          </h3>
          <div className="space-y-3">
            {data.charts.categoryDistribution.map((cat) => {
              const pct = Math.round((cat.count / totalCatAds) * 100);
              return (
                <div key={cat.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{cat.name}</span>
                    <span className="font-bold text-[#172554] tabular-nums">
                      {cat.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-[#2563EB] rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Status Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#172554]">حالة الإعلانات</h3>
          <div className="space-y-3">
            {statusEntries.map(([st, cnt]) => {
              const pct = Math.round((cnt / totalStatusAds) * 100);
              const colorClass =
                st === 'active'
                  ? 'bg-emerald-500'
                  : st === 'expired'
                  ? 'bg-red-500'
                  : st === 'paused'
                  ? 'bg-amber-500'
                  : 'bg-slate-400';
              return (
                <div key={st} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">
                      {AD_STATUS_LABELS[st as AdStatus] || st}
                    </span>
                    <span className="font-bold text-[#172554] tabular-nums">
                      {cnt} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div style={{ width: `${pct}%` }} className={`h-full rounded-full ${colorClass}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Requests & Audit Log */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172554]">
              أحدث طلبات نشر الإعلان
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('requests')}
              className="text-xs font-bold text-[#2563EB] hover:underline"
            >
              عرض الكل
            </button>
          </div>
          {data.recentRequests.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">لا توجد طلبات واردة حالياً</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentRequests.map((req) => (
                <div key={req.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-[#172554]">{req.customerName}</div>
                    <div className="text-slate-500 mt-0.5">
                      {req.advertisementType} · {req.phone}
                    </div>
                  </div>
                  <span className="font-semibold text-[#2563EB] whitespace-nowrap">
                    {REQUEST_STATUS_LABELS[req.status as RequestStatus] || req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-[#172554]">سجل العمليات الإدارية</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('team')}
              className="text-xs font-bold text-[#2563EB] hover:underline"
            >
              السجل الكامل
            </button>
          </div>
          {data.recentLogs.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">لا توجد عمليات مسجلة بعد</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentLogs.map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                  <div className="truncate">
                    <span className="font-bold text-[#172554]">{log.action}</span>
                    <span className="text-slate-400 mx-1.5">·</span>
                    <span className="text-slate-500">{log.adminEmail}</span>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                    {formatArabicDateTime(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

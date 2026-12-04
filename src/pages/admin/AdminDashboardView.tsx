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
  Image as ImageIcon,
  Plus,
  Home,
  Settings,
  Megaphone,
  Mail,
  Users,
  CreditCard,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { AD_STATUS_LABELS, formatArabicDateTime, REQUEST_STATUS_LABELS } from '../../lib/format.ts';
import { AdRequestItem, AdStatus, RequestStatus } from '../../types/daleel.ts';
import {
  AdminPageHeader,
  LoadingState,
  QuickActionCard,
  StatisticsCard,
} from '../../components/admin/ui/index.ts';
import type { AdminNavIntent } from './AdminPanel.tsx';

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
    activeBanners?: number;
    totalRequests: number;
    newRequests: number;
    unreadMessages: number;
    totalViews: number;
    totalCustomers?: number;
    activeCustomers?: number;
    suspendedCustomers?: number;
    pendingPayments?: number;
    approvedPaymentsTotal?: number;
    approvedPaymentsCount?: number;
    pendingCustomerAds?: number;
    pendingEditRequests?: number;
    activeCustomerCredits?: number;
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
  color = '#0F172A',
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
            <span className="text-[11px] font-bold text-slate-900 tabular-nums">{item.count}</span>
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

export function AdminDashboardView({
  onNavigateTab,
}: {
  onNavigateTab: (tab: string, intent?: Omit<AdminNavIntent, 'nonce'>) => void;
}) {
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
      <div className="space-y-6">
        <LoadingState rows={6} variant="cards" />
        <LoadingState rows={4} variant="list" />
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
      <AdminPageHeader
        title="لوحة الأداء والاختصارات"
        description="نظرة فورية على حالة الإعلانات، المشاهدات، الطلبات الواردة، وأسرع مهام الإدارة اليومية."
        actions={
          <button
            type="button"
            onClick={() => onNavigateTab('ads', { openCreate: true })}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة إعلان جديد</span>
          </button>
        }
      />

      {/* Quick Actions */}
      <section aria-label="الإجراءات السريعة" className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-700">إجراءات سريعة</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <QuickActionCard
            variant="primary"
            title="نشر إعلان جديد"
            subtitle="معالج إرشادي من 5 خطوات"
            icon={Megaphone}
            onClick={() => onNavigateTab('ads', { openCreate: true })}
          />
          <QuickActionCard
            title="إضافة بنر ترويجي"
            subtitle="صورة أو فيديو في الرئيسية أو العروض"
            icon={ImageIcon}
            onClick={() => onNavigateTab('banners', { openCreate: true })}
          />
          <QuickActionCard
            title="إضافة تصنيف جديد"
            subtitle="تنظيم الأقسام وأيقوناتها"
            icon={Layers}
            onClick={() => onNavigateTab('categories', { openCreate: true })}
          />
          <QuickActionCard
            title="تخصيص الصفحة الرئيسية"
            subtitle="الترتيب، الخلفية، والنصوص"
            icon={Home}
            onClick={() => onNavigateTab('homepage')}
          />
          <QuickActionCard
            title="مراجعة طلبات العملاء"
            subtitle="متابعة الطلبات وتحويلها لإعلانات"
            icon={Inbox}
            badge={data.kpis.newRequests > 0 ? `${data.kpis.newRequests} جديد` : undefined}
            onClick={() =>
              onNavigateTab('requests', data.kpis.newRequests > 0 ? { statusFilter: 'new' } : undefined)
            }
          />
          <QuickActionCard
            title="إعدادات المنصة والهوية"
            subtitle="الشعارات، الألوان، والمدن"
            icon={Settings}
            onClick={() => onNavigateTab('settings')}
          />
          <QuickActionCard
            title="مراجعة المدفوعات والباقات"
            subtitle="تأكيد الإيصالات وإضافة الأرصدة"
            icon={CreditCard}
            badge={
              (data.kpis.pendingPayments ?? 0) > 0
                ? `${data.kpis.pendingPayments} بانتظار المراجعة`
                : undefined
            }
            onClick={() => onNavigateTab('packages_payments')}
          />
          <QuickActionCard
            title="مراجعة إعلانات العملاء"
            subtitle="الاعتماد وطلبات التعديل النهائي"
            icon={ClipboardCheck}
            badge={
              (data.kpis.pendingCustomerAds ?? 0) + (data.kpis.pendingEditRequests ?? 0) > 0
                ? `${(data.kpis.pendingCustomerAds ?? 0) + (data.kpis.pendingEditRequests ?? 0)} معلق`
                : undefined
            }
            onClick={() => onNavigateTab('customer_reviews')}
          />
          <QuickActionCard
            title="إدارة العملاء"
            subtitle="الأرصدة والباقات والمخالفات"
            icon={Users}
            onClick={() => onNavigateTab('customers')}
          />
        </div>
      </section>

      {/* KPIs */}
      <section aria-label="المؤشرات الرئيسية" className="space-y-3">
        <h3 className="font-display text-sm font-bold text-slate-700">إحصائيات المنصة الحية</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatisticsCard
            label="إجمالي الإعلانات"
            value={data.kpis.totalAds}
            icon={FileText}
            onClick={() => onNavigateTab('ads')}
          />
          <StatisticsCard
            label="الإعلانات النشطة"
            value={data.kpis.activeAds}
            icon={CheckCircle2}
            accentClass="text-emerald-600"
            onClick={() => onNavigateTab('ads', { statusFilter: 'active' })}
          />
          <StatisticsCard
            label="المسودات والموقوفة"
            value={data.kpis.draftAds + data.kpis.pausedAds}
            sublabel={`${data.kpis.draftAds} مسودة · ${data.kpis.pausedAds} موقوف`}
            icon={FileEdit}
            accentClass="text-amber-600"
            onClick={() => onNavigateTab('ads', { statusFilter: 'draft' })}
          />
          <StatisticsCard
            label="الإعلانات المنتهية"
            value={data.kpis.expiredAds}
            icon={Clock}
            accentClass="text-red-600"
            onClick={() => onNavigateTab('ads', { statusFilter: 'expired' })}
          />
          <StatisticsCard
            label="الإعلانات المميزة"
            value={data.kpis.featuredAds}
            icon={Star}
            accentClass="text-amber-500"
            onClick={() => onNavigateTab('ads')}
          />
          <StatisticsCard
            label="البنرات النشطة"
            value={data.kpis.activeBanners ?? 0}
            icon={ImageIcon}
            accentClass="text-slate-800"
            onClick={() => onNavigateTab('banners')}
          />
          <StatisticsCard
            label="إجمالي التصنيفات"
            value={data.kpis.totalCategories}
            icon={Layers}
            accentClass="text-slate-800"
            onClick={() => onNavigateTab('categories')}
          />
          <StatisticsCard
            label="الطلبات الجديدة"
            value={data.kpis.newRequests}
            sublabel={`من إجمالي ${data.kpis.totalRequests} طلب`}
            icon={Bell}
            accentClass="text-amber-600"
            onClick={() => onNavigateTab('requests', { statusFilter: 'new' })}
          />
          <StatisticsCard
            label="رسائل غير مقروءة"
            value={data.kpis.unreadMessages}
            icon={Mail}
            accentClass="text-slate-800"
            onClick={() => onNavigateTab('messages')}
          />
          <StatisticsCard
            label="إجمالي المشاهدات"
            value={data.kpis.totalViews}
            icon={Eye}
            accentClass="text-slate-800"
          />
          <StatisticsCard
            label="العملاء المسجلون"
            value={data.kpis.totalCustomers ?? 0}
            sublabel={`نشط: ${data.kpis.activeCustomers ?? 0} · موقوف: ${data.kpis.suspendedCustomers ?? 0}`}
            icon={Users}
            accentClass="text-slate-900"
            onClick={() => onNavigateTab('customers')}
          />
          <StatisticsCard
            label="مدفوعات قيد المراجعة"
            value={data.kpis.pendingPayments ?? 0}
            sublabel={`إعلانات بانتظار المراجعة: ${data.kpis.pendingCustomerAds ?? 0}`}
            icon={CreditCard}
            accentClass="text-amber-600"
            onClick={() => onNavigateTab('packages_payments')}
          />
          <StatisticsCard
            label="طلبات التعديل والأرصدة"
            value={data.kpis.pendingEditRequests ?? 0}
            sublabel={`أرصدة متاحة للعملاء: ${data.kpis.activeCustomerCredits ?? 0}`}
            icon={ClipboardCheck}
            accentClass="text-slate-800"
            onClick={() => onNavigateTab('customer_reviews')}
          />
          <StatisticsCard
            label="إجمالي مبيعات الباقات"
            value={Number(data.kpis.approvedPaymentsTotal ?? 0).toLocaleString('ar-EG')}
            sublabel={`مدفوعات مؤكدة: ${data.kpis.approvedPaymentsCount ?? 0}`}
            icon={CreditCard}
            accentClass="text-emerald-700"
            onClick={() => onNavigateTab('packages_payments')}
          />
        </div>
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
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

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">
            توزيع الإعلانات حسب التصنيف
          </h3>
          <div className="space-y-3">
            {data.charts.categoryDistribution.map((cat) => {
              const pct = Math.round((cat.count / totalCatAds) * 100);
              return (
                <div key={cat.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{cat.name}</span>
                    <span className="font-bold text-slate-900 tabular-nums">
                      {cat.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      style={{ width: `${pct}%` }}
                      className="h-full bg-slate-900 rounded-full"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-slate-900">حالة الإعلانات</h3>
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
                    <span className="font-bold text-slate-900 tabular-nums">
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
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">
              أحدث طلبات نشر الإعلان
            </h3>
            <button
              type="button"
              onClick={() => onNavigateTab('requests')}
              className="text-xs font-bold text-slate-700 hover:text-slate-900 hover:underline min-h-[36px] px-2"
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
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{req.customerName}</div>
                    <div className="text-slate-500 mt-0.5 truncate">
                      {req.advertisementType} · {req.phone}
                    </div>
                  </div>
                  <span className="font-semibold text-slate-800 whitespace-nowrap shrink-0">
                    {REQUEST_STATUS_LABELS[req.status as RequestStatus] || req.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900">سجل العمليات الإدارية</h3>
            <button
              type="button"
              onClick={() => onNavigateTab('team')}
              className="text-xs font-bold text-slate-700 hover:text-slate-900 hover:underline min-h-[36px] px-2"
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
                    <span className="font-bold text-slate-900">{log.action}</span>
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

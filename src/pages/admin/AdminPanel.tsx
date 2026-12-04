import React, { useState } from 'react';
import {
  LayoutDashboard,
  Megaphone,
  Layers,
  Image as ImageIcon,
  Tag,
  Inbox,
  Mail,
  FileText,
  Settings,
  ShieldCheck,
  LogOut,
  ExternalLink,
  Menu,
  X,
  Bot,
  Bell,
  Home,
  Users,
  CreditCard,
  ClipboardCheck,
  Smile,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link } from '../../lib/router.tsx';
import { AdminGate } from './AdminGate.tsx';
import { AdminDashboardView } from './AdminDashboardView.tsx';
import { AdminAdsView } from './AdminAdsView.tsx';
import { AdminCategoriesView } from './AdminCategoriesView.tsx';
import { AdminHomepageView } from './AdminHomepageView.tsx';
import { AdminBannersView } from './AdminBannersView.tsx';
import { AdminOffersView } from './AdminOffersView.tsx';
import { AdminPagesView } from './AdminPagesView.tsx';
import { AdminRequestsView, AdminMessagesView } from './AdminRequestsAndMessagesView.tsx';
import { AdminSettingsView } from './AdminSettingsView.tsx';
import { AdminTeamAndLogsView } from './AdminTeamAndLogsView.tsx';
import { AdminAssistantTrainingView } from './AdminAssistantTrainingView.tsx';
import { AdminIconsNotificationsView } from './AdminIconsNotificationsView.tsx';
import { AdminCustomersView } from './AdminCustomersView.tsx';
import { AdminPackagesPaymentsView } from './AdminPackagesPaymentsView.tsx';
import { AdminCustomerReviewsView } from './AdminCustomerReviewsView.tsx';
import { AdminMascotView } from './AdminMascotView.tsx';
import { NotificationBell } from '../../components/common/NotificationBell.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';

export interface AdminNavIntent {
  openCreate?: boolean;
  statusFilter?: string;
  nonce?: number;
}

interface NavItemDef {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: 'الأساسيات',
    items: [
      { key: 'dashboard', label: 'لوحة المعلومات', icon: LayoutDashboard },
      { key: 'ads', label: 'إدارة الإعلانات', icon: Megaphone },
      { key: 'categories', label: 'إدارة التصنيفات', icon: Layers },
    ],
  },
  {
    title: 'المحتوى والظهور',
    items: [
      { key: 'homepage', label: 'إدارة الصفحة الرئيسية', icon: Home },
      { key: 'banners', label: 'البنرات والنوافذ المنبثقة', icon: ImageIcon },
      { key: 'offers', label: 'العروض والخصومات', icon: Tag },
      { key: 'pages', label: 'الصفحات الديناميكية', icon: FileText },
    ],
  },
  {
    title: 'العملاء والباقات',
    items: [
      { key: 'customers', label: 'إدارة العملاء', icon: Users },
      { key: 'customer_reviews', label: 'مراجعة إعلانات العملاء', icon: ClipboardCheck },
      { key: 'packages_payments', label: 'الباقات والمدفوعات', icon: CreditCard },
    ],
  },
  {
    title: 'التفاعل والرسائل',
    items: [
      { key: 'requests', label: 'طلبات الإعلان السريعة', icon: Inbox },
      { key: 'messages', label: 'رسائل التواصل', icon: Mail },
      { key: 'icons_notifications', label: 'الأيقونات والإشعارات', icon: Bell },
    ],
  },
  {
    title: 'النظام والذكاء',
    items: [
      { key: 'assistant', label: 'إعدادات مساعد دليل', icon: Bot },
      { key: 'mascot', label: 'إدارة شخصية دليل', icon: Smile },
      { key: 'settings', label: 'إعدادات المنصة', icon: Settings },
      { key: 'team', label: 'المشرفون وسجل التدقيق', icon: ShieldCheck },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

const MOBILE_BOTTOM_KEYS = ['dashboard', 'ads', 'requests', 'homepage'] as const;

export function AdminPanel() {
  const { adminUser, signOut } = useAuth();
  const { settings } = usePlatform();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [navIntent, setNavIntent] = useState<AdminNavIntent | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const normalizedTab = activeTab === 'hero_bg' ? 'homepage' : activeTab;
  const activeItem = NAV_ITEMS.find((n) => n.key === normalizedTab) || NAV_ITEMS[0];
  const brandLogo =
    settings.main_logo ||
    settings.mini_logo ||
    '/assets/aistudio/1796372444639_3f618798.png';
  const brandName = settings.site_name || 'دليل';

  const handleSelectTab = (key: string, intent?: Omit<AdminNavIntent, 'nonce'>) => {
    setActiveTab(key);
    setNavIntent(intent ? { ...intent, nonce: Date.now() } : null);
    setSidebarOpen(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <AdminGate>
      <SeoHead title={`لوحة التحكم — ${activeItem.label}`} />
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
        {/* Compact Sticky Mobile Header (No duplicated horizontal tab strip) */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 h-14 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="min-w-[44px] min-h-[44px] rounded-xl text-slate-800 hover:bg-slate-100 flex items-center justify-center shrink-0"
              aria-label="فتح قائمة لوحة التحكم"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="font-display font-extrabold text-sm text-slate-900 truncate">
                {activeItem.label}
              </div>
              <div className="text-[11px] text-slate-500 truncate">{brandName} | الإدارة</div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <NotificationBell mode="admin" onAdminNavigateTab={(t) => handleSelectTab(t)} />
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 min-h-[40px] rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-xs font-bold text-slate-900 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>الموقع</span>
            </Link>
          </div>
        </header>

        {/* Grouped Mobile Slide-Over Drawer */}
        {sidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 z-50 flex"
            role="dialog"
            aria-modal="true"
            aria-label="قائمة لوحة التحكم"
          >
            <div
              className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
              onClick={() => setSidebarOpen(false)}
            />
            <aside className="relative z-10 w-76 max-w-[85vw] h-full bg-[#0F172A] text-slate-200 flex flex-col overflow-y-auto shadow-2xl">
              <div className="flex items-center justify-between px-4 h-14 border-b border-white/10 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  {brandLogo && (
                    <img
                      src={brandLogo}
                      alt={brandName}
                      className="h-7 w-auto max-w-[36px] rounded-md object-contain bg-white/95 p-0.5 shrink-0"
                      referrerPolicy="no-referrer"
                    />
                  )}
                  <span className="font-display text-sm font-extrabold text-white truncate">
                    {brandName} | الإدارة
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="min-w-[44px] min-h-[44px] rounded-xl text-slate-300 hover:bg-white/10 flex items-center justify-center"
                  aria-label="إغلاق القائمة"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="p-3 space-y-4 flex-1 overflow-y-auto">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-3 text-[11px] font-bold text-slate-400">
                      {group.title}
                    </div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = normalizedTab === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => handleSelectTab(item.key)}
                          className={`w-full flex items-center gap-3 px-3.5 min-h-[44px] rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-white text-slate-900'
                              : 'text-slate-300 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </nav>

              <div className="p-4 border-t border-white/10 space-y-3 shrink-0 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                {adminUser && (
                  <div className="text-xs">
                    <div className="font-bold text-white truncate">{adminUser.fullName}</div>
                    <div className="text-slate-400 truncate text-[11px]">{adminUser.email}</div>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <Link
                    to="/"
                    onClick={() => setSidebarOpen(false)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>الموقع العام</span>
                  </Link>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-xs font-bold text-red-200"
                    title="تسجيل الخروج"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>خروج</span>
                  </button>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex w-[264px] bg-[#0F172A] text-slate-200 shrink-0 sticky top-0 h-screen flex-col">
          <div className="flex items-center gap-2.5 px-5 h-16 border-b border-white/10 shrink-0">
            {brandLogo && (
              <img
                src={brandLogo}
                alt={brandName}
                className="h-8 w-auto max-w-[40px] rounded-lg object-contain bg-white/95 p-0.5 shrink-0"
                referrerPolicy="no-referrer"
              />
            )}
            <span className="font-display text-base font-extrabold text-white truncate">
              {brandName} | <span className="text-slate-300">الإدارة</span>
            </span>
          </div>

          <nav className="p-3 space-y-4 flex-1 overflow-y-auto">
            {NAV_GROUPS.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-3 text-[11px] font-bold text-slate-400">{group.title}</div>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = normalizedTab === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectTab(item.key)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>

          <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
            {adminUser && (
              <div className="text-xs">
                <div className="font-bold text-white truncate">{adminUser.fullName}</div>
                <div className="text-slate-400 truncate text-[11px]">{adminUser.email}</div>
              </div>
            )}
            <div className="flex items-center gap-2">
              <Link
                to="/"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>الموقع العام</span>
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs font-bold text-red-200"
                title="تسجيل الخروج"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>خروج</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Viewport */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Desktop Top Breadcrumb Bar */}
          <header className="hidden lg:flex items-center justify-between px-8 h-16 bg-white border-b border-slate-200 sticky top-0 z-20">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>لوحة التحكم</span>
              <span>/</span>
              <span className="font-bold text-slate-900">{activeItem.label}</span>
            </div>
            <div className="flex items-center gap-3">
              <NotificationBell mode="admin" onAdminNavigateTab={(t) => handleSelectTab(t)} />
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-900"
              >
                <ExternalLink className="w-3.5 h-3.5 text-slate-700" />
                <span>معاينة الموقع العام</span>
              </Link>
            </div>
          </header>

          <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-28 lg:pb-8 max-w-7xl w-full mx-auto">
            {normalizedTab === 'dashboard' && (
              <AdminDashboardView onNavigateTab={handleSelectTab} />
            )}
            {normalizedTab === 'ads' && <AdminAdsView navIntent={navIntent} />}
            {normalizedTab === 'categories' && <AdminCategoriesView navIntent={navIntent} />}
            {normalizedTab === 'customers' && <AdminCustomersView />}
            {normalizedTab === 'customer_reviews' && <AdminCustomerReviewsView />}
            {normalizedTab === 'packages_payments' && <AdminPackagesPaymentsView />}
            {normalizedTab === 'homepage' && (
              <AdminHomepageView onNavigateTab={(t) => handleSelectTab(t)} />
            )}
            {normalizedTab === 'banners' && <AdminBannersView navIntent={navIntent} />}
            {normalizedTab === 'offers' && <AdminOffersView />}
            {normalizedTab === 'requests' && (
              <AdminRequestsView
                navIntent={navIntent}
                onConvertedToAd={() => handleSelectTab('ads')}
              />
            )}
            {normalizedTab === 'messages' && <AdminMessagesView />}
            {normalizedTab === 'pages' && <AdminPagesView />}
            {normalizedTab === 'icons_notifications' && <AdminIconsNotificationsView />}
            {normalizedTab === 'assistant' && <AdminAssistantTrainingView />}
            {normalizedTab === 'mascot' && <AdminMascotView />}
            {normalizedTab === 'settings' && (
              <AdminSettingsView onNavigateTab={(t) => handleSelectTab(t)} />
            )}
            {normalizedTab === 'team' && <AdminTeamAndLogsView />}
          </main>
        </div>

        {/* Fixed Mobile Bottom Thumb Bar */}
        <nav
          aria-label="التنقل السريع في لوحة التحكم"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-[60px] items-center px-1">
            {MOBILE_BOTTOM_KEYS.map((key) => {
              const item = NAV_ITEMS.find((n) => n.key === key);
              if (!item) return null;
              const Icon = item.icon;
              const isActive = normalizedTab === item.key;
              const shortLabel =
                key === 'dashboard'
                  ? 'لوحة الأداء'
                  : key === 'ads'
                  ? 'الإعلانات'
                  : key === 'requests'
                  ? 'الطلبات'
                  : 'الرئيسية';
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectTab(item.key)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-bold transition-colors ${
                    isActive ? 'text-slate-900' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="truncate max-w-full px-0.5">{shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[11px] font-bold transition-colors ${
                !MOBILE_BOTTOM_KEYS.includes(normalizedTab as any) ? 'text-slate-900' : 'text-slate-500'
              }`}
            >
              <Menu className="w-5 h-5" />
              <span>المزيد</span>
            </button>
          </div>
        </nav>
      </div>
    </AdminGate>
  );
}

import React, { useEffect, useState } from 'react';
import {
  Menu,
  X,
  Phone,
  Mail,
  MapPin,
  Home,
  LayoutGrid,
  PlusCircle,
  Tag,
  User,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useCustomerAuth } from '../../context/CustomerAuthContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { BannerStrip } from '../common/BannerStrip.tsx';
import { PublicPopupBanner } from '../common/PublicPopupBanner.tsx';
import { safeExternalHref } from '../../lib/format.ts';
import { PWAInstallButton } from '../common/PWAInstallButton.tsx';
import { OfflineIndicator } from '../common/OfflineIndicator.tsx';
import { CategoryVisual } from '../common/CategoryIcon.tsx';
import { DaleelAssistantWidget } from '../common/DaleelAssistantWidget.tsx';
import { NotificationBell } from '../common/NotificationBell.tsx';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { settings, categories, socialLinks, pages, uiDisplayConfig } = usePlatform();
  const { customer } = useCustomerAuth();
  const { pathname } = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const siteName = settings.site_name || 'دليل | DALEEL';
  const mainLogo =
    settings.main_logo ||
    settings.mini_logo ||
    '/assets/aistudio/1796372444639_3f618798.png';

  const navItems = [
    { label: 'الرئيسية', to: '/' },
    { label: 'الإعلانات', to: '/ads' },
    { label: 'العروض', to: '/offers' },
    { label: 'الباقات', to: '/packages' },
    { label: 'من نحن', to: '/about' },
    { label: 'تواصل معنا', to: '/contact' },
  ];

  const isAdsRoute = pathname === '/ads' || pathname.startsWith('/category/') || pathname.startsWith('/ad/');

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-slate-900 pb-28 md:pb-0">
      {/* Optional Site Top Banner */}
      <BannerStrip placement="site_top" />

      {/* Top Navigation Bar — Clean White & Light Gray */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Brand Logo + Name */}
          <Link
            to="/"
            className="flex items-center gap-2.5 text-base sm:text-xl font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 min-w-0 max-w-[60vw] sm:max-w-none"
          >
            {mainLogo && (
              <img
                src={mainLogo}
                alt={siteName}
                className="h-8 sm:h-9 w-auto max-w-[44px] sm:max-w-[96px] rounded-lg object-contain shrink-0"
                referrerPolicy="no-referrer"
              />
            )}
            <span className="truncate">{siteName}</span>
          </Link>

          {/* Zone 2: 4 Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            {navItems.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`whitespace-nowrap shrink-0 transition-colors py-1 border-b-2 ${
                    active
                      ? 'text-slate-900 border-slate-900 font-bold'
                      : 'border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Notifications + PWA Install + Primary Action + Mobile Menu Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <NotificationBell mode="customer" />
            <div className="hidden sm:block">
              <PWAInstallButton variant="compact" />
            </div>
            <Link
              to={customer ? '/dashboard' : '/login'}
              className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-bold text-slate-900 bg-[#F1F5F9] hover:bg-slate-200/80 border border-slate-200 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4" />
              <span>{customer ? 'لوحتي' : 'دخول العملاء'}</span>
            </Link>
            <Link
              to="/advertise"
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
            >
              أعلن معنا
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center"
              aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer — Clean Secondary Navigation + Quick Categories (no bottom-bar duplication) */}
        {mobileMenuOpen && (
          <>
            <div
              className="md:hidden fixed inset-x-0 top-16 bottom-0 z-30 bg-slate-900/40 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <div className="md:hidden relative z-40 bg-white border-b border-slate-200 px-4 py-4 space-y-4 max-h-[75vh] overflow-y-auto shadow-lg">
              {/* Customer Account Quick Card */}
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 flex items-center justify-between gap-2">
                {customer ? (
                  <>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900 truncate">
                        {customer.fullName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">{customer.email}</div>
                    </div>
                    <Link
                      to="/dashboard"
                      onClick={() => setMobileMenuOpen(false)}
                      className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold shrink-0"
                    >
                      لوحة المعلن
                    </Link>
                  </>
                ) : (
                  <div className="w-full grid grid-cols-2 gap-2">
                    <Link
                      to="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-2 rounded-xl bg-slate-900 text-white text-xs font-bold text-center"
                    >
                      دخول العملاء
                    </Link>
                    <Link
                      to="/register"
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-2 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs font-bold text-center"
                    >
                      حساب جديد
                    </Link>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'باقات الإعلانات', to: '/packages' },
                  { label: 'أعلن معنا', to: '/advertise' },
                  { label: 'من نحن', to: '/about' },
                  { label: 'تواصل معنا', to: '/contact' },
                ].map((item) => {
                  const active = pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`px-3 py-2.5 rounded-xl text-xs font-bold text-center border transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-[#F8FAFC] text-slate-800 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </div>

              {pages.filter((p) => p.slug !== 'about').length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {pages
                    .filter((p) => p.slug !== 'about')
                    .map((p) => (
                      <Link
                        key={p.id}
                        to={`/page/${encodeURIComponent(p.slug)}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                          pathname === `/page/${encodeURIComponent(p.slug)}`
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {p.title}
                      </Link>
                    ))}
                </div>
              )}

              {categories.length > 0 && (
                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2.5 px-1">
                    <span className="text-xs font-bold text-slate-500">التصنيفات السريعة</span>
                    <Link
                      to="/ads"
                      onClick={() => setMobileMenuOpen(false)}
                      className="text-[11px] font-bold text-slate-700 hover:underline"
                    >
                      عرض الكل
                    </Link>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {categories.slice(0, 8).map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/category/${encodeURIComponent(cat.slug)}`}
                        onClick={() => setMobileMenuOpen(false)}
                        className="group flex flex-col items-center text-center p-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-slate-100 transition-colors"
                      >
                        <CategoryVisual
                          icon={cat.icon}
                          image={cat.image}
                          name={cat.name}
                          mode={uiDisplayConfig.categoryDisplayMode}
                          shape={uiDisplayConfig.categoryIconShape}
                          size="sm"
                          className="mb-1.5"
                        />
                        <span className="text-[11px] font-bold text-slate-900 line-clamp-1">
                          {cat.name}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-1">
                <PWAInstallButton variant="full" />
              </div>
            </div>
          </>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Comprehensive Arabic Footer — Light Gray Surface (No Admin Links) */}
      <footer className="bg-[#F1F5F9] border-t border-slate-200 text-slate-600 mt-12 sm:mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            {/* Brand Summary */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {mainLogo && (
                  <img
                    src={mainLogo}
                    alt={siteName}
                    className="h-10 w-auto max-w-[96px] rounded-lg object-contain shrink-0"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="text-2xl font-extrabold text-slate-900">{siteName}</div>
              </div>
              <p className="text-sm text-slate-600 leading-relaxed">
                {settings.footer_description || settings.site_description}
              </p>
              {socialLinks.length > 0 && (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {socialLinks.map((soc, i) => {
                    const href = safeExternalHref(soc.url);
                    if (!href) return null;
                    return (
                      <a
                        key={soc.id ?? i}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-4 transition-colors"
                      >
                        {soc.platform}
                      </a>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Categories */}
            <div>
              <h4 className="font-display text-sm font-bold text-slate-900 mb-4">التصنيفات الرئيسية</h4>
              <ul className="space-y-2.5 text-sm text-slate-600">
                {categories.slice(0, 6).map((cat) => (
                  <li key={cat.id}>
                    <Link
                      to={`/category/${encodeURIComponent(cat.slug)}`}
                      className="hover:text-slate-900 transition-colors"
                    >
                      {cat.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Quick Links & CMS Pages */}
            <div>
              <h4 className="font-display text-sm font-bold text-slate-900 mb-4">روابط المنصة</h4>
              <ul className="space-y-2.5 text-sm text-slate-600">
                <li>
                  <Link to="/ads" className="hover:text-slate-900 transition-colors">
                    تصفح جميع الإعلانات
                  </Link>
                </li>
                <li>
                  <Link to="/offers" className="hover:text-slate-900 transition-colors">
                    العروض والخصومات
                  </Link>
                </li>
                <li>
                  <Link to="/packages" className="hover:text-slate-900 transition-colors">
                    باقات الاشتراك والإعلانات
                  </Link>
                </li>
                <li>
                  <Link to={customer ? '/dashboard' : '/login'} className="hover:text-slate-900 transition-colors">
                    {customer ? 'لوحة المعلن (حسابي)' : 'تسجيل دخول المعلنين'}
                  </Link>
                </li>
                <li>
                  <Link to="/advertise" className="hover:text-slate-900 transition-colors">
                    اطلب نشر إعلانك (أعلن معنا)
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-slate-900 transition-colors">
                    من نحن
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-slate-900 transition-colors">
                    تواصل معنا
                  </Link>
                </li>
                {pages
                  .filter((p) => p.slug !== 'about')
                  .map((p) => (
                    <li key={p.id}>
                      <Link
                        to={`/page/${encodeURIComponent(p.slug)}`}
                        className="hover:text-slate-900 transition-colors"
                      >
                        {p.title}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>

            {/* Contact Info */}
            <div>
              <h4 className="font-display text-sm font-bold text-slate-900 mb-4">بيانات التواصل</h4>
              <ul className="space-y-3 text-sm text-slate-600">
                {settings.contact_phone && (
                  <li className="flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                    <a
                      href={`tel:${settings.contact_phone}`}
                      dir="ltr"
                      className="hover:text-slate-900 transition-colors tabular-nums"
                    >
                      {settings.contact_phone}
                    </a>
                  </li>
                )}
                {settings.contact_email && (
                  <li className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                    <a
                      href={`mailto:${settings.contact_email}`}
                      className="hover:text-slate-900 transition-colors"
                    >
                      {settings.contact_email}
                    </a>
                  </li>
                )}
                {settings.contact_address && (
                  <li className="flex items-start gap-2.5">
                    <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                    <span>{settings.contact_address}</span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="border-t border-slate-200 mt-10 pt-6 flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-4 text-xs text-slate-500">
            <p>{settings.copyright_text || 'جميع الحقوق محفوظة © منصة دليل | DALEEL'}</p>
          </div>
        </div>
      </footer>

      {/* Mobile App Bottom Navigation Bar */}
      <nav
        aria-label="التنقل السريع للهاتف"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_16px_rgba(15,23,42,0.06)] pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16 items-center px-1">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition-colors ${
              pathname === '/' ? 'text-slate-900' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span>الرئيسية</span>
          </Link>

          <Link
            to="/ads"
            onClick={() => setMobileMenuOpen(false)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition-colors ${
              isAdsRoute ? 'text-slate-900' : 'text-slate-500'
            }`}
          >
            <LayoutGrid className="w-5 h-5" />
            <span>الإعلانات</span>
          </Link>

          <Link
            to="/advertise"
            onClick={() => setMobileMenuOpen(false)}
            className="flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-extrabold text-slate-900"
          >
            <div className="w-9 h-9 -mt-3 rounded-2xl bg-slate-900 text-white flex items-center justify-center shadow-md">
              <PlusCircle className="w-5 h-5" />
            </div>
            <span>أعلن</span>
          </Link>

          <Link
            to="/offers"
            onClick={() => setMobileMenuOpen(false)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition-colors ${
              pathname === '/offers' ? 'text-slate-900' : 'text-slate-500'
            }`}
          >
            <Tag className="w-5 h-5" />
            <span>العروض</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className={`flex flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition-colors ${
              mobileMenuOpen ? 'text-slate-900' : 'text-slate-500'
            }`}
          >
            <Menu className="w-5 h-5" />
            <span>القائمة</span>
          </button>
        </div>
      </nav>

      <PublicPopupBanner />
      <DaleelAssistantWidget />
      <OfflineIndicator />
    </div>
  );
}

import React, { useState } from 'react';
import {
  LogIn,
  ArrowRight,
  UserCheck,
  LogOut,
  Mail,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { Link } from '../../lib/router.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { settings } = usePlatform();
  const {
    firebaseUser,
    adminUser,
    hasAdmins,
    canClaimInitialAdmin,
    loading,
    authError,
    signInWithGoogle,
    signInWithPassword,
    setupInitialAdminPassword,
    claimInitialAdmin,
    signOut,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupFullName, setSetupFullName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [fullName, setFullName] = useState(firebaseUser?.displayName || '');
  const [claiming, setClaiming] = useState(false);

  if (loading && !adminUser) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <SeoHead title="لوحة التحكم" />
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-slate-900 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">جاري التحقق من جلسة الإدارة...</p>
        </div>
      </div>
    );
  }

  if (adminUser) {
    return <>{children}</>;
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (!hasAdmins) {
        await setupInitialAdminPassword(email, password, setupFullName || undefined);
      } else {
        await signInWithPassword(email, password);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const loginLogo =
    settings.admin_login_logo ||
    settings.main_logo ||
    settings.mini_logo ||
    '/assets/aistudio/1796372444639_3f618798.png';
  const siteName = settings.site_name || 'منصة دليل | DALEEL';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <SeoHead title="دخول لوحة الإدارة" />
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-5 sm:p-8 space-y-6">
        <div className="text-center space-y-3">
          <img
            src={loginLogo}
            alt={siteName}
            className="w-16 h-16 rounded-2xl object-contain mx-auto"
            referrerPolicy="no-referrer"
          />

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              دخول لوحة الإدارة
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
              {siteName} — مخصصة لمدراء المنصة المصرّح لهم فقط.
            </p>
          </div>
        </div>

        {authError && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700 text-center">
            {authError}
          </div>
        )}

        {!firebaseUser ? (
          <div className="space-y-4">
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5 text-right">
              {!hasAdmins && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    الاسم الكامل للمدير
                  </label>
                  <input
                    type="text"
                    required
                    value={setupFullName}
                    onChange={(e) => setSetupFullName(e.target.value)}
                    placeholder="أدخل اسم المدير العام"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-base sm:text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  البريد الإلكتروني للإدارة
                </label>
                <div className="relative flex items-center">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 pointer-events-none" />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@example.com"
                    className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-base sm:text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  كلمة المرور
                </label>
                <div className="relative flex items-center">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 pointer-events-none" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-11 pr-10 pl-11 rounded-xl border border-slate-200 bg-[#F8FAFC] text-base sm:text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute left-1.5 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700"
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[46px] flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'جاري التحقق...'
                    : !hasAdmins
                    ? 'إنشاء حساب المدير والدخول'
                    : 'تسجيل الدخول'}
                </span>
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-1 border-t border-slate-200" />
              <span className="px-3 text-[11px] font-medium text-slate-400">أو</span>
              <div className="flex-1 border-t border-slate-200" />
            </div>

            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-800 font-bold text-xs sm:text-sm transition-colors"
            >
              <span>تسجيل الدخول بحساب Google</span>
            </button>
          </div>
        ) : canClaimInitialAdmin ? (
          <div className="space-y-4 text-right border-t border-slate-100 pt-5">
            <div className="rounded-xl bg-[#F1F5F9] border border-slate-200 p-3.5 text-xs text-slate-700 leading-relaxed">
              لم يتم تعيين مدير عام للمنصة بعد. يمكنك تفعيل الحساب الحالي (
              <span className="font-bold">{firebaseUser.email}</span>) كمدير أول للمنصة.
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                الاسم الكامل للمدير
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={firebaseUser.displayName || 'أدخل اسم المدير'}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={claiming}
              onClick={async () => {
                setClaiming(true);
                await claimInitialAdmin(fullName || firebaseUser.displayName || undefined);
                setClaiming(false);
              }}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
            >
              <UserCheck className="w-4 h-4" />
              <span>{claiming ? 'جاري التفعيل...' : 'تفعيل حساب المدير الأول'}</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center justify-center gap-1.5 py-2 text-xs text-slate-500 hover:text-red-600"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>تبديل الحساب</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4 border-t border-slate-100 pt-5 text-center">
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 leading-relaxed">
              الحساب المسجل (<span className="font-bold">{firebaseUser.email}</span>) غير مدرج في
              قائمة مدراء المنصة النشطين.
            </div>
            <button
              type="button"
              onClick={signOut}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-bold text-sm transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        )}

        <div className="pt-3 border-t border-slate-100 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة إلى الموقع العام</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

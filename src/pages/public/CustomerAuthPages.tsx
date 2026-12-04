import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Phone,
  MapPin,
  LogIn,
  UserPlus,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useCustomerAuth } from '../../context/CustomerAuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { Link, useRouter } from '../../lib/router.tsx';
import { customerFetch } from '../../lib/customerApi.ts';
import { SeoHead } from '../../components/common/SeoHead.tsx';

function getSafeRedirect(search: string, fallback = '/dashboard'): string {
  try {
    const params = new URLSearchParams(search);
    const target = params.get('redirect') || '';
    if (target.startsWith('/') && !target.startsWith('//') && !target.startsWith('/admin')) {
      return target;
    }
  } catch {
    // ignore
  }
  return fallback;
}

export function CustomerLoginPage() {
  const { login, customer } = useCustomerAuth();
  const { settings } = usePlatform();
  const { showToast } = useToast();
  const { navigate, search } = useRouter();
  const brandLogo =
    settings.main_logo || settings.mini_logo || '/assets/aistudio/1796372444639_3f618798.png';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectTo = getSafeRedirect(search, '/dashboard');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      showToast(`أهلاً بك يا ${user.fullName}`, 'success');
      navigate(redirectTo);
    } catch (err: any) {
      setErrorMsg(err?.message || 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
    } finally {
      setSubmitting(false);
    }
  };

  if (customer) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            أنت مسجل الدخول باسم {customer.fullName}
          </h1>
          <Link
            to="/dashboard"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white text-sm font-bold"
          >
            <span>الانتقال إلى لوحة المعلن</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-10 sm:py-14">
      <SeoHead
        title="تسجيل دخول العملاء"
        description="سجل الدخول إلى حساب المعلن في منصة دليل لإدارة باقاتك وإعلاناتك."
      />

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <img
            src={brandLogo}
            alt={settings.site_name || 'دليل | DALEEL'}
            className="w-16 h-16 rounded-2xl object-contain mx-auto mb-2 border border-slate-100 bg-white p-1"
            referrerPolicy="no-referrer"
          />
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            تسجيل دخول المعلنين
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            أدخل بريدك الإلكتروني وكلمة المرور للوصول إلى لوحة إدارة إعلاناتك وباقاتك.
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              البريد الإلكتروني *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                dir="ltr"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none text-left"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-bold text-slate-700">كلمة المرور *</label>
              <Link
                to="/forgot-password"
                className="text-xs font-bold text-slate-600 hover:text-slate-900 hover:underline"
              >
                نسيت كلمة المرور؟
              </Link>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 pr-10 pl-10 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700"
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            <span>{submitting ? 'جاري التحقق...' : 'دخول إلى الحساب'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center space-y-2 text-xs sm:text-sm text-slate-600">
          <div>
            ليس لديك حساب معلن بعد؟{' '}
            <Link to="/register" className="font-bold text-slate-900 hover:underline">
              إنشاء حساب جديد
            </Link>
          </div>
          <div>
            <Link to="/packages" className="text-xs font-bold text-slate-500 hover:text-slate-800">
              استعراض باقات الإعلانات
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CustomerRegisterPage() {
  const { register, customer } = useCustomerAuth();
  const { cities, settings } = usePlatform();
  const { showToast } = useToast();
  const { navigate, search } = useRouter();
  const brandLogo =
    settings.main_logo || settings.mini_logo || '/assets/aistudio/1796372444639_3f618798.png';

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const redirectTo = getSafeRedirect(search, '/dashboard');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password.length < 8) {
      setErrorMsg('كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('كلمة المرور وتأكيد كلمة المرور غير متطابقتين.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await register({
        fullName: fullName.trim(),
        phone: phone.trim(),
        whatsapp: whatsapp.trim() || undefined,
        city: city.trim() || undefined,
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
      });
      showToast(res.message || 'تم إنشاء حسابك بنجاح', 'success');
      navigate(redirectTo);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إنشاء الحساب، تأكد من البيانات المدخلة.');
    } finally {
      setSubmitting(false);
    }
  };

  if (customer) {
    return (
      <div className="max-w-md mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h1 className="font-display text-xl font-bold text-slate-900">
            أنت مسجل الدخول بالفعل
          </h1>
          <Link
            to="/dashboard"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 text-white text-sm font-bold"
          >
            <span>الانتقال إلى لوحة المعلن</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-10 sm:py-12">
      <SeoHead
        title="إنشاء حساب عميل جديد"
        description="سجل حسابك بالبريد الإلكتروني وكلمة المرور للاشتراك في الباقات وإدارة إعلاناتك في منصة دليل."
      />

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1.5 text-center">
          <img
            src={brandLogo}
            alt={settings.site_name || 'دليل | DALEEL'}
            className="w-16 h-16 rounded-2xl object-contain mx-auto mb-2 border border-slate-100 bg-white p-1"
            referrerPolicy="no-referrer"
          />
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            إنشاء حساب عميل جديد
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            أدخل بياناتك الأساسية لفتح حساب معلن بالبريد الإلكتروني وكلمة المرور.
          </p>
        </div>

        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs sm:text-sm text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              الاسم الكامل *
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="الاسم الثلاثي أو اسم الجهة"
                className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رقم الجوال *
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  required
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="77xxxxxxx"
                  className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رقم الواتساب (اختياري)
              </label>
              <input
                type="tel"
                dir="ltr"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="96777xxxxxxx"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                البريد الإلكتروني *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  dir="ltr"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                المدينة (اختياري)
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-11 pr-10 pl-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                >
                  <option value="">اختر المدينة</option>
                  {cities.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                كلمة المرور * (8 أحرف فأكثر)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full h-11 pr-10 pl-9 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                تأكيد كلمة المرور *
              </label>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            <span>{submitting ? 'جاري إنشاء الحساب...' : 'تسجيل الحساب والمتابعة'}</span>
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center text-xs sm:text-sm text-slate-600">
          لديك حساب مسجل بالفعل؟{' '}
          <Link to="/login" className="font-bold text-slate-900 hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}

export function CustomerForgotPasswordPage() {
  const { settings } = usePlatform();
  const { showToast } = useToast();
  const { navigate } = useRouter();
  const brandLogo =
    settings.main_logo || settings.mini_logo || '/assets/aistudio/1796372444639_3f618798.png';

  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await customerFetch<{ message: string }>('/api/customer/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      setInfoMsg(res.message);
      setStep('reset');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إرسال طلب الاستعادة');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (newPassword !== confirmPassword) {
      setErrorMsg('كلمة المرور الجديدة وتأكيدها غير متطابقتين.');
      return;
    }
    setLoading(true);
    try {
      const res = await customerFetch<{ message: string }>('/api/customer/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          code: code.trim(),
          newPassword,
          confirmNewPassword: confirmPassword,
        }),
      });
      showToast(res.message || 'تم تحديث كلمة المرور بنجاح', 'success');
      navigate('/login');
    } catch (err: any) {
      setErrorMsg(err?.message || 'رمز الاستعادة غير صحيح أو منتهي الصلاحية');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-10 sm:py-14">
      <SeoHead title="استعادة كلمة المرور" />

      <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-1.5">
          <img
            src={brandLogo}
            alt={settings.site_name || 'دليل | DALEEL'}
            className="w-16 h-16 rounded-2xl object-contain mx-auto mb-2 border border-slate-100 bg-white p-1"
            referrerPolicy="no-referrer"
          />
          <h1 className="font-display text-2xl font-extrabold text-slate-900">
            استعادة كلمة المرور
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {step === 'request'
              ? 'أدخل البريد الإلكتروني المسجل لطلب رمز استعادة كلمة المرور.'
              : 'أدخل رمز الاستعادة المكون من 6 أرقام وكلمة المرور الجديدة.'}
          </p>
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-[#F1F5F9]">
          <button
            type="button"
            onClick={() => setStep('request')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
              step === 'request' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            1. طلب رمز استعادة
          </button>
          <button
            type="button"
            onClick={() => setStep('reset')}
            className={`flex-1 py-2 rounded-lg text-xs font-bold transition-colors ${
              step === 'reset' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            2. تعيين كلمة مرور جديدة
          </button>
        </div>

        {infoMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-800 leading-relaxed">
            {infoMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestCode} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                البريد الإلكتروني *
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>إرسال طلب الاستعادة</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                البريد الإلكتروني *
              </label>
              <input
                type="email"
                required
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-left focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                رمز الاستعادة *
              </label>
              <input
                type="text"
                required
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456"
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm text-center font-mono tracking-widest focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                كلمة المرور الجديدة * (8 أحرف فأكثر)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                تأكيد كلمة المرور الجديدة *
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>تحديث كلمة المرور</span>
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-slate-100 text-center">
          <Link to="/login" className="text-xs font-bold text-slate-700 hover:underline">
            العودة إلى تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}

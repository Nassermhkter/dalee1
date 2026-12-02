import React from 'react';
import { ArrowRight, AlertTriangle } from 'lucide-react';
import { Link } from '../../lib/router.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';

export function NotFoundPage({
  isServerError = false,
  message,
}: {
  isServerError?: boolean;
  message?: string;
}) {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
      <SeoHead title={isServerError ? 'خطأ في الخادم' : 'الصفحة غير موجودة'} />
      <div className="w-16 h-16 rounded-2xl bg-[#F1F5F9] border border-slate-200 text-slate-900 flex items-center justify-center mx-auto">
        {isServerError ? (
          <AlertTriangle className="w-8 h-8 text-slate-700" />
        ) : (
          <span className="font-display text-2xl font-extrabold tabular-nums">404</span>
        )}
      </div>
      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
        {isServerError ? 'عذراً، حدث خطأ غير متوقع' : 'الصفحة المطلوبة غير موجودة'}
      </h1>
      <p className="text-sm text-slate-600 leading-relaxed">
        {message ||
          (isServerError
            ? 'نواجه مشكلة تقنية مؤقتة في الخادم. يرجى المحاولة مرة أخرى بعد قليل.'
            : 'تأكد من صحة الرابط أو تصفح الأقسام المتاحة في الصفحة الرئيسية لمنصة دليل.')}
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة للرئيسية</span>
        </Link>
        <Link
          to="/ads"
          className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-sm font-bold transition-colors"
        >
          تصفح الإعلانات
        </Link>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Target, Compass, CheckCircle2 } from 'lucide-react';
import { CmsPage } from '../../types/daleel.ts';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';
import { Link } from '../../lib/router.tsx';
import { parseJsonResponse, resolveApiUrl } from '../../lib/http.ts';

export function AboutPage() {
  const [page, setPage] = useState<CmsPage | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(resolveApiUrl('/api/public/pages/about'))
      .then((res) => (res.ok ? parseJsonResponse<any>(res).catch(() => null) : null))
      .then((json) => {
        if (active && json?.page) setPage(json.page);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12">
        <div className="h-72 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  const vision = page?.extraData?.vision as string | undefined;
  const mission = page?.extraData?.mission as string | undefined;
  const goals = Array.isArray(page?.extraData?.goals)
    ? (page!.extraData.goals as string[])
    : [];
  const extraInfo = page?.extraData?.extraInfo as string | undefined;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <SeoHead
        title={page?.title || 'من نحن'}
        description={page?.metaDescription || page?.content?.slice(0, 155)}
        image={page?.featuredImage}
      />

      <div className="space-y-4">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
          {page?.title || 'من نحن'}
        </h1>
        <p className="text-base sm:text-lg text-slate-600 leading-8 whitespace-pre-line">
          {page?.content}
        </p>
      </div>

      {page?.featuredImage && (
        <div className="aspect-[16/8] rounded-2xl overflow-hidden border border-slate-200 bg-[#F1F5F9]">
          <SafeImage
            src={page.featuredImage}
            alt={page.title}
            className="w-full h-full object-cover"
          />
        </div>
      )}

      {(vision || mission) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {vision && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center">
                <Target className="w-5 h-5" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">رؤيتنا</h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{vision}</p>
            </div>
          )}
          {mission && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-3">
              <div className="w-11 h-11 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center">
                <Compass className="w-5 h-5" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">رسالتنا</h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{mission}</p>
            </div>
          )}
        </div>
      )}

      {goals.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">أهداف المنصة</h2>
          <ul className="space-y-3">
            {goals.map((g, idx) => (
              <li key={idx} className="flex items-start gap-3 text-slate-700 text-sm sm:text-base">
                <CheckCircle2 className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {extraInfo && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line">
          {extraInfo}
        </div>
      )}

      <div className="bg-[#F1F5F9] border border-slate-200 text-slate-900 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-bold">هل لديك استفسار أو رغبة في الإعلان؟</h3>
          <p className="text-sm text-slate-600 mt-1">فريقنا يسعد بخدمتك واستقبال طلباتك.</p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/advertise"
            className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
          >
            أعلن معنا
          </Link>
          <Link
            to="/contact"
            className="px-5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-bold text-sm transition-colors"
          >
            تواصل معنا
          </Link>
        </div>
      </div>
    </div>
  );
}

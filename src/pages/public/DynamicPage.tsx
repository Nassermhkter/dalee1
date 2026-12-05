import React, { useEffect, useState } from 'react';
import { CmsPage } from '../../types/daleel.ts';
import { SafeImage } from '../../components/common/SafeImage.tsx';
import { SeoHead } from '../../components/common/SeoHead.tsx';
import { formatArabicDate } from '../../lib/format.ts';
import { NotFoundPage } from './NotFoundPage.tsx';
import { parseJsonResponse, resolveApiUrl } from '../../lib/http.ts';

export function DynamicPage({ slug }: { slug: string }) {
  const [page, setPage] = useState<CmsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    fetch(resolveApiUrl(`/api/public/pages/${encodeURIComponent(slug)}`))
      .then(async (res) => {
        if (res.status === 404) {
          if (active) setNotFound(true);
          return null;
        }
        const json = await parseJsonResponse<any>(res, 'تعذر تحميل الصفحة');
        return json?.page || null;
      })
      .then((p) => {
        if (active) setPage(p);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-12">
        <div className="h-64 bg-white rounded-2xl border border-slate-200 animate-pulse" />
      </div>
    );
  }

  if (notFound || !page) {
    return <NotFoundPage />;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-6">
      <SeoHead
        title={page.title}
        description={page.metaDescription || page.content.slice(0, 155)}
        image={page.featuredImage}
      />

      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            {page.title}
          </h1>
          {page.updatedAt && (
            <p className="text-xs text-slate-400 mt-2">
              آخر تحديث: {formatArabicDate(page.updatedAt)}
            </p>
          )}
        </div>

        {page.featuredImage && (
          <div className="aspect-[16/8] rounded-xl overflow-hidden border border-slate-100">
            <SafeImage
              src={page.featuredImage}
              alt={page.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="text-slate-700 leading-8 whitespace-pre-line text-sm sm:text-base">
          {page.content}
        </div>
      </div>
    </div>
  );
}

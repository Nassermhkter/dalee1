import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GripVertical,
  Image as ImageIcon,
  LayoutList,
  MonitorPlay,
  RotateCcw,
  Save,
  Sliders,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import { AD_TYPE_LABELS } from '../../lib/format.ts';
import {
  AdType,
  HomeSectionConfig,
  SocialLink,
  WhatsNewConfig,
} from '../../types/daleel.ts';
import {
  AdminPageHeader,
  CollapsibleSection,
  LoadingState,
  StickyActionBar,
} from '../../components/admin/ui/index.ts';
import { AdminHeroBackgroundView } from './AdminHeroBackgroundView.tsx';

const CANONICAL_DEFAULT_HOME_SECTIONS: HomeSectionConfig[] = [
  {
    key: 'hero',
    label: 'القسم الرئيسي والبحث',
    title: 'دليلك للإعلانات والفرص والخدمات',
    description: 'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد.',
    visible: true,
    order: 1,
  },
  {
    key: 'categories',
    label: 'التصنيفات السريعة',
    title: 'التصنيفات السريعة',
    description: 'تصفح الإعلانات والفرص حسب المجال والتخصص بسرعة وسهولة.',
    limit: 8,
    visible: true,
    order: 2,
  },
  {
    key: 'whats_new',
    label: 'أحدث الإعلانات',
    title: 'أحدث الإعلانات في دليل',
    description: 'آخر الإعلانات والفرص المضافة والمحدثة باستمرار.',
    limit: 6,
    visible: true,
    order: 3,
  },
  {
    key: 'featured',
    label: 'الإعلانات المميزة',
    title: 'إعلانات مميزة مختارة',
    description: 'إعلانات وعروض موثوقة تحظى بأولوية الظهور على المنصة.',
    limit: 6,
    visible: true,
    order: 4,
  },
  {
    key: 'offers',
    label: 'العروض والخصومات',
    title: 'العروض والخصومات الحصرية',
    description: 'تخفيضات وصفقات محدودة المدة من المتاجر ومقدمي الخدمات.',
    limit: 6,
    visible: true,
    order: 5,
  },
  {
    key: 'jobs',
    label: 'أحدث فرص العمل',
    title: 'أحدث فرص العمل والوظائف',
    description: 'فرص وظيفية جديدة في مختلف التخصصات والمدن.',
    limit: 4,
    visible: true,
    order: 6,
  },
  {
    key: 'real_estate_vehicles',
    label: 'العقارات والمركبات',
    title: 'أحدث العقارات والمركبات',
    description: 'عقارات سكنية وتجارية وسيارات ومركبات معتمدة للبيع والإيجار.',
    limit: 6,
    visible: true,
    order: 7,
  },
  {
    key: 'banners_hero',
    label: 'البنرات الترويجية الرئيسية',
    title: 'بنرات وعروض ترويجية',
    description: 'مساحات إعلانية مرئية وترويجية مختارة.',
    visible: true,
    order: 8,
  },
  {
    key: 'banners_between',
    label: 'البنرات الترويجية الإضافية',
    title: 'شركاء دليل',
    description: 'حملات ترويجية لشركاء المنصة.',
    visible: true,
    order: 9,
  },
  {
    key: 'cta',
    label: 'قسم أعلن معنا',
    title: 'أعلن مع منصة دليل',
    description: 'ارفع مبيعاتك ووصل إعلانك إلى آلاف الباحثين والمهتمين يومياً.',
    visible: true,
    order: 10,
  },
  {
    key: 'about_daleel',
    label: 'عن منصة دليل',
    title: 'عن منصة دليل | DALEEL',
    description: 'بوابة إعلانية عربية موثوقة تجمع الفرص والخدمات والمنتجات في مكان واحد.',
    visible: true,
    order: 11,
  },
  {
    key: 'banners_bottom',
    label: 'البنر الترويجي السفلي',
    title: 'إعلانات مختارة',
    description: 'مساحة ترويجية ختامية في الصفحة الرئيسية.',
    visible: true,
    order: 12,
  },
  {
    key: 'stores',
    label: 'دليل المتاجر والشركات',
    title: 'متاجر وشركات موثوقة',
    description: 'أبرز المتاجر والشركات المسجلة على المنصة.',
    limit: 4,
    visible: false,
    order: 13,
  },
  {
    key: 'products_services',
    label: 'المنتجات والخدمات',
    title: 'المنتجات والخدمات',
    description: 'منتجات وخدمات متنوعة تلبي احتياجاتك اليومية.',
    limit: 6,
    visible: false,
    order: 14,
  },
  {
    key: 'stats',
    label: 'أرقام المنصة',
    title: 'دليل بالأرقام',
    description: 'إحصائيات حية عن الإعلانات والفرص النشطة في المنصة.',
    visible: false,
    order: 15,
  },
];

const LIMIT_SUPPORTED_KEYS = new Set([
  'categories',
  'whats_new',
  'featured',
  'offers',
  'jobs',
  'real_estate_vehicles',
  'stores',
  'products_services',
]);

export function AdminHomepageView({ onNavigateTab }: { onNavigateTab?: (tab: string) => void }) {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<'sections' | 'hero_bg' | 'content'>('sections');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const [homeSections, setHomeSections] = useState<HomeSectionConfig[]>(
    CANONICAL_DEFAULT_HOME_SECTIONS
  );
  const [heroTitle, setHeroTitle] = useState('');
  const [heroSubtitle, setHeroSubtitle] = useState('');
  const [heroTextAlign, setHeroTextAlign] = useState<'right' | 'center' | 'left'>('center');
  const [ctaTitle, setCtaTitle] = useState('');
  const [ctaSubtitle, setCtaSubtitle] = useState('');
  const [whatsNew, setWhatsNew] = useState<WhatsNewConfig>({
    visible: true,
    limit: 6,
    types: ['job', 'product', 'store', 'real_estate', 'service', 'general'],
    sortBy: 'newest',
  });
  const [savedSnapshot, setSavedSnapshot] = useState('');

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        homeSections,
        heroTitle,
        heroSubtitle,
        heroTextAlign,
        ctaTitle,
        ctaSubtitle,
        whatsNew,
      }),
    [homeSections, heroTitle, heroSubtitle, heroTextAlign, ctaTitle, ctaSubtitle, whatsNew]
  );

  const isDirty = Boolean(savedSnapshot) && currentSnapshot !== savedSnapshot;
  useUnsavedChangesWarning(isDirty);

  useEffect(() => {
    let active = true;
    adminFetch<{ settings: Record<string, string>; socialLinks: SocialLink[] }>(
      '/api/admin/settings',
      getFreshToken
    )
      .then((res) => {
        if (!active) return;
        const s = res.settings || {};
        const initHeroTitle = s.hero_title || 'دليلك للإعلانات والفرص والخدمات';
        const initHeroSubtitle =
          s.hero_subtitle ||
          'اكتشف أحدث الوظائف، العقارات، المنتجات، المتاجر، والخدمات الموثوقة في مكان واحد بواجهة عربية سريعة ومحدثة باستمرار.';
        const align = s.hero_text_align;
        const initAlign: 'right' | 'center' | 'left' =
          align === 'right' || align === 'left' ? align : 'center';
        const initCtaTitle =
          s.advertise_cta_title || 'هل لديك منتج، وظيفة، متجر أو عقار وتريد نشره؟';
        const initCtaSubtitle =
          s.advertise_cta_subtitle ||
          'انضم إلى المعلنين على منصة دليل. يراجع فريقنا طلبك ويجهز إعلانك بأعلى جودة للظهور أمام آلاف الزوار.';

        let initSections = CANONICAL_DEFAULT_HOME_SECTIONS;
        try {
          const parsedSec = JSON.parse(s.home_sections || '[]');
          if (Array.isArray(parsedSec) && parsedSec.length > 0) {
            initSections = [...parsedSec].sort((a, b) => a.order - b.order);
          }
        } catch {
          // keep default
        }

        let initWhatsNew: WhatsNewConfig = {
          visible: true,
          limit: 6,
          types: ['job', 'product', 'store', 'real_estate', 'service', 'general'],
          sortBy: 'newest',
        };
        try {
          const parsedWN = JSON.parse(s.whats_new_config || '{}');
          if (parsedWN && typeof parsedWN === 'object') {
            initWhatsNew = { ...initWhatsNew, ...parsedWN };
          }
        } catch {
          // keep default
        }

        setHeroTitle(initHeroTitle);
        setHeroSubtitle(initHeroSubtitle);
        setHeroTextAlign(initAlign);
        setCtaTitle(initCtaTitle);
        setCtaSubtitle(initCtaSubtitle);
        setHomeSections(initSections);
        setWhatsNew(initWhatsNew);
        setSavedSnapshot(
          JSON.stringify({
            homeSections: initSections,
            heroTitle: initHeroTitle,
            heroSubtitle: initHeroSubtitle,
            heroTextAlign: initAlign,
            ctaTitle: initCtaTitle,
            ctaSubtitle: initCtaSubtitle,
            whatsNew: initWhatsNew,
          })
        );
      })
      .catch((err) => showToast(err?.message || 'تعذر جلب إعدادات الرئيسية', 'error'))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [getFreshToken, showToast]);

  const moveSection = (index: number, dir: -1 | 1) => {
    const next = [...homeSections];
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= next.length) return;
    const temp = next[index];
    next[index] = next[targetIdx];
    next[targetIdx] = temp;
    setHomeSections(next.map((item, idx) => ({ ...item, order: idx + 1 })));
  };

  const reorderSection = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0) return;
    const next = [...homeSections];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setHomeSections(next.map((item, idx) => ({ ...item, order: idx + 1 })));
  };

  const handleRestoreDefaults = () => {
    setHomeSections(CANONICAL_DEFAULT_HOME_SECTIONS.map((s) => ({ ...s })));
    showToast('تمت استعادة الترتيب الافتراضي للأقسام — اضغط حفظ لتثبيت التعديلات', 'info');
  };

  const toggleWhatsNewType = (type: AdType) => {
    setWhatsNew((prev) => {
      const exists = prev.types.includes(type);
      const nextTypes = exists ? prev.types.filter((t) => t !== type) : [...prev.types, type];
      return { ...prev, types: nextTypes };
    });
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSaving(true);
    try {
      const latest = await adminFetch<{ settings: Record<string, string>; socialLinks: SocialLink[] }>(
        '/api/admin/settings',
        getFreshToken
      );
      const whatsNewSection = homeSections.find((s) => s.key === 'whats_new');
      const syncedWhatsNew: WhatsNewConfig = {
        ...whatsNew,
        limit: whatsNewSection?.limit ? Math.max(1, Number(whatsNewSection.limit)) : whatsNew.limit,
        visible: whatsNewSection ? whatsNewSection.visible : whatsNew.visible,
      };

      const normalizedSections = homeSections.map((sec, idx) => ({
        ...sec,
        order: idx + 1,
      }));

      const mergedSettings: Record<string, string> = {
        ...(latest.settings || {}),
        hero_title: heroTitle,
        hero_subtitle: heroSubtitle,
        hero_text_align: heroTextAlign,
        advertise_cta_title: ctaTitle,
        advertise_cta_subtitle: ctaSubtitle,
        home_sections: JSON.stringify(normalizedSections),
        whats_new_config: JSON.stringify(syncedWhatsNew),
      };

      await adminFetch('/api/admin/settings', getFreshToken, {
        method: 'PUT',
        body: JSON.stringify({
          settings: mergedSettings,
          socialLinks: latest.socialLinks || [],
        }),
      });
      setHomeSections(normalizedSections);
      setWhatsNew(syncedWhatsNew);
      setSavedSnapshot(
        JSON.stringify({
          homeSections: normalizedSections,
          heroTitle,
          heroSubtitle,
          heroTextAlign,
          ctaTitle,
          ctaSubtitle,
          whatsNew: syncedWhatsNew,
        })
      );
      await refreshBootstrap();
      showToast('تم حفظ إعدادات الصفحة الرئيسية ونشرها بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ إعدادات الصفحة الرئيسية', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="إدارة الصفحة الرئيسية"
        description="التحكم بترتيب وإظهار وعناوين ووصف أقسام الرئيسية، السحب والإفلات للترتيب، خلفية الواجهة، ونصوص البحث."
        actions={
          <>
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 text-xs font-bold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>معاينة الرئيسية</span>
            </a>
            {subTab !== 'hero_bg' && (
              <button
                type="button"
                disabled={saving || loading}
                onClick={() => handleSave()}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
              </button>
            )}
          </>
        }
      />

      {/* Sub-navigation Tabs */}
      <div
        role="tablist"
        aria-label="أقسام إدارة الصفحة الرئيسية"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'sections'}
          onClick={() => setSubTab('sections')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
            subTab === 'sections'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <LayoutList className="w-4 h-4" />
          <span>أقسام الرئيسية والترتيب والعناوين</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'hero_bg'}
          onClick={() => setSubTab('hero_bg')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
            subTab === 'hero_bg'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <MonitorPlay className="w-4 h-4" />
          <span>إدارة خلفية الواجهة الرئيسية</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'content'}
          onClick={() => setSubTab('content')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
            subTab === 'content'
              ? 'bg-slate-900 text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>النصوص والمحاذاة وقسم الجديد</span>
        </button>
      </div>

      {subTab === 'hero_bg' ? (
        <AdminHeroBackgroundView />
      ) : loading ? (
        <LoadingState rows={5} />
      ) : subTab === 'sections' ? (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                ترتيب وإظهار وتخصيص أقسام الصفحة الرئيسية
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                اسحب البطاقة أو استخدم أسهم الأعلى والأسفل لإعادة الترتيب، واضغط على القسم لتعديل عنوانه ووصفه.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRestoreDefaults}
              className="inline-flex items-center justify-center gap-1.5 px-4 min-h-[44px] rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-slate-800 text-xs font-bold shrink-0 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الترتيب الافتراضي</span>
            </button>
          </div>

          <div className="space-y-3">
            {homeSections.map((sec, idx) => {
              const supportsLimit = LIMIT_SUPPORTED_KEYS.has(sec.key);
              const isDraggedOver = dragOverIndex === idx && dragIndex !== idx;
              return (
                <div
                  key={sec.key}
                  draggable
                  onDragStart={(e) => {
                    setDragIndex(idx);
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === idx) setDragOverIndex(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (dragIndex !== null) {
                      reorderSection(dragIndex, idx);
                    }
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`transition-all ${
                    isDraggedOver ? 'ring-2 ring-slate-900 rounded-2xl' : ''
                  } ${dragIndex === idx ? 'opacity-60' : ''}`}
                >
                  <CollapsibleSection
                    title={sec.label}
                    subtitle={sec.title}
                    defaultOpen={idx === 0}
                    badge={
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-900 text-white text-[11px] font-bold tabular-nums shrink-0">
                        {idx + 1}
                      </span>
                    }
                    headerRight={
                      <div className="flex items-center gap-1 sm:gap-1.5">
                        <span
                          className="hidden sm:inline-flex w-8 h-9 items-center justify-center text-slate-400 cursor-grab active:cursor-grabbing"
                          title="اسحب لإعادة الترتيب"
                        >
                          <GripVertical className="w-4 h-4" />
                        </span>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, -1)}
                          disabled={idx === 0}
                          className="min-w-[36px] min-h-[36px] rounded-lg bg-[#F8FAFC] border border-slate-200 disabled:opacity-40 flex items-center justify-center hover:bg-slate-100"
                          aria-label={`تحريك ${sec.label} لأعلى`}
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveSection(idx, 1)}
                          disabled={idx === homeSections.length - 1}
                          className="min-w-[36px] min-h-[36px] rounded-lg bg-[#F8FAFC] border border-slate-200 disabled:opacity-40 flex items-center justify-center hover:bg-slate-100"
                          aria-label={`تحريك ${sec.label} لأسفل`}
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = [...homeSections];
                            next[idx] = { ...next[idx], visible: !next[idx].visible };
                            setHomeSections(next);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-lg border text-[11px] font-bold transition-colors ${
                            sec.visible
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                          aria-label={sec.visible ? `إخفاء ${sec.label}` : `إظهار ${sec.label}`}
                        >
                          {sec.visible ? (
                            <Eye className="w-3.5 h-3.5" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5" />
                          )}
                          <span className="hidden sm:inline">{sec.visible ? 'ظاهر' : 'مخفي'}</span>
                        </button>
                      </div>
                    }
                  >
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                      <div className={supportsLimit ? 'md:col-span-4' : 'md:col-span-5'}>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          عنوان القسم
                        </label>
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) => {
                            const next = [...homeSections];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setHomeSections(next);
                          }}
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                        />
                      </div>

                      <div className={supportsLimit ? 'md:col-span-6' : 'md:col-span-7'}>
                        <label className="block text-xs font-bold text-slate-700 mb-1">
                          وصف القسم (يظهر أسفل العنوان)
                        </label>
                        <input
                          type="text"
                          value={sec.description || ''}
                          onChange={(e) => {
                            const next = [...homeSections];
                            next[idx] = { ...next[idx], description: e.target.value };
                            setHomeSections(next);
                          }}
                          placeholder="وصف مختصر يوضح محتوى هذا القسم..."
                          className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm"
                        />
                      </div>

                      {supportsLimit && (
                        <div className="md:col-span-2">
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            عدد العناصر
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={24}
                            value={sec.limit ?? 6}
                            onChange={(e) => {
                              const val = Math.max(1, Math.min(24, Number(e.target.value) || 6));
                              const next = [...homeSections];
                              next[idx] = { ...next[idx], limit: val };
                              setHomeSections(next);
                              if (sec.key === 'whats_new') {
                                setWhatsNew((p) => ({ ...p, limit: val }));
                              }
                            }}
                            className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm tabular-nums"
                          />
                        </div>
                      )}
                    </div>
                  </CollapsibleSection>
                </div>
              );
            })}
          </div>

          <StickyActionBar
            visible={isDirty}
            aboveBottomNav
            statusText="لديك تعديلات غير محفوظة في أقسام الرئيسية"
          >
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
            </button>
          </StickyActionBar>
        </form>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <CollapsibleSection
            title="نصوص الواجهة الرئيسية وقسم أعلن معنا"
            subtitle="تعديل العنوان والوصف الرئيسي ومحاذاتهما في الواجهة."
            defaultOpen
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  العنوان الرئيسي (Hero Title)
                </label>
                <input
                  type="text"
                  value={heroTitle}
                  onChange={(e) => setHeroTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  محاذاة نص الواجهة الرئيسية
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
                  {[
                    { val: 'right' as const, label: 'إلى اليمين' },
                    { val: 'center' as const, label: 'في الوسط' },
                    { val: 'left' as const, label: 'إلى اليسار' },
                  ].map((opt) => (
                    <button
                      key={opt.val}
                      type="button"
                      onClick={() => setHeroTextAlign(opt.val)}
                      className={`min-h-[38px] px-2 rounded-lg text-xs font-bold transition-colors ${
                        heroTextAlign === opt.val
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                النص التوضيحي الرئيسي (Hero Subtitle)
              </label>
              <textarea
                rows={2}
                value={heroSubtitle}
                onChange={(e) => setHeroSubtitle(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  عنوان قسم أعلن معنا (CTA)
                </label>
                <input
                  type="text"
                  value={ctaTitle}
                  onChange={(e) => setCtaTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  وصف قسم أعلن معنا (CTA)
                </label>
                <input
                  type="text"
                  value={ctaSubtitle}
                  onChange={(e) => setCtaSubtitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection
            title="إعدادات قسم أحدث الإعلانات"
            subtitle="تحديد أنواع الإعلانات الظاهرة وترتيبها."
            defaultOpen
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex items-center">
                <label className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={whatsNew.visible}
                    onChange={(e) => setWhatsNew((p) => ({ ...p, visible: e.target.checked }))}
                  />
                  <span>إظهار قسم أحدث الإعلانات</span>
                </label>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عدد الإعلانات</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={whatsNew.limit}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(24, Number(e.target.value) || 6));
                    setWhatsNew((p) => ({ ...p, limit: val }));
                    setHomeSections((prev) =>
                      prev.map((sec) => (sec.key === 'whats_new' ? { ...sec, limit: val } : sec))
                    );
                  }}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ترتيب العناصر</label>
                <select
                  value={whatsNew.sortBy}
                  onChange={(e) =>
                    setWhatsNew((p) => ({
                      ...p,
                      sortBy: e.target.value as 'newest' | 'most_viewed' | 'featured_first',
                    }))
                  }
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                >
                  <option value="newest">الأحدث إضافة</option>
                  <option value="featured_first">المميزة أولاً</option>
                  <option value="most_viewed">الأكثر مشاهدة</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-2">
                أنواع الإعلانات الظاهرة في القسم:
              </label>
              <div className="flex flex-wrap gap-3">
                {(Object.entries(AD_TYPE_LABELS) as Array<[AdType, string]>).map(([k, lbl]) => (
                  <label
                    key={k}
                    className="inline-flex items-center gap-2 text-xs font-bold bg-[#F8FAFC] border border-slate-200 px-3 min-h-[40px] rounded-xl cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={whatsNew.types.includes(k)}
                      onChange={() => toggleWhatsNewType(k)}
                    />
                    <span>{lbl}</span>
                  </label>
                ))}
              </div>
            </div>
          </CollapsibleSection>

          {onNavigateTab && (
            <section className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 flex flex-col justify-between gap-3">
                <div className="text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-900 block mb-1">البنرات الترويجية في الرئيسية:</strong>
                  لتعديل أو إضافة بنرات أسفل Hero أو بين الأقسام أو أسفل الصفحة الرئيسية.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('banners')}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-900 text-xs font-bold self-start"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>إدارة البنرات والنوافذ المنبثقة</span>
                </button>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-4 flex flex-col justify-between gap-3">
                <div className="text-xs text-slate-600 leading-relaxed">
                  <strong className="text-slate-900 block mb-1">محتوى قسم «عن دليل»:</strong>
                  يُحدّث تلقائياً من صفحة «من نحن (/about)» في إدارة الصفحات الديناميكية.
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('pages')}
                  className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-900 text-xs font-bold self-start"
                >
                  <FileText className="w-4 h-4" />
                  <span>تعديل صفحة عن دليل</span>
                </button>
              </div>
            </section>
          )}

          <StickyActionBar
            visible={isDirty}
            aboveBottomNav
            statusText="لديك تعديلات غير محفوظة في نصوص الرئيسية"
          >
            <button
              type="submit"
              disabled={saving}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
            </button>
          </StickyActionBar>
        </form>
      )}
    </div>
  );
}

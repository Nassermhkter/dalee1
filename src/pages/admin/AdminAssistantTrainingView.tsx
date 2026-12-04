import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bot,
  BookOpen,
  Settings2,
  FlaskConical,
  Plus,
  Edit3,
  Trash2,
  Save,
  Send,
  Loader2,
  CheckCircle2,
  XCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import {
  AiAssistantAdminConfig,
  AiRecommendedAd,
  AiTrainingCategory,
  AiTrainingEntry,
} from '../../types/daleel.ts';
import {
  AdminPageHeader,
  EmptyState,
  LoadingState,
  StickyActionBar,
} from '../../components/admin/ui/index.ts';

const TRAINING_CATEGORY_LABELS: Record<AiTrainingCategory, string> = {
  general: 'عام وتوجيه سلوكي',
  jobs: 'الوظائف والتوظيف',
  real_estate: 'العقارات',
  stores: 'المتاجر والشركات',
  products: 'المنتجات',
  services: 'الخدمات',
  faq: 'الأسئلة الشائعة',
  policy: 'السياسات والنشر',
};

const EMPTY_FORM: {
  title: string;
  category: AiTrainingCategory;
  questionPattern: string;
  answerGuidance: string;
  priority: number;
  isActive: boolean;
} = {
  title: '',
  category: 'general',
  questionPattern: '',
  answerGuidance: '',
  priority: 50,
  isActive: true,
};

export function AdminAssistantTrainingView() {
  const { getFreshToken } = useAuth();
  const { showToast, confirm } = useToast();
  const { refreshBootstrap } = usePlatform();

  const [subTab, setSubTab] = useState<'knowledge' | 'config' | 'sandbox'>('knowledge');
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<AiTrainingEntry[]>([]);
  const [config, setConfig] = useState<AiAssistantAdminConfig>({
    enabled: true,
    name: 'دليل',
    welcomeMessage: '',
    systemPrompt: '',
    strictPlatformOnly: true,
    suggestedQuestions: [],
  });
  const [savedConfigSnapshot, setSavedConfigSnapshot] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [initialFormSnapshot, setInitialFormSnapshot] = useState('');
  const [savingEntry, setSavingEntry] = useState(false);
  const [filterCat, setFilterCat] = useState<string>('all');

  const [savingConfig, setSavingConfig] = useState(false);
  const [newSuggestion, setNewSuggestion] = useState('');

  const [testPrompt, setTestPrompt] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    reply: string;
    recommendedAds: AiRecommendedAd[];
    followUpSuggestions: string[];
    stats: {
      searchedAdsCount: number;
      latestAdsCount: number;
      offersCount: number;
      trainingRulesUsed: number;
    };
  } | null>(null);

  const isConfigDirty =
    Boolean(savedConfigSnapshot) && JSON.stringify(config) !== savedConfigSnapshot;
  const isEntryDirty =
    showForm && Boolean(initialFormSnapshot) && JSON.stringify(form) !== initialFormSnapshot;

  const { confirmDiscardIfDirty } = useUnsavedChangesWarning(isConfigDirty || isEntryDirty);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch<{
        config: AiAssistantAdminConfig;
        entries: AiTrainingEntry[];
      }>('/api/admin/assistant', getFreshToken);
      setConfig(data.config);
      setSavedConfigSnapshot(JSON.stringify(data.config));
      setEntries(data.entries || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل بيانات تدريب المساعد', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setInitialFormSnapshot(JSON.stringify(EMPTY_FORM));
    setShowForm(true);
  };

  const openEditForm = (item: AiTrainingEntry) => {
    const nextForm = {
      title: item.title,
      category: item.category,
      questionPattern: item.questionPattern || '',
      answerGuidance: item.answerGuidance,
      priority: item.priority,
      isActive: item.isActive,
    };
    setEditingId(item.id);
    setForm(nextForm);
    setInitialFormSnapshot(JSON.stringify(nextForm));
    setShowForm(true);
  };

  const closeEntryModal = async () => {
    if (isEntryDirty) {
      const ok = await confirmDiscardIfDirty('لديك تعديلات غير محفوظة في قاعدة التدريب. هل تريد الإغلاق؟');
      if (!ok) return;
    }
    setShowForm(false);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEntry(true);
    try {
      if (editingId) {
        await adminFetch(`/api/admin/assistant/training/${editingId}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(form),
        });
        showToast('تم تحديث قاعدة التدريب بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/assistant/training', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(form),
        });
        showToast('تمت إضافة قاعدة التدريب للمساعد دليل', 'success');
      }
      setShowForm(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadData();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ قاعدة التدريب', 'error');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleToggleEntry = async (item: AiTrainingEntry) => {
    try {
      await adminFetch(`/api/admin/assistant/training/${item.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      setEntries((prev) =>
        prev.map((e) => (e.id === item.id ? { ...e, isActive: !item.isActive } : e))
      );
      showToast(item.isActive ? 'تم تعطيل القاعدة مؤقتاً' : 'تم تفعيل القاعدة بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث الحالة', 'error');
    }
  };

  const handleDeleteEntry = async (item: AiTrainingEntry) => {
    const ok = await confirm({
      title: 'حذف قاعدة التدريب',
      message: `هل تريد حذف قاعدة «${item.title}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/assistant/training/${item.id}`, getFreshToken, {
        method: 'DELETE',
      });
      setEntries((prev) => prev.filter((e) => e.id !== item.id));
      showToast('تم حذف قاعدة التدريب', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف القاعدة', 'error');
    }
  };

  const handleSaveConfig = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setSavingConfig(true);
    try {
      const res = await adminFetch<{ config: AiAssistantAdminConfig; message: string }>(
        '/api/admin/assistant/config',
        getFreshToken,
        {
          method: 'PUT',
          body: JSON.stringify(config),
        }
      );
      setConfig(res.config);
      setSavedConfigSnapshot(JSON.stringify(res.config));
      await refreshBootstrap();
      showToast(res.message || 'تم حفظ إعدادات وتدريب المساعد بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإعدادات', 'error');
    } finally {
      setSavingConfig(false);
    }
  };

  const addSuggestion = () => {
    const val = newSuggestion.trim();
    if (!val) return;
    if (config.suggestedQuestions.length >= 8) {
      showToast('الحد الأقصى 8 أسئلة مقترحة', 'info');
      return;
    }
    if (!config.suggestedQuestions.includes(val)) {
      setConfig((prev) => ({
        ...prev,
        suggestedQuestions: [...prev.suggestedQuestions, val],
      }));
    }
    setNewSuggestion('');
  };

  const removeSuggestion = (q: string) => {
    setConfig((prev) => ({
      ...prev,
      suggestedQuestions: prev.suggestedQuestions.filter((item) => item !== q),
    }));
  };

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = testPrompt.trim();
    if (!q || testing) return;
    setTesting(true);
    try {
      const res = await adminFetch<typeof testResult>('/api/admin/assistant/test', getFreshToken, {
        method: 'POST',
        body: JSON.stringify({ message: q }),
      });
      setTestResult(res);
    } catch (err: any) {
      showToast(err?.message || 'فشل اختبار المساعد', 'error');
    } finally {
      setTesting(false);
    }
  };

  const filteredEntries = useMemo(
    () => (filterCat === 'all' ? entries : entries.filter((item) => item.category === filterCat)),
    [entries, filterCat]
  );

  if (loading) {
    return <LoadingState rows={5} />;
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <AdminPageHeader
        title="تدريب وإدارة المساعد الذكي (دليل)"
        description="درّب المساعد دليل بقواعد معرفة وتوجيهات مخصصة ليجيب العملاء ويلخص الجديد والوظائف من بيانات المنصة فقط."
        meta={
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold ${
              config.enabled
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {config.enabled ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                مفعّل للزوار
              </>
            ) : (
              <>
                <XCircle className="w-3.5 h-3.5" />
                متوقف للزوار
              </>
            )}
          </span>
        }
      />

      {/* Sub Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setSubTab('knowledge')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'knowledge'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>قاعدة المعرفة ({entries.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('config')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'config'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Settings2 className="w-4 h-4 shrink-0" />
          <span>التعليمات والشخصية</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('sandbox')}
          className={`inline-flex items-center gap-2 px-4 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'sandbox'
              ? 'bg-slate-900 text-white'
              : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          <FlaskConical className="w-4 h-4 shrink-0" />
          <span>اختبار المساعد</span>
        </button>
      </div>

      {/* TAB 1: Knowledge Base Entries */}
      {subTab === 'knowledge' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <select
              value={filterCat}
              onChange={(e) => setFilterCat(e.target.value)}
              aria-label="تصفية حسب التصنيف"
              className="w-full sm:w-auto h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm sm:text-xs font-semibold text-slate-800"
            >
              <option value="all">جميع التصنيفات التدريبية</option>
              {Object.entries(TRAINING_CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={openCreateForm}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة قاعدة تدريب جديدة</span>
            </button>
          </div>

          {filteredEntries.length === 0 ? (
            <EmptyState
              icon={Bot}
              title="لا توجد قواعد تدريب في هذا التصنيف حالياً"
              description="أضف قاعدة تدريب جديدة لتوجيه المساعد دليل حول طريقة الإجابة عن استفسارات العملاء."
              action={
                <button
                  type="button"
                  onClick={openCreateForm}
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة قاعدة تدريب</span>
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEntries.map((item) => (
                <div
                  key={item.id}
                  className={`bg-white rounded-2xl border p-5 space-y-3 transition-opacity ${
                    item.isActive ? 'border-slate-200' : 'border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#F1F5F9] text-slate-700 text-[11px] font-bold">
                          {TRAINING_CATEGORY_LABELS[item.category] || item.category}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          الأولوية: {item.priority}
                        </span>
                      </div>
                      <h3 className="font-display text-sm font-extrabold text-slate-900">
                        {item.title}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleEntry(item)}
                        title={item.isActive ? 'إيقاف مؤقت' : 'تفعيل'}
                        className={`px-3 min-h-[40px] rounded-xl text-xs font-bold ${
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.isActive ? 'نشط' : 'متوقف'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        title="تعديل"
                        aria-label={`تعديل ${item.title}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(item)}
                        title="حذف"
                        aria-label={`حذف ${item.title}`}
                        className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {item.questionPattern && (
                    <div className="text-xs text-slate-500 bg-[#F8FAFC] border border-slate-100 rounded-xl px-3 py-2">
                      <span className="font-bold text-slate-700">أسئلة مشابهة: </span>
                      {item.questionPattern}
                    </div>
                  )}

                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {item.answerGuidance}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: System Prompt & General Configuration */}
      {subTab === 'config' && (
        <form
          onSubmit={handleSaveConfig}
          className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h3 className="font-display text-base font-bold text-slate-900">
                الإعدادات العامة والتوجيه الأساسي للمساعد دليل
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                تحكم في أسلوب التحدث والرسالة الترحيبية وقواعد الالتزام الصارم ببيانات المنصة.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer bg-[#F8FAFC] px-3.5 min-h-[44px] rounded-xl border border-slate-200">
              <input
                type="checkbox"
                checked={config.enabled}
                onChange={(e) => setConfig((c) => ({ ...c, enabled: e.target.checked }))}
                className="w-4 h-4 rounded accent-slate-900"
              />
              <span>تفعيل المساعد للزوار</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">اسم المساعد</label>
              <input
                type="text"
                required
                value={config.name}
                onChange={(e) => setConfig((c) => ({ ...c, name: e.target.value }))}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
              />
            </div>

            <div className="flex items-end">
              <label className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 bg-[#F8FAFC] flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.strictPlatformOnly}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, strictPlatformOnly: e.target.checked }))
                  }
                  className="w-4 h-4 rounded accent-slate-900"
                />
                <span>وضع المنصة فقط (منع أي إعلانات أو معلومات من خارج المنصة)</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              رسالة الترحيب التي تظهر للعملاء عند فتح المساعد
            </label>
            <textarea
              required
              rows={2}
              value={config.welcomeMessage}
              onChange={(e) => setConfig((c) => ({ ...c, welcomeMessage: e.target.value }))}
              className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              التوجيهات التدريبية الأساسية (System Instructions)
            </label>
            <textarea
              required
              rows={5}
              value={config.systemPrompt}
              onChange={(e) => setConfig((c) => ({ ...c, systemPrompt: e.target.value }))}
              className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm leading-relaxed focus:outline-none focus:border-slate-900"
            />
          </div>

          {/* Suggested Questions */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <label className="block text-xs font-bold text-slate-700">
              الأزرار السريعة المقترحة للعملاء (بحد أقصى 8)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSuggestion}
                onChange={(e) => setNewSuggestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSuggestion();
                  }
                }}
                placeholder="أضف سؤالاً سريعاً مثل: ما الوظائف المتاحة في عدن؟"
                className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={addSuggestion}
                className="px-4 h-11 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-slate-800 text-xs font-bold"
              >
                إضافة
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {config.suggestedQuestions.map((sq) => (
                <span
                  key={sq}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-semibold text-slate-800"
                >
                  <span>{sq}</span>
                  <button
                    type="button"
                    onClick={() => removeSuggestion(sq)}
                    className="text-slate-400 hover:text-red-600 min-w-[24px] min-h-[24px] flex items-center justify-center"
                    aria-label="حذف السؤال"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <StickyActionBar
            visible={isConfigDirty}
            aboveBottomNav
            statusText="لديك تعديلات غير محفوظة في إعدادات المساعد"
          >
            <button
              type="submit"
              disabled={savingConfig}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'جاري الحفظ...' : 'حفظ إعدادات وتدريب المساعد'}</span>
            </button>
          </StickyActionBar>
        </form>
      )}

      {/* TAB 3: Admin Sandbox Test */}
      {subTab === 'sandbox' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              مختبر اختبار تدريب المساعد دليل
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              جرّب طرح أسئلة كعميل للتأكد من التزام المساعد دليل ببيانات المنصة والقواعد التدريبية التي أضفتها.
            </p>
          </div>

          <form onSubmit={handleRunTest} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={testPrompt}
              onChange={(e) => setTestPrompt(e.target.value)}
              placeholder="اكتب سؤالاً للتجربة مثل: لخص لي الجديد اليوم، أو ما تفاصيل الوظيفة المتاحة؟"
              className="flex-1 h-11 px-4 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
            />
            <button
              type="submit"
              disabled={testing || !testPrompt.trim()}
              className="inline-flex items-center justify-center gap-2 px-5 h-11 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60 shrink-0"
            >
              {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{testing ? 'جاري الاختبار...' : 'اختبار الرد'}</span>
            </button>
          </form>

          {testResult && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-slate-500">إعلانات مطابقة للبحث</div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {testResult.stats.searchedAdsCount}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-slate-500">أحدث الإعلانات</div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {testResult.stats.latestAdsCount}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-slate-500">العروض النشطة</div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {testResult.stats.offersCount}
                  </div>
                </div>
                <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3 text-center">
                  <div className="text-[11px] text-slate-500">قواعد التدريب المطبّقة</div>
                  <div className="text-lg font-extrabold text-slate-900 tabular-nums">
                    {testResult.stats.trainingRulesUsed}
                  </div>
                </div>
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>رد المساعد {config.name}:</span>
                </div>
                <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {testResult.reply.split(/(\*\*[^*]+\*\*)/g).map((part, idx) =>
                    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
                      <strong key={idx} className="font-bold text-slate-900">
                        {part.slice(2, -2)}
                      </strong>
                    ) : (
                      <React.Fragment key={idx}>{part}</React.Fragment>
                    )
                  )}
                </div>
              </div>

              {testResult.recommendedAds.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700">
                    الإعلانات المقترحة في الرد ({testResult.recommendedAds.length}):
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {testResult.recommendedAds.map((ad) => (
                      <div
                        key={ad.id}
                        className="p-3 rounded-xl border border-slate-200 bg-white text-xs space-y-1"
                      >
                        <div className="font-bold text-slate-900">{ad.title}</div>
                        <div className="text-slate-500">
                          {ad.city || '—'} {ad.price ? `• ${ad.price} ${ad.currency}` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editingId ? 'تعديل قاعدة التدريب' : 'إضافة قاعدة تدريب جديدة'}
        >
          <form
            onSubmit={handleSaveEntry}
            className="bg-white w-full sm:max-w-2xl h-[92dvh] sm:h-auto sm:max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 sm:px-6 h-14 border-b border-slate-200 shrink-0">
              <h3 className="font-display text-base font-bold text-slate-900">
                {editingId ? 'تعديل قاعدة التدريب' : 'إضافة قاعدة تدريب جديدة للمساعد دليل'}
              </h3>
              <button
                type="button"
                onClick={closeEntryModal}
                className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    عنوان القاعدة التدريبية *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="مثال: كيفية التقديم على وظائف قطاع التقنية في عدن"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">التصنيف</label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as AiTrainingCategory }))
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  >
                    {Object.entries(TRAINING_CATEGORY_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  أمثلة لأسئلة العملاء المتوقعة (اختياري)
                </label>
                <input
                  type="text"
                  value={form.questionPattern}
                  onChange={(e) => setForm((f) => ({ ...f, questionPattern: e.target.value }))}
                  placeholder="مثال: كيف أقدم على الوظيفة؟ ما شروط القبول؟ كم رسوم الإعلان؟"
                  className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  التوجيه والإجابة المعتمدة التي يتعلمها المساعد *
                </label>
                <textarea
                  required
                  rows={4}
                  value={form.answerGuidance}
                  onChange={(e) => setForm((f) => ({ ...f, answerGuidance: e.target.value }))}
                  placeholder="اكتب التعليمات الدقيقة أو الحقائق المعتمدة التي يجب أن يلتزم بها دليل عند الرد..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">الأولوية:</label>
                  <input
                    type="number"
                    value={form.priority}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))
                    }
                    className="w-24 h-11 px-2.5 rounded-xl border border-slate-200 bg-slate-50 text-sm text-center tabular-nums"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    className="w-4 h-4 rounded accent-slate-900"
                  />
                  <span>مفعّلة للتدريب الآن</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 px-4 sm:px-6 py-3 border-t border-slate-200 bg-[#F8FAFC] shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={closeEntryModal}
                className="px-4 min-h-[44px] rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEntry}
                className="inline-flex items-center gap-1.5 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-bold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingEntry ? 'جاري الحفظ...' : 'حفظ القاعدة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

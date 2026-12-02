import React, { useCallback, useEffect, useState } from 'react';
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
import { adminFetch } from '../../lib/adminApi.ts';
import {
  AiAssistantAdminConfig,
  AiRecommendedAd,
  AiTrainingCategory,
  AiTrainingEntry,
} from '../../types/daleel.ts';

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
  const { showToast } = useToast();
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

  // Knowledge form modal / panel
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingEntry, setSavingEntry] = useState(false);
  const [filterCat, setFilterCat] = useState<string>('all');

  // Config saving
  const [savingConfig, setSavingConfig] = useState(false);
  const [newSuggestion, setNewSuggestion] = useState('');

  // Sandbox tester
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

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminFetch<{
        config: AiAssistantAdminConfig;
        entries: AiTrainingEntry[];
      }>('/api/admin/assistant', getFreshToken);
      setConfig(data.config);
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
    setShowForm(true);
  };

  const openEditForm = (item: AiTrainingEntry) => {
    setEditingId(item.id);
    setForm({
      title: item.title,
      category: item.category,
      questionPattern: item.questionPattern || '',
      answerGuidance: item.answerGuidance,
      priority: item.priority,
      isActive: item.isActive,
    });
    setShowForm(true);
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

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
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

  const filteredEntries =
    filterCat === 'all' ? entries : entries.filter((item) => item.category === filterCat);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
        جاري تحميل وحدة تدريب المساعد دليل...
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
              تدريب وإدارة المساعد الذكي (دليل)
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              درّب المساعد دليل بقواعد معرفة وتوجيهات مخصصة ليجيب العملاء ويلخص الجديد والوظائف من بيانات المنصة فقط.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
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
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSubTab('knowledge')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'knowledge'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4 shrink-0" />
          <span>قاعدة المعرفة ({entries.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('config')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'config'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Settings2 className="w-4 h-4 shrink-0" />
          <span>التعليمات والشخصية</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('sandbox')}
          className={`inline-flex items-center gap-2 px-4 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
            subTab === 'sandbox'
              ? 'bg-slate-900 text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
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

          {showForm && (
            <form
              onSubmit={handleSaveEntry}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4 shadow-sm"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display text-base font-bold text-slate-900">
                  {editingId ? 'تعديل قاعدة التدريب' : 'إضافة قاعدة تدريب جديدة للمساعد دليل'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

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

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="flex items-center gap-6">
                  <div className="flex items-center gap-2">
                    <label className="text-xs font-bold text-slate-700">الأولوية:</label>
                    <input
                      type="number"
                      value={form.priority}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, priority: Number(e.target.value) || 0 }))
                      }
                      className="w-20 h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm text-center"
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isActive}
                      onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                      className="w-4 h-4 rounded accent-slate-900"
                    />
                    <span>مفعّلة للتدريب الآن</span>
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    disabled={savingEntry}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-60"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingEntry ? 'جاري الحفظ...' : 'حفظ القاعدة'}</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Training Entries Grid */}
          {filteredEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              لا توجد قواعد تدريب في هذا التصنيف حالياً. أضف قاعدة تدريب جديدة لتوجيه المساعد دليل.
            </div>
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
                        className={`px-3 min-h-[38px] rounded-xl text-xs font-bold ${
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
                        className="min-w-[38px] min-h-[38px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteEntry(item)}
                        title="حذف"
                        className="min-w-[38px] min-h-[38px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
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
            <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer bg-[#F8FAFC] px-3.5 py-2 rounded-xl border border-slate-200">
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
              <label className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] flex items-center gap-2.5 text-xs sm:text-sm font-bold text-slate-800 cursor-pointer">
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
                className="flex-1 h-10 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:border-slate-900"
              />
              <button
                type="button"
                onClick={addSuggestion}
                className="px-4 h-10 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-slate-800 text-xs font-bold"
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
                    className="text-slate-400 hover:text-red-600"
                    aria-label="حذف السؤال"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="pt-3 flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{savingConfig ? 'جاري الحفظ...' : 'حفظ إعدادات وتدريب المساعد'}</span>
            </button>
          </div>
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
    </div>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Monitor,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  Save,
  Search,
  Settings,
  Smartphone,
  Smile,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
  X,
  Zap,
  Clock,
  Pencil,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { DaleelMascot } from '../../components/common/DaleelMascot.tsx';
import type {
  MascotAnimationSpeed,
  MascotButtonPosition,
  MascotEventLogItem,
  MascotEventRuleItem,
  MascotExpressionItem,
  MascotPriority,
  MascotPublishedBundle,
  MascotRuleConditionConfig,
  MascotSettingsConfig,
  MascotSizePreset,
} from '../../types/daleel.ts';

interface CatalogEventDef {
  eventKey: string;
  labelAr: string;
  source: 'frontend' | 'backend_verified';
  suggestedPriority: MascotPriority;
}

interface AdminMascotPayload {
  settings: MascotSettingsConfig;
  expressions: MascotExpressionItem[];
  rules: MascotEventRuleItem[];
  publishedBundle: MascotPublishedBundle;
  recentLogs: MascotEventLogItem[];
  catalogEvents: CatalogEventDef[];
}

type AdminMascotTab = 'general' | 'expressions' | 'rules' | 'preview';

const PRIORITY_META: Record<
  MascotPriority,
  { label: string; cls: string }
> = {
  critical: { label: 'حرجة (Critical)', cls: 'bg-red-50 text-red-700 border-red-200' },
  high: { label: 'عالية (High)', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  medium: { label: 'متوسطة (Medium)', cls: 'bg-sky-50 text-sky-700 border-sky-200' },
  low: { label: 'منخفضة (Low)', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const SOURCE_LABELS: Record<string, string> = {
  frontend: 'تفاعل واجهة',
  backend_verified: 'حدث خادم موثق',
  admin_test: 'اختبار إداري',
};

const CHECKER_BG_STYLE: React.CSSProperties = {
  backgroundImage:
    'linear-gradient(45deg, #f1f5f9 25%, transparent 25%), linear-gradient(-45deg, #f1f5f9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f1f5f9 75%), linear-gradient(-45deg, transparent 75%, #f1f5f9 75%)',
  backgroundSize: '16px 16px',
  backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
  backgroundColor: '#ffffff',
};

function formatDurationLabel(ms: number): string {
  if (ms === 0) return 'حتى انتهاء العملية';
  if (ms < 1000) return `${ms} مللي ثانية`;
  return `${(ms / 1000).toFixed(ms % 1000 === 0 ? 0 : 1)} ثانية`;
}

export function AdminMascotView() {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminMascotTab>('general');
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState(false);

  const [data, setData] = useState<AdminMascotPayload | null>(null);
  const [settingsForm, setSettingsForm] = useState<MascotSettingsConfig | null>(null);

  // Filters
  const [ruleSearch, setRuleSearch] = useState('');
  const [rulePriorityFilter, setRulePriorityFilter] = useState<string>('all');

  // Expression modal state
  const [exprModalOpen, setExprModalOpen] = useState(false);
  const [editingExpr, setEditingExpr] = useState<MascotExpressionItem | null>(null);
  const [exprNameAr, setExprNameAr] = useState('');
  const [exprIdentifier, setExprIdentifier] = useState('');
  const [exprImagePath, setExprImagePath] = useState('/mascots/daleel_neutral.png');
  const [exprActive, setExprActive] = useState(true);
  const [exprSortOrder, setExprSortOrder] = useState(50);
  const [savingExpr, setSavingExpr] = useState(false);
  const quickReplaceInputRef = useRef<HTMLInputElement | null>(null);
  const [quickReplaceExprId, setQuickReplaceExprId] = useState<number | null>(null);

  // Rule modal state
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<MascotEventRuleItem | null>(null);
  const [ruleName, setRuleName] = useState('');
  const [ruleEventKey, setRuleEventKey] = useState('assistant_open');
  const [ruleCustomEventKey, setRuleCustomEventKey] = useState('');
  const [ruleExprId, setRuleExprId] = useState<number>(1);
  const [rulePriority, setRulePriority] = useState<MascotPriority>('medium');
  const [ruleDuration, setRuleDuration] = useState<number>(4000);
  const [ruleCooldown, setRuleCooldown] = useState<number>(2000);
  const [ruleCustomMessage, setRuleCustomMessage] = useState('');
  const [ruleActive, setRuleActive] = useState(true);
  const [ruleCondFirstVisit, setRuleCondFirstVisit] = useState(false);
  const [ruleCondRequireAuth, setRuleCondRequireAuth] = useState(false);
  const [ruleCondUntilFinished, setRuleCondUntilFinished] = useState(false);
  const [ruleCondRoutePrefix, setRuleCondRoutePrefix] = useState('');
  const [ruleCondInactivitySec, setRuleCondInactivitySec] = useState<string>('');
  const [savingRule, setSavingRule] = useState(false);

  // Live preview simulation state
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');
  const [previewExprIdent, setPreviewExprIdent] = useState<string>('welcome');
  const [previewMessage, setPreviewMessage] = useState<string | null>(null);
  const [previewEventLabel, setPreviewEventLabel] = useState<string>('الحالة الافتراضية / الترحيب');
  const previewTimerRef = useRef<number | null>(null);

  const loadMascotState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<AdminMascotPayload>('/api/admin/mascot', getFreshToken);
      setData(res);
      setSettingsForm(res.settings);
      setPreviewExprIdent(res.settings.defaultExpression || 'neutral');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل إعدادات شخصية دليل', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    void loadMascotState();
    return () => {
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
    };
  }, [loadMascotState]);

  const activeSettings = settingsForm || data?.settings;
  const expressions = useMemo(() => data?.expressions || [], [data?.expressions]);
  const rules = useMemo(() => data?.rules || [], [data?.rules]);
  const catalogEvents = useMemo(() => data?.catalogEvents || [], [data?.catalogEvents]);

  const filteredRules = useMemo(() => {
    const q = ruleSearch.trim().toLowerCase();
    return rules.filter((r) => {
      if (rulePriorityFilter !== 'all' && r.priority !== rulePriorityFilter) return false;
      if (!q) return true;
      return (
        r.ruleName.toLowerCase().includes(q) ||
        r.eventKey.toLowerCase().includes(q) ||
        (r.expressionNameAr || '').toLowerCase().includes(q)
      );
    });
  }, [rules, ruleSearch, rulePriorityFilter]);

  const previewExpressionObj = useMemo(() => {
    return (
      expressions.find((e) => e.identifier === previewExprIdent) ||
      expressions.find((e) => e.identifier === activeSettings?.defaultExpression) ||
      expressions[0] ||
      null
    );
  }, [expressions, previewExprIdent, activeSettings?.defaultExpression]);

  const uploadMascotAssetFile = async (file: File): Promise<string> => {
    setUploadingAsset(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await adminFetch<{ url: string }>(
        '/api/admin/mascot/upload-asset',
        getFreshToken,
        { method: 'POST', body: fd }
      );
      showToast('تم رفع ملف التعبير والتحقق منه بنجاح', 'success');
      return res.url;
    } finally {
      setUploadingAsset(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    setSavingSettings(true);
    try {
      await adminFetch('/api/admin/mascot/settings', getFreshToken, {
        method: 'PUT',
        body: JSON.stringify({
          enabled: settingsForm.enabled,
          floatingButtonEnabled: settingsForm.floatingButtonEnabled,
          defaultExpression: settingsForm.defaultExpression,
          idleExpression: settingsForm.idleExpression,
          welcomeExpression: settingsForm.welcomeExpression,
          thinkingExpression: settingsForm.thinkingExpression,
          animationEnabled: settingsForm.animationEnabled,
          animationSpeed: settingsForm.animationSpeed,
          mascotSize: settingsForm.mascotSize,
          mobileVisibility: settingsForm.mobileVisibility,
          desktopVisibility: settingsForm.desktopVisibility,
          greetingText: settingsForm.greetingText,
          buttonPosition: settingsForm.buttonPosition,
        }),
      });
      showToast('تم حفظ الإعدادات كمسودة. اضغط "نشر التغييرات للمنصة" لاعتمادها للزوار.', 'success');
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإعدادات', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await adminFetch('/api/admin/mascot/publish', getFreshToken, {
        method: 'POST',
      });
      await refreshBootstrap(true);
      await loadMascotState();
      showToast('تم نشر إعدادات وتعابير وقواعد شخصية دليل على المنصة بنجاح!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر نشر التغييرات', 'error');
    } finally {
      setPublishing(false);
    }
  };

  // Expression Modal Helpers
  const openCreateExprModal = () => {
    setEditingExpr(null);
    setExprNameAr('');
    setExprIdentifier('');
    setExprImagePath('/mascots/daleel_happy.png');
    setExprActive(true);
    setExprSortOrder(expressions.length + 1);
    setExprModalOpen(true);
  };

  const openEditExprModal = (expr: MascotExpressionItem) => {
    setEditingExpr(expr);
    setExprNameAr(expr.nameAr);
    setExprIdentifier(expr.identifier);
    setExprImagePath(expr.imagePath);
    setExprActive(expr.active);
    setExprSortOrder(expr.sortOrder);
    setExprModalOpen(true);
  };

  const handleSaveExpression = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExpr(true);
    try {
      if (editingExpr) {
        await adminFetch(`/api/admin/mascot/expressions/${editingExpr.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify({
            nameAr: exprNameAr.trim(),
            ...(editingExpr.isSystem ? {} : { identifier: exprIdentifier.trim().toLowerCase() }),
            imagePath: exprImagePath.trim(),
            active: exprActive,
            sortOrder: Number(exprSortOrder) || 0,
          }),
        });
        showToast('تم تحديث التعبير بنجاح (مسودة جاهزة للنشر)', 'success');
      } else {
        await adminFetch('/api/admin/mascot/expressions', getFreshToken, {
          method: 'POST',
          body: JSON.stringify({
            nameAr: exprNameAr.trim(),
            identifier: exprIdentifier.trim().toLowerCase(),
            imagePath: exprImagePath.trim(),
            active: exprActive,
            sortOrder: Number(exprSortOrder) || 50,
          }),
        });
        showToast('تمت إضافة التعبير الجديد بنجاح', 'success');
      }
      setExprModalOpen(false);
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ التعبير', 'error');
    } finally {
      setSavingExpr(false);
    }
  };

  const handleToggleExprActive = async (expr: MascotExpressionItem) => {
    try {
      await adminFetch(`/api/admin/mascot/expressions/${expr.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ active: !expr.active }),
      });
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تغيير حالة التعبير', 'error');
    }
  };

  const handleDeleteExpr = async (expr: MascotExpressionItem) => {
    try {
      await adminFetch(`/api/admin/mascot/expressions/${expr.id}`, getFreshToken, {
        method: 'DELETE',
      });
      showToast('تم حذف التعبير المخصص', 'success');
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف التعبير', 'error');
    }
  };

  const handleQuickReplaceImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !quickReplaceExprId) return;
    try {
      const url = await uploadMascotAssetFile(file);
      await adminFetch(`/api/admin/mascot/expressions/${quickReplaceExprId}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ imagePath: url }),
      });
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر استبدال صورة التعبير', 'error');
    } finally {
      setQuickReplaceExprId(null);
    }
  };

  // Rule Modal Helpers
  const openCreateRuleModal = () => {
    setEditingRule(null);
    setRuleName('');
    setRuleEventKey(catalogEvents[0]?.eventKey || 'assistant_open');
    setRuleCustomEventKey('');
    setRuleExprId(expressions[0]?.id || 1);
    setRulePriority('medium');
    setRuleDuration(4000);
    setRuleCooldown(2000);
    setRuleCustomMessage('');
    setRuleActive(true);
    setRuleCondFirstVisit(false);
    setRuleCondRequireAuth(false);
    setRuleCondUntilFinished(false);
    setRuleCondRoutePrefix('');
    setRuleCondInactivitySec('');
    setRuleModalOpen(true);
  };

  const openEditRuleModal = (rule: MascotEventRuleItem) => {
    const isInCatalog = catalogEvents.some((c) => c.eventKey === rule.eventKey);
    setEditingRule(rule);
    setRuleName(rule.ruleName);
    setRuleEventKey(isInCatalog ? rule.eventKey : '__custom__');
    setRuleCustomEventKey(isInCatalog ? '' : rule.eventKey);
    setRuleExprId(rule.expressionId);
    setRulePriority(rule.priority);
    setRuleDuration(rule.duration);
    setRuleCooldown(rule.cooldown);
    setRuleCustomMessage(rule.customMessage || '');
    setRuleActive(rule.active);
    setRuleCondFirstVisit(Boolean(rule.conditionConfig?.onlyFirstVisit));
    setRuleCondRequireAuth(Boolean(rule.conditionConfig?.requireAuth));
    setRuleCondUntilFinished(Boolean(rule.conditionConfig?.untilFinished));
    setRuleCondRoutePrefix(rule.conditionConfig?.routePrefix || '');
    setRuleCondInactivitySec(
      rule.conditionConfig?.inactivitySeconds ? String(rule.conditionConfig.inactivitySeconds) : ''
    );
    setRuleModalOpen(true);
  };

  const handleSaveRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRule(true);
    try {
      const resolvedEventKey =
        ruleEventKey === '__custom__' ? ruleCustomEventKey.trim().toLowerCase() : ruleEventKey;

      const conditionConfig: MascotRuleConditionConfig = {};
      if (ruleCondFirstVisit) conditionConfig.onlyFirstVisit = true;
      if (ruleCondRequireAuth) conditionConfig.requireAuth = true;
      if (ruleCondUntilFinished) conditionConfig.untilFinished = true;
      if (ruleCondRoutePrefix.trim()) conditionConfig.routePrefix = ruleCondRoutePrefix.trim();
      if (ruleCondInactivitySec.trim()) {
        const sec = Number(ruleCondInactivitySec);
        if (!Number.isNaN(sec) && sec >= 5) {
          conditionConfig.inactivitySeconds = Math.round(sec);
        }
      }

      const payload = {
        ruleName: ruleName.trim(),
        eventKey: resolvedEventKey,
        expressionId: Number(ruleExprId),
        priority: rulePriority,
        duration: Number(ruleDuration) || 0,
        cooldown: Number(ruleCooldown) || 0,
        conditionConfig,
        customMessage: ruleCustomMessage.trim() || null,
        active: ruleActive,
      };

      if (editingRule) {
        await adminFetch(`/api/admin/mascot/rules/${editingRule.id}`, getFreshToken, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('تم تحديث قاعدة الحدث بنجاح', 'success');
      } else {
        await adminFetch('/api/admin/mascot/rules', getFreshToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('تمت إضافة قاعدة الحدث المخصصة بنجاح', 'success');
      }
      setRuleModalOpen(false);
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ القاعدة', 'error');
    } finally {
      setSavingRule(false);
    }
  };

  const handleToggleRuleActive = async (rule: MascotEventRuleItem) => {
    try {
      await adminFetch(`/api/admin/mascot/rules/${rule.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ active: !rule.active }),
      });
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تعديل حالة القاعدة', 'error');
    }
  };

  const handleDeleteRule = async (rule: MascotEventRuleItem) => {
    try {
      await adminFetch(`/api/admin/mascot/rules/${rule.id}`, getFreshToken, {
        method: 'DELETE',
      });
      showToast('تم حذف القاعدة المخصصة', 'success');
      await loadMascotState();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف القاعدة', 'error');
    }
  };

  const simulateRuleInPreview = async (rule: MascotEventRuleItem, switchToPreviewTab = true) => {
    try {
      const res = await adminFetch<{ ok: boolean; previewRule: any }>(
        `/api/admin/mascot/rules/${rule.id}/test`,
        getFreshToken,
        { method: 'POST' }
      );
      const pr = res.previewRule;
      if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);

      setPreviewExprIdent(pr.expressionIdentifier || 'neutral');
      setPreviewMessage(pr.customMessage || activeSettings?.greetingText || null);
      setPreviewEventLabel(`محاكاة: ${pr.ruleName} (${pr.eventKey})`);

      const revertMs = pr.duration > 0 ? pr.duration : 4500;
      previewTimerRef.current = window.setTimeout(() => {
        setPreviewExprIdent(activeSettings?.defaultExpression || 'neutral');
        setPreviewMessage(null);
        setPreviewEventLabel('الحالة الافتراضية (انتهت المحاكاة)');
      }, revertMs);

      if (switchToPreviewTab) {
        setActiveTab('preview');
      }
      showToast(`يتم اختبار القاعدة "${rule.ruleName}" في المعاينة الحية`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر اختبار القاعدة', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
        جارٍ تحميل مركز التحكم بشخصية دليل...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <input
        ref={quickReplaceInputRef}
        type="file"
        accept="image/png,image/webp,image/gif,image/svg+xml"
        className="hidden"
        onChange={handleQuickReplaceImage}
      />

      {/* Top Header + Draft/Publish Status Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-center shrink-0">
            <DaleelMascot
              expression={
                expressions.find((e) => e.identifier === activeSettings?.defaultExpression) ||
                expressions[0]
              }
              size="md"
              animationEnabled={Boolean(activeSettings?.animationEnabled)}
              animationSpeed={activeSettings?.animationSpeed || 'normal'}
            />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
                إدارة شخصية دليل وربط المشاعر
              </h1>
              {activeSettings?.hasUnpublishedChanges ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  تعديلات غير منشورة (مسودة)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  النسخة المنشورة محدثة
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500">
              تحكم كامل بمظهر شخصية دليل التفاعلية في الزر العائم وربط تعابيرها الـ {expressions.length} بأحداث المنصة الفورية مع معاينة قبل النشر.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadMascotState()}
            className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className="inline-flex items-center gap-1.5 px-4 min-h-[42px] rounded-xl border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-xs font-bold text-slate-900"
          >
            <Eye className="w-4 h-4" />
            <span>المعاينة الحية</span>
          </button>

          <button
            type="button"
            disabled={publishing}
            onClick={handlePublish}
            className={`inline-flex items-center gap-2 px-5 min-h-[42px] rounded-xl text-xs font-extrabold transition-colors shadow-xs ${
              activeSettings?.hasUnpublishedChanges
                ? 'bg-slate-900 hover:bg-slate-800 text-white'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white'
            } disabled:opacity-50`}
          >
            <Rocket className="w-4 h-4" />
            <span>{publishing ? 'جارٍ النشر...' : 'نشر التغييرات للمنصة'}</span>
          </button>
        </div>
      </div>

      {/* Section Navigation Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white border border-slate-200 rounded-2xl p-2">
        {[
          { key: 'general' as const, label: 'الإعدادات العامة', icon: Settings },
          {
            key: 'expressions' as const,
            label: `التعابير (${expressions.length})`,
            icon: Smile,
          },
          {
            key: 'rules' as const,
            label: `ربط المشاعر (${rules.length})`,
            icon: Zap,
          },
          { key: 'preview' as const, label: 'المعاينة الحية', icon: Eye },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`flex items-center justify-center gap-2 px-3 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-colors ${
                active
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-[#F8FAFC] hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GENERAL SETTINGS */}
      {activeTab === 'general' && settingsForm && (
        <form onSubmit={handleSaveSettings} className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Visibility & Placement Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                التشغيل والظهور والموضع
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    key: 'enabled' as const,
                    title: 'تفعيل شخصية دليل',
                    desc: 'إظهار شخصية الروبوت في المساعد والأحداث',
                  },
                  {
                    key: 'floatingButtonEnabled' as const,
                    title: 'تفعيل الزر العائم',
                    desc: 'إظهار زر "اسأل دليل" العائم للزوار',
                  },
                  {
                    key: 'mobileVisibility' as const,
                    title: 'الظهور على الهاتف',
                    desc: 'عرض الزر العائم على شاشات الهواتف',
                  },
                  {
                    key: 'desktopVisibility' as const,
                    title: 'الظهور على سطح المكتب',
                    desc: 'عرض الزر العائم على الشاشات الكبيرة',
                  },
                ].map((toggle) => (
                  <label
                    key={toggle.key}
                    className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-slate-900">{toggle.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{toggle.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settingsForm[toggle.key])}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, [toggle.key]: e.target.checked })
                      }
                      className="w-5 h-5 accent-slate-900 rounded mt-0.5 shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    موضع الزر العائم
                  </label>
                  <select
                    value={settingsForm.buttonPosition}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        buttonPosition: e.target.value as MascotButtonPosition,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="bottom_left">أسفل اليسار (الافتراضي)</option>
                    <option value="bottom_right">أسفل اليمين</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    حجم الشخصية داخل الزر
                  </label>
                  <select
                    value={settingsForm.mascotSize}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        mascotSize: e.target.value as MascotSizePreset,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="sm">صغير (مدمج)</option>
                    <option value="md">متوسط (موصى به)</option>
                    <option value="lg">كبير (بارز)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  رسالة الترحيب الافتراضية للشخصية
                </label>
                <textarea
                  rows={2}
                  maxLength={300}
                  value={settingsForm.greetingText}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, greetingText: e.target.value })
                  }
                  className="w-full p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </div>

            {/* Expressions & Animation Settings Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <h2 className="font-display text-base font-extrabold text-slate-900 border-b border-slate-100 pb-3">
                التعابير الأساسية والحركة
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { key: 'defaultExpression' as const, label: 'التعبير الافتراضي (الأساسي)' },
                  { key: 'idleExpression' as const, label: 'تعبير حالة الخمول' },
                  { key: 'welcomeExpression' as const, label: 'تعبير الترحيب بالزائر' },
                  { key: 'thinkingExpression' as const, label: 'تعبير التفكير والمعالجة' },
                ].map((field) => (
                  <div key={field.key}>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {field.label}
                    </label>
                    <select
                      value={settingsForm[field.key]}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, [field.key]: e.target.value })
                      }
                      className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-slate-900"
                    >
                      {expressions.map((expr) => (
                        <option key={expr.id} value={expr.identifier}>
                          {expr.nameAr} ({expr.identifier})
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 cursor-pointer">
                  <div>
                    <div className="text-xs font-extrabold text-slate-900">تفعيل الحركة والانسيابية</div>
                    <div className="text-[11px] text-slate-500">طفو ناعم وتفاعل مع الحالات</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={settingsForm.animationEnabled}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, animationEnabled: e.target.checked })
                    }
                    className="w-5 h-5 accent-slate-900 rounded"
                  />
                </label>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    سرعة الحركة
                  </label>
                  <select
                    value={settingsForm.animationSpeed}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        animationSpeed: e.target.value as MascotAnimationSpeed,
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="slow">بطيء وهادئ</option>
                    <option value="normal">عادي (متوازن)</option>
                    <option value="fast">سريع ونشط</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-2 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? 'جارٍ الحفظ...' : 'حفظ مسودة الإعدادات'}</span>
                </button>
              </div>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: EXPRESSIONS LIBRARY */}
      {activeTab === 'expressions' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">
                مكتبة تعابير شخصية دليل (PNG شفاف / SVG / WebP)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                جميع الصور الـ 16 الأساسية مدمجة بجودة عالية وخلفية شفافة. يمكنك استبدال أي صورة أو إضافة تعابير مخصصة جديدة.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateExprModal}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة تعبير مخصص</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
            {expressions.map((expr) => (
              <div
                key={expr.id}
                className={`bg-white border rounded-2xl p-4 flex flex-col gap-3 transition-all ${
                  expr.active ? 'border-slate-200 shadow-2xs' : 'border-slate-200 opacity-65'
                }`}
              >
                <div
                  style={CHECKER_BG_STYLE}
                  className="relative h-36 rounded-xl border border-slate-200/80 flex items-center justify-center p-2 overflow-hidden"
                >
                  <DaleelMascot
                    expression={expr}
                    size="xl"
                    animationEnabled={Boolean(activeSettings?.animationEnabled)}
                    animationSpeed={activeSettings?.animationSpeed || 'normal'}
                  />
                  <span
                    className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                      expr.isSystem
                        ? 'bg-white/95 text-slate-700 border-slate-200'
                        : 'bg-sky-50 text-sky-700 border-sky-200'
                    }`}
                  >
                    {expr.isSystem ? 'أساسي' : 'مخصص'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleExprActive(expr)}
                    className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                      expr.active
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    {expr.active ? 'مفعّل' : 'معطّل'}
                  </button>
                </div>

                <div className="min-w-0">
                  <div className="font-display text-sm font-extrabold text-slate-900 truncate">
                    {expr.nameAr}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 truncate">
                    {expr.identifier}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-1 mt-auto">
                  <button
                    type="button"
                    disabled={uploadingAsset}
                    onClick={() => {
                      setQuickReplaceExprId(expr.id);
                      quickReplaceInputRef.current?.click();
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[38px] px-2.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>تبديل الصورة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditExprModal(expr)}
                    aria-label="تعديل التعبير"
                    className="min-w-[38px] min-h-[38px] rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  {!expr.isSystem && (
                    <button
                      type="button"
                      onClick={() => handleDeleteExpr(expr)}
                      aria-label="حذف التعبير"
                      className="min-w-[38px] min-h-[38px] rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 flex items-center justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: EVENT RULES & LOGS */}
      {activeTab === 'rules' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ruleSearch}
                  onChange={(e) => setRuleSearch(e.target.value)}
                  placeholder="ابحث باسم القاعدة أو مفتاح الحدث..."
                  className="w-full h-10 pr-9 pl-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm"
                />
              </div>

              <select
                value={rulePriorityFilter}
                onChange={(e) => setRulePriorityFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs font-bold text-slate-800"
              >
                <option value="all">كل الأولويات</option>
                <option value="critical">حرجة</option>
                <option value="high">عالية</option>
                <option value="medium">متوسطة</option>
                <option value="low">منخفضة</option>
              </select>
            </div>

            <button
              type="button"
              onClick={openCreateRuleModal}
              className="inline-flex items-center justify-center gap-2 px-4 min-h-[42px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة قاعدة حدث مخصصة</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRules.map((rule) => {
              const pMeta = PRIORITY_META[rule.priority] || PRIORITY_META.low;
              return (
                <div
                  key={rule.id}
                  className={`bg-white border rounded-2xl p-4 space-y-3 transition-all ${
                    rule.active ? 'border-slate-200 shadow-2xs' : 'border-slate-200 opacity-65'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-center justify-center shrink-0">
                        <DaleelMascot
                          imagePath={rule.expressionImagePath}
                          size="sm"
                          animationEnabled={false}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="font-display text-sm font-extrabold text-slate-900 truncate">
                          {rule.ruleName}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span className="text-[11px] font-mono px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {rule.eventKey}
                          </span>
                          <span className={`text-[11px] font-bold px-2 py-0.5 rounded-md border ${pMeta.cls}`}>
                            {pMeta.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleRuleActive(rule)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border shrink-0 ${
                        rule.active
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {rule.active ? 'مفعّلة' : 'معطّلة'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#F8FAFC] border border-slate-100 rounded-xl p-2.5">
                    <div>
                      <div className="text-slate-400">التعبير المرتبط</div>
                      <div className="font-bold text-slate-800 truncate">
                        {rule.expressionNameAr || rule.expressionIdentifier}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">مدة العرض</div>
                      <div className="font-bold text-slate-800 tabular-nums">
                        {formatDurationLabel(rule.duration)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">فترة التهدئة</div>
                      <div className="font-bold text-slate-800 tabular-nums">
                        {rule.cooldown === 0 ? 'بدون' : formatDurationLabel(rule.cooldown)}
                      </div>
                    </div>
                  </div>

                  {rule.customMessage && (
                    <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2">
                      “{rule.customMessage}”
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => simulateRuleInPreview(rule, true)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>اختبار القاعدة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditRuleModal(rule)}
                        className="inline-flex items-center gap-1.5 px-3 min-h-[36px] rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-800"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>
                    </div>

                    {rule.isCustom ? (
                      <button
                        type="button"
                        onClick={() => handleDeleteRule(rule)}
                        className="inline-flex items-center gap-1 px-2.5 min-h-[36px] rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-xs font-bold text-red-700"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">قاعدة نظام أساسية</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Recent Anonymized Emotion Logs */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-600" />
                <h3 className="font-display text-sm font-extrabold text-slate-900">
                  سجل أحداث المشاعر الأخيرة (بدون بيانات شخصية)
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                آخر {data?.recentLogs?.length || 0} أحداث
              </span>
            </div>

            {!data?.recentLogs || data.recentLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                لا توجد أحداث مسجلة بعد. سيظهر هنا كل تفاعل أو اختبار حدث فوري.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 px-2 font-bold">مفتاح الحدث</th>
                      <th className="py-2 px-2 font-bold">التعبير</th>
                      <th className="py-2 px-2 font-bold">الأولوية</th>
                      <th className="py-2 px-2 font-bold">المصدر</th>
                      <th className="py-2 px-2 font-bold">التوقيت</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.recentLogs.slice(0, 15).map((log) => (
                      <tr key={log.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2 px-2 font-mono text-slate-800">{log.eventKey}</td>
                        <td className="py-2 px-2 font-semibold text-slate-700">
                          {log.expressionNameAr || log.expressionIdentifier || '—'}
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                              PRIORITY_META[log.priority]?.cls || ''
                            }`}
                          >
                            {log.priority}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-slate-600">
                          {SOURCE_LABELS[log.source] || log.source}
                        </td>
                        <td className="py-2 px-2 text-slate-500 tabular-nums" dir="ltr">
                          {new Date(log.createdAt).toLocaleString('ar-EG')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: LIVE PREVIEW BEFORE PUBLISHING */}
      {activeTab === 'preview' && activeSettings && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Preview Controls */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900">
                  لوحة محاكاة واختبار الشخصية
                </h2>
                <p className="text-xs text-slate-500">
                  عاين التغييرات قبل الضغط على &quot;نشر التغييرات للمنصة&quot;.
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-[#F1F5F9] p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                    previewDevice === 'mobile' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>هاتف</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold ${
                    previewDevice === 'desktop' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>سطح مكتب</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-800">
                تبديل التعبير مباشرة في المعاينة:
              </div>
              <div className="grid grid-cols-4 gap-2 max-h-60 overflow-y-auto p-1">
                {expressions.map((expr) => {
                  const selected = previewExpressionObj?.id === expr.id;
                  return (
                    <button
                      key={expr.id}
                      type="button"
                      onClick={() => {
                        if (previewTimerRef.current) window.clearTimeout(previewTimerRef.current);
                        setPreviewExprIdent(expr.identifier);
                        setPreviewMessage(null);
                        setPreviewEventLabel(`معاينة يدوية: ${expr.nameAr}`);
                      }}
                      className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-center transition-all ${
                        selected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-[#F8FAFC] hover:bg-slate-100 text-slate-800 border-slate-200'
                      }`}
                    >
                      <DaleelMascot expression={expr} size="sm" animationEnabled={false} />
                      <span className="text-[10px] font-bold line-clamp-1">{expr.nameAr}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-extrabold text-slate-800">
                محاكاة قواعد الأحداث النشطة:
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto">
                {rules
                  .filter((r) => r.active)
                  .slice(0, 12)
                  .map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => simulateRuleInPreview(r, false)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-200/70 border border-slate-200 text-[11px] font-bold text-slate-800"
                    >
                      <Wand2 className="w-3 h-3 text-slate-600" />
                      <span>{r.ruleName}</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>

          {/* Interactive Viewport Mockup */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 flex flex-col items-center justify-center space-y-4">
            <div className="w-full flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold text-slate-700">{previewEventLabel}</span>
              <span>
                الموضع:{' '}
                {activeSettings.buttonPosition === 'bottom_right' ? 'أسفل اليمين' : 'أسفل اليسار'}
              </span>
            </div>

            <div
              className={`relative border border-slate-300 rounded-3xl overflow-hidden bg-[#F8FAFC] shadow-inner transition-all ${
                previewDevice === 'mobile' ? 'w-full max-w-[360px] h-[520px]' : 'w-full h-[460px]'
              }`}
            >
              {/* Mock Header */}
              <div className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900">دليل | DALEEL</span>
                <span className="text-[11px] text-slate-400">
                  {previewDevice === 'mobile' ? 'معاينة شاشة الهاتف' : 'معاينة سطح المكتب'}
                </span>
              </div>

              {/* Mock Hero & Cards */}
              <div className="p-4 space-y-3">
                <div className="h-24 rounded-2xl bg-[#0F172A] text-white p-4 flex flex-col justify-center">
                  <div className="text-sm font-extrabold">دليلك للإعلانات والفرص والخدمات</div>
                  <div className="text-[11px] text-slate-300 mt-1">
                    واجهة معاينة موضع الزر العائم دون تداخل مع المحتوى
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="h-24 rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                    <div className="h-3 w-16 bg-slate-200 rounded" />
                    <div className="h-2.5 w-24 bg-slate-100 rounded" />
                  </div>
                  <div className="h-24 rounded-xl bg-white border border-slate-200 p-3 space-y-1.5">
                    <div className="h-3 w-20 bg-slate-200 rounded" />
                    <div className="h-2.5 w-24 bg-slate-100 rounded" />
                  </div>
                </div>
              </div>

              {/* Mock Bubble + Floating Button */}
              {(previewDevice === 'mobile'
                ? activeSettings.mobileVisibility
                : activeSettings.desktopVisibility) &&
              activeSettings.floatingButtonEnabled ? (
                <div
                  className={`absolute ${
                    previewDevice === 'mobile' ? 'bottom-[74px]' : 'bottom-5'
                  } ${
                    activeSettings.buttonPosition === 'bottom_right' ? 'right-3.5' : 'left-3.5'
                  } flex flex-col ${
                    activeSettings.buttonPosition === 'bottom_right' ? 'items-end' : 'items-start'
                  } gap-2 z-20`}
                >
                  {(previewMessage || activeSettings.greetingText) && (
                    <div className="max-w-[230px] bg-white border border-slate-200 rounded-2xl px-3 py-2 shadow-md text-[11px] font-semibold text-slate-800 leading-relaxed">
                      {previewMessage || activeSettings.greetingText}
                    </div>
                  )}

                  <div className="inline-flex items-center gap-2 ps-2.5 pe-3.5 py-1.5 rounded-full sm:rounded-2xl bg-slate-900 text-white shadow-lg border border-slate-700">
                    {activeSettings.enabled ? (
                      <span className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center">
                        <DaleelMascot
                          expression={previewExpressionObj}
                          animationEnabled={activeSettings.animationEnabled}
                          animationSpeed={activeSettings.animationSpeed}
                          size={
                            activeSettings.mascotSize === 'lg'
                              ? 'md'
                              : activeSettings.mascotSize === 'sm'
                              ? 'xs'
                              : 'sm'
                          }
                        />
                      </span>
                    ) : (
                      <span className="w-7 h-7 rounded-xl bg-white/15 flex items-center justify-center">
                        <Sparkles className="w-4 h-4 text-white" />
                      </span>
                    )}
                    <span className="text-xs font-bold whitespace-nowrap">اسأل دليل</span>
                  </div>
                </div>
              ) : (
                <div className="absolute bottom-20 inset-x-4 text-center text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 rounded-xl py-2 px-3">
                  الزر العائم مخفي حالياً لهذا الجهاز حسب إعدادات الظهور
                </div>
              )}

              {/* Mock Mobile Bottom Bar */}
              {previewDevice === 'mobile' && (
                <div className="absolute bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 grid grid-cols-5 items-center text-[10px] font-bold text-slate-500 text-center">
                  <span className="text-slate-900">الرئيسية</span>
                  <span>الإعلانات</span>
                  <span className="text-slate-900">+ أعلن</span>
                  <span>العروض</span>
                  <span>القائمة</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT EXPRESSION */}
      {exprModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                {editingExpr ? `تعديل التعبير: ${editingExpr.nameAr}` : 'إضافة تعبير مخصص جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setExprModalOpen(false)}
                className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpression} className="space-y-4">
              <div className="flex items-center gap-4">
                <div
                  style={CHECKER_BG_STYLE}
                  className="w-24 h-24 rounded-2xl border border-slate-200 flex items-center justify-center shrink-0 p-2"
                >
                  <DaleelMascot imagePath={exprImagePath} size="lg" animationEnabled={false} />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingAsset ? 'جارٍ الرفع...' : 'رفع صورة (PNG / WebP / GIF / SVG)'}</span>
                    <input
                      type="file"
                      accept="image/png,image/webp,image/gif,image/svg+xml"
                      className="hidden"
                      onChange={async (ev) => {
                        const f = ev.target.files?.[0];
                        ev.target.value = '';
                        if (!f) return;
                        try {
                          const url = await uploadMascotAssetFile(f);
                          setExprImagePath(url);
                        } catch (err: any) {
                          showToast(err?.message || 'تعذر رفع الصورة', 'error');
                        }
                      }}
                    />
                  </label>
                  <p className="text-[11px] text-slate-500">
                    يدعم الخلفية الشفافة PNG/WebP والرسوم المتحركة GIF وملفات SVG المعقمة أمنياً.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  اسم التعبير بالعربية
                </label>
                <input
                  type="text"
                  required
                  value={exprNameAr}
                  onChange={(e) => setExprNameAr(e.target.value)}
                  placeholder="مثال: محتفل بالعرض"
                  className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  المعرف الداخلي (بالإنجليزية الصغيرة و _)
                </label>
                <input
                  type="text"
                  required
                  disabled={Boolean(editingExpr?.isSystem)}
                  value={exprIdentifier}
                  onChange={(e) => setExprIdentifier(e.target.value.toLowerCase())}
                  placeholder="celebrating_offer"
                  dir="ltr"
                  className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-mono disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الترتيب</label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={exprSortOrder}
                    onChange={(e) => setExprSortOrder(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm tabular-nums"
                  />
                </div>
                <label className="flex items-center justify-between px-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 mt-5 h-11 cursor-pointer">
                  <span className="text-xs font-bold text-slate-800">تفعيل التعبير</span>
                  <input
                    type="checkbox"
                    checked={exprActive}
                    onChange={(e) => setExprActive(e.target.checked)}
                    className="w-4 h-4 accent-slate-900"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setExprModalOpen(false)}
                  className="px-4 min-h-[40px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingExpr || uploadingAsset}
                  className="px-5 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingExpr ? 'جارٍ الحفظ...' : 'حفظ التعبير'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT EVENT RULE */}
      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-xl p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                {editingRule ? `تعديل قاعدة الحدث: ${editingRule.ruleName}` : 'إضافة قاعدة حدث مخصصة'}
              </h3>
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
                className="w-9 h-9 rounded-xl hover:bg-slate-100 flex items-center justify-center text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveRule} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم القاعدة</label>
                <input
                  type="text"
                  required
                  value={ruleName}
                  onChange={(e) => setRuleName(e.target.value)}
                  placeholder="مثال: ترحيب خاص بزائر صفحة الباقات"
                  className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">مفتاح الحدث</label>
                  <select
                    value={ruleEventKey}
                    onChange={(e) => setRuleEventKey(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
                  >
                    {catalogEvents.map((ev) => (
                      <option key={ev.eventKey} value={ev.eventKey}>
                        {ev.labelAr} ({ev.eventKey})
                      </option>
                    ))}
                    <option value="__custom__">مفتاح حدث مخصص...</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    التعبير المعروض
                  </label>
                  <select
                    value={ruleExprId}
                    onChange={(e) => setRuleExprId(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
                  >
                    {expressions.map((expr) => (
                      <option key={expr.id} value={expr.id}>
                        {expr.nameAr} ({expr.identifier})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {ruleEventKey === '__custom__' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    مفتاح الحدث المخصص (حروف إنجليزية صغيرة و _)
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={ruleCustomEventKey}
                    onChange={(e) => setRuleCustomEventKey(e.target.value.toLowerCase())}
                    placeholder="custom_promo_viewed"
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-mono"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الأولوية</label>
                  <select
                    value={rulePriority}
                    onChange={(e) => setRulePriority(e.target.value as MascotPriority)}
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
                  >
                    <option value="critical">حرجة (Critical)</option>
                    <option value="high">عالية (High)</option>
                    <option value="medium">متوسطة (Medium)</option>
                    <option value="low">منخفضة (Low)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    مدة العرض (مللي ثانية)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={120000}
                    step={500}
                    value={ruleDuration}
                    onChange={(e) => setRuleDuration(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm tabular-nums"
                  />
                  <span className="text-[10px] text-slate-400">0 = حتى انتهاء العملية</span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    التهدئة Cooldown (ms)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={600000}
                    step={500}
                    value={ruleCooldown}
                    onChange={(e) => setRuleCooldown(Number(e.target.value))}
                    className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  رسالة مصاحبة اختيارية (تظهر أعلى الزر العائم أثناء الحدث)
                </label>
                <input
                  type="text"
                  maxLength={260}
                  value={ruleCustomMessage}
                  onChange={(e) => setRuleCustomMessage(e.target.value)}
                  placeholder="اتركه فارغاً لإظهار التعبير فقط بدون فقاعة نصية"
                  className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm"
                />
              </div>

              <div className="bg-[#F8FAFC] border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="text-xs font-extrabold text-slate-800">شروط التفعيل (اختياري)</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleCondFirstVisit}
                      onChange={(e) => setRuleCondFirstVisit(e.target.checked)}
                      className="w-4 h-4 accent-slate-900"
                    />
                    <span>أول زيارة فقط</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleCondRequireAuth}
                      onChange={(e) => setRuleCondRequireAuth(e.target.checked)}
                      className="w-4 h-4 accent-slate-900"
                    />
                    <span>للمسجلين فقط</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={ruleCondUntilFinished}
                      onChange={(e) => setRuleCondUntilFinished(e.target.checked)}
                      className="w-4 h-4 accent-slate-900"
                    />
                    <span>حتى انتهاء العملية</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      بادئة المسار (Route Prefix)
                    </label>
                    <input
                      type="text"
                      dir="ltr"
                      value={ruleCondRoutePrefix}
                      onChange={(e) => setRuleCondRoutePrefix(e.target.value)}
                      placeholder="/packages أو /dashboard"
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      ثواني الخمول (لحدث user_inactive)
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={3600}
                      value={ruleCondInactivitySec}
                      onChange={(e) => setRuleCondInactivitySec(e.target.value)}
                      placeholder="90"
                      className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 cursor-pointer">
                <span className="text-xs font-bold text-slate-800">تفعيل هذه القاعدة</span>
                <input
                  type="checkbox"
                  checked={ruleActive}
                  onChange={(e) => setRuleActive(e.target.checked)}
                  className="w-4 h-4 accent-slate-900"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRuleModalOpen(false)}
                  className="px-4 min-h-[40px] rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingRule}
                  className="px-5 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-50"
                >
                  {savingRule ? 'جارٍ الحفظ...' : 'حفظ القاعدة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

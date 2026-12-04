import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Image as ImageIcon,
  Save,
  Send,
  Trash2,
  Volume2,
  Sparkles,
  CheckCircle2,
  Eye,
  EyeOff,
  Smartphone,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning.ts';
import { adminFetch } from '../../lib/adminApi.ts';
import { formatArabicDateTime } from '../../lib/format.ts';
import { playNotificationSound } from '../../lib/notificationSound.ts';
import { ImageUploadField } from '../../components/admin/ImageUploadField.tsx';
import {
  AdminPageHeader,
  CollapsibleSection,
  EmptyState,
  LoadingState,
  StickyActionBar,
} from '../../components/admin/ui/index.ts';
import {
  NotificationItem,
  NotificationKind,
  NotificationRecipient,
  NotificationTone,
} from '../../types/daleel.ts';

const RECIPIENT_LABELS: Record<NotificationRecipient, string> = {
  customer: 'العملاء والزوار',
  admin: 'الإدارة فقط',
  all: 'العملاء والإدارة',
};

const KIND_LABELS: Record<NotificationKind, string> = {
  announcement: 'إعلان / تنبيه عام',
  offer_new: 'عرض وتخفيض',
  ad_new: 'إعلان جديد',
  request_new: 'طلب عميل',
  message_new: 'رسالة تواصل',
};

const MANAGED_SETTING_KEYS = [
  'main_logo',
  'mini_logo',
  'admin_login_logo',
  'app_splash_logo',
  'app_icon_url',
  'favicon_url',
  'og_image',
  'app_splash_enabled',
  'app_splash_title',
  'app_splash_subtitle',
  'app_splash_bg',
  'notifications_customer_sound',
  'notifications_admin_sound',
  'notifications_auto_on_ad',
  'notifications_auto_on_offer',
  'notifications_sound_tone',
] as const;

export function AdminIconsNotificationsView() {
  const { getFreshToken } = useAuth();
  const { refreshBootstrap } = usePlatform();
  const { showToast, confirm } = useToast();

  const [subTab, setSubTab] = useState<'icons' | 'notifications'>('icons');
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  const [settingsMap, setSettingsMap] = useState<Record<string, string>>({});
  const [savedSnapshot, setSavedSnapshot] = useState('');

  const [notifItems, setNotifItems] = useState<NotificationItem[]>([]);
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifRecipient, setNotifRecipient] = useState<NotificationRecipient>('customer');
  const [notifKind, setNotifKind] = useState<NotificationKind>('announcement');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifLinkUrl, setNotifLinkUrl] = useState('');
  const [notifPlaySound, setNotifPlaySound] = useState(true);

  const buildSnapshot = (map: Record<string, string>) => {
    const picked: Record<string, string> = {};
    for (const k of MANAGED_SETTING_KEYS) {
      picked[k] = map[k] ?? '';
    }
    return JSON.stringify(picked);
  };

  const currentSnapshot = useMemo(() => buildSnapshot(settingsMap), [settingsMap]);
  const isDirty = Boolean(savedSnapshot) && currentSnapshot !== savedSnapshot;
  useUnsavedChangesWarning(isDirty);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [settingsRes, notifsRes] = await Promise.all([
        adminFetch<{ settings: Record<string, string> }>('/api/admin/settings', getFreshToken),
        adminFetch<{ items: NotificationItem[] }>('/api/admin/notifications', getFreshToken),
      ]);
      const map = settingsRes.settings || {};
      setSettingsMap(map);
      setSavedSnapshot(buildSnapshot(map));
      setNotifItems(notifsRes.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحميل إعدادات الأيقونات والإشعارات', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const setField = (key: string, value: string) => {
    setSettingsMap((prev) => ({ ...prev, [key]: value }));
  };

  const applyMainLogoEverywhere = () => {
    const baseLogo =
      settingsMap.main_logo?.trim() ||
      settingsMap.app_icon_url?.trim() ||
      settingsMap.admin_login_logo?.trim();
    if (!baseLogo) {
      showToast(
        'يرجى رفع أو إدخال الشعار الرئيسي أولاً ثم الضغط على تطبيق الشعار على جميع الأماكن',
        'error'
      );
      return;
    }
    setSettingsMap((prev) => ({
      ...prev,
      main_logo: baseLogo,
      mini_logo: baseLogo,
      admin_login_logo: baseLogo,
      app_splash_logo: baseLogo,
      app_icon_url: baseLogo,
      favicon_url: baseLogo,
    }));
    showToast('تم تعميم الشعار على جميع الأماكن — اضغط حفظ لتثبيت التغييرات', 'success');
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const latest = await adminFetch<{ settings: Record<string, string> }>(
        '/api/admin/settings',
        getFreshToken
      );

      const payloadSettings: Record<string, string> = {
        ...(latest.settings || {}),
      };
      for (const k of MANAGED_SETTING_KEYS) {
        if (settingsMap[k] !== undefined) {
          payloadSettings[k] = settingsMap[k];
        }
      }

      await adminFetch('/api/admin/settings', getFreshToken, {
        method: 'PUT',
        body: JSON.stringify({ settings: payloadSettings }),
      });
      setSavedSnapshot(currentSnapshot);
      await refreshBootstrap();
      showToast('تم حفظ إعدادات الشعارات والأيقونات والإشعارات بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حفظ الإعدادات', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingNotif(true);
    try {
      await adminFetch('/api/admin/notifications', getFreshToken, {
        method: 'POST',
        body: JSON.stringify({
          recipientType: notifRecipient,
          notificationType: notifKind,
          title: notifTitle.trim(),
          body: notifBody.trim(),
          linkUrl: notifLinkUrl.trim() || null,
          playSound: notifPlaySound,
          isActive: true,
        }),
      });
      setNotifTitle('');
      setNotifBody('');
      setNotifLinkUrl('');
      showToast('تم إرسال الإشعار بنجاح', 'success');
      if (notifPlaySound) {
        const tone = (settingsMap.notifications_sound_tone as NotificationTone) || 'chime';
        playNotificationSound(tone);
      }
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'تعذر إرسال الإشعار', 'error');
    } finally {
      setSendingNotif(false);
    }
  };

  const toggleNotifActive = async (item: NotificationItem) => {
    try {
      await adminFetch(`/api/admin/notifications/${item.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !item.isActive }),
      });
      setNotifItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isActive: !item.isActive } : n))
      );
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث الإشعار', 'error');
    }
  };

  const deleteNotif = async (item: NotificationItem) => {
    const ok = await confirm({
      title: 'حذف الإشعار',
      message: `هل تريد حذف الإشعار «${item.title}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/notifications/${item.id}`, getFreshToken, {
        method: 'DELETE',
      });
      setNotifItems((prev) => prev.filter((n) => n.id !== item.id));
      showToast('تم حذف الإشعار', 'success');
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الإشعار', 'error');
    }
  };

  const currentTone: NotificationTone =
    settingsMap.notifications_sound_tone === 'bell' ||
    settingsMap.notifications_sound_tone === 'soft'
      ? settingsMap.notifications_sound_tone
      : 'chime';

  if (loading) {
    return <LoadingState rows={5} />;
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="إدارة الأيقونات والإشعارات"
        description="تغيير شعار المنصة في جميع الأماكن (الدخول، التطبيق، المتصفح)، وضبط وبث الإشعارات الصوتية للعملاء والإدارة."
        actions={
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 gap-1">
            <button
              type="button"
              onClick={() => setSubTab('icons')}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                subTab === 'icons'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>الشعارات والأيقونات</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('notifications')}
              className={`inline-flex items-center gap-1.5 px-3.5 min-h-[40px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                subTab === 'notifications'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>الإشعارات الصوتية</span>
            </button>
          </div>
        }
      />

      {subTab === 'icons' ? (
        <div className="space-y-4">
          {/* Quick Apply Everywhere Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={
                  settingsMap.main_logo ||
                  '/assets/aistudio/1796372444639_3f618798.png'
                }
                alt="الشعار الحالي"
                className="w-12 h-12 rounded-xl border border-slate-200 object-contain bg-[#F8FAFC] p-1 shrink-0"
                referrerPolicy="no-referrer"
              />
              <div className="min-w-0">
                <div className="font-display text-sm font-bold text-slate-900">
                  توحيد شعار المنصة في جميع الأماكن
                </div>
                <p className="text-xs text-slate-500">
                  ارفع الشعار الرئيسي ثم اضغط لتعميمه تلقائياً على شاشة دخول الإدارة، أيقونة التطبيق، المتصفح، وشاشة الدخول.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={applyMainLogoEverywhere}
                className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-slate-900 text-xs font-bold whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>تطبيق الشعار على جميع الأماكن</span>
              </button>
              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="inline-flex items-center gap-1.5 px-5 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold disabled:opacity-60 whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ الأيقونات'}</span>
              </button>
            </div>
          </div>

          <CollapsibleSection
            title="تخصيص الشعار والأيقونة لكل موضع"
            subtitle="الشعار الرئيسي، المصغر، دخول الإدارة، أيقونة التطبيق PWA، وشاشة البداية."
            icon={ImageIcon}
            defaultOpen={true}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <ImageUploadField
                label="الشعار الرئيسي للمنصة (الهيدر والتذييل)"
                value={settingsMap.main_logo || ''}
                onChange={(url) => setField('main_logo', url)}
              />
              <ImageUploadField
                label="الشعار المصغر (القوائم السريعة ولوحة الإدارة)"
                value={settingsMap.mini_logo || ''}
                onChange={(url) => setField('mini_logo', url)}
              />
              <ImageUploadField
                label="شعار صفحة تسجيل دخول الإدارة"
                value={settingsMap.admin_login_logo || ''}
                onChange={(url) => setField('admin_login_logo', url)}
              />
              <ImageUploadField
                label="أيقونة التطبيق المثبت على الهاتف (PWA App Icon)"
                value={settingsMap.app_icon_url || ''}
                onChange={(url) => setField('app_icon_url', url)}
              />
              <ImageUploadField
                label="شعار شاشة دخول التطبيق (Splash Screen)"
                value={settingsMap.app_splash_logo || ''}
                onChange={(url) => setField('app_splash_logo', url)}
              />
              <ImageUploadField
                label="أيقونة المتصفح (Favicon)"
                value={settingsMap.favicon_url || ''}
                onChange={(url) => setField('favicon_url', url)}
              />
              <ImageUploadField
                label="صورة المشاركة الاجتماعية (Open Graph)"
                value={settingsMap.og_image || ''}
                onChange={(url) => setField('og_image', url)}
              />
            </div>
          </CollapsibleSection>

          <CollapsibleSection
            title="إعدادات شاشة الترحيب (Splash Screen)"
            subtitle="تفعيل وتخصيص الشاشة الترحيبية الوحيدة عند فتح التطبيق."
            icon={Smartphone}
            defaultOpen={false}
          >
            <div className="space-y-4">
              <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer min-h-[44px]">
                <input
                  type="checkbox"
                  checked={settingsMap.app_splash_enabled === 'true'}
                  onChange={(e) =>
                    setField('app_splash_enabled', e.target.checked ? 'true' : 'false')
                  }
                />
                <span>تفعيل شاشة الدخول الترحيبية (الوحيدة عند فتح التطبيق)</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#F8FAFC] border border-slate-200 rounded-xl p-3.5 sm:p-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    عنوان شاشة الترحيب (اختياري)
                  </label>
                  <input
                    type="text"
                    value={settingsMap.app_splash_title || ''}
                    onChange={(e) => setField('app_splash_title', e.target.value)}
                    placeholder={settingsMap.site_name || 'دليل | DALEEL'}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    النص الترحيبي أسفل الشعار
                  </label>
                  <input
                    type="text"
                    value={settingsMap.app_splash_subtitle || ''}
                    onChange={(e) => setField('app_splash_subtitle', e.target.value)}
                    placeholder={settingsMap.site_slogan || 'دليلك للإعلانات والفرص والخدمات'}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    لون خلفية شاشة الترحيب
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={settingsMap.app_splash_bg || '#FFFFFF'}
                      onChange={(e) => setField('app_splash_bg', e.target.value)}
                      className="w-11 h-11 rounded-lg border border-slate-200 cursor-pointer bg-white shrink-0"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={settingsMap.app_splash_bg || '#FFFFFF'}
                      onChange={(e) => setField('app_splash_bg', e.target.value)}
                      className="flex-1 h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>
          </CollapsibleSection>

          <CollapsibleSection
            title="معاينة مواضع الظهور الحالية"
            subtitle="كيف يظهر الشعار عبر نقاط الدخول والتطبيق."
            defaultOpen={true}
          >
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              {[
                {
                  label: 'شعار المنصة',
                  src:
                    settingsMap.main_logo ||
                    '/assets/aistudio/1796372444639_3f618798.png',
                },
                {
                  label: 'دخول الإدارة',
                  src:
                    settingsMap.admin_login_logo ||
                    settingsMap.main_logo ||
                    '/assets/aistudio/1796372444639_3f618798.png',
                },
                {
                  label: 'أيقونة التطبيق',
                  src:
                    settingsMap.app_icon_url ||
                    settingsMap.main_logo ||
                    '/assets/aistudio/1796372444639_3f618798.png',
                },
                {
                  label: 'شاشة الدخول',
                  src:
                    settingsMap.app_splash_logo ||
                    settingsMap.main_logo ||
                    '/assets/aistudio/1796372444639_3f618798.png',
                },
              ].map((preview) => (
                <div
                  key={preview.label}
                  className="p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 flex flex-col items-center gap-2"
                >
                  <img
                    src={preview.src}
                    alt={preview.label}
                    className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-100 p-1"
                    referrerPolicy="no-referrer"
                  />
                  <span className="text-[11px] font-bold text-slate-700">{preview.label}</span>
                </div>
              ))}
            </div>
          </CollapsibleSection>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Broadcast Instant Notification */}
          <CollapsibleSection
            title="إرسال إشعار صوتي فوري مع إظهار المحتوى"
            subtitle="إرسال تنبيه فوري للعملاء أو للإدارة مع خيار تشغيل نغمة الإشعار."
            icon={Send}
            defaultOpen={true}
          >
            <form onSubmit={handleSendNotification} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المستلمون</label>
                  <select
                    value={notifRecipient}
                    onChange={(e) => setNotifRecipient(e.target.value as NotificationRecipient)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  >
                    <option value="customer">العملاء والزوار</option>
                    <option value="admin">الإدارة فقط</option>
                    <option value="all">العملاء والإدارة معاً</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">تصنيف الإشعار</label>
                  <select
                    value={notifKind}
                    onChange={(e) => setNotifKind(e.target.value as NotificationKind)}
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  >
                    <option value="announcement">تنبيه / إعلان عام</option>
                    <option value="offer_new">عرض وخصم جديد</option>
                    <option value="ad_new">إعلان جديد</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    رابط التوجيه (اختياري)
                  </label>
                  <input
                    type="text"
                    value={notifLinkUrl}
                    onChange={(e) => setNotifLinkUrl(e.target.value)}
                    placeholder="/offers أو /ads"
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عنوان الإشعار *</label>
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="مثال: تخفيضات نهاية الأسبوع بدأت الآن!"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  محتوى الإشعار الكامل (يظهر مباشرة في نافذة التنبيه) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={notifBody}
                  onChange={(e) => setNotifBody(e.target.value)}
                  placeholder="اكتب نص الإشعار الذي سيظهر للعميل مع التنبيه الصوتي..."
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={notifPlaySound}
                    onChange={(e) => setNotifPlaySound(e.target.checked)}
                  />
                  <span>تشغيل تنبيه صوتي عند وصول هذا الإشعار</span>
                </label>

                <button
                  type="submit"
                  disabled={sendingNotif}
                  className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  <span>{sendingNotif ? 'جاري الإرسال...' : 'إرسال الإشعار الآن'}</span>
                </button>
              </div>
            </form>
          </CollapsibleSection>

          {/* Sound & Auto-Notification Preferences */}
          <CollapsibleSection
            title="إعدادات الصوت والتنبيهات التلقائية"
            subtitle="اختيار النغمة الصوتية وضبط الإشعارات التلقائية عند نشر إعلان أو عرض."
            icon={Volume2}
            defaultOpen={false}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2">
              <p className="text-xs text-slate-500">
                تصل الإشعارات بنغمة صوتية مع إظهار محتوى الإشعار للعميل والإدارة فور وصول أي حدث جديد.
              </p>
              <button
                type="button"
                onClick={() => {
                  const ok = playNotificationSound(currentTone);
                  if (!ok) showToast('تعذر تشغيل الصوت في هذا المتصفح', 'error');
                }}
                className="inline-flex items-center gap-1.5 px-4 min-h-[44px] rounded-xl bg-[#F1F5F9] hover:bg-slate-200 text-slate-900 text-xs font-bold whitespace-nowrap self-start sm:self-auto"
              >
                <Volume2 className="w-4 h-4" />
                <span>تجربة نغمة الإشعار</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer min-h-[48px]">
                <input
                  type="checkbox"
                  checked={settingsMap.notifications_customer_sound !== 'false'}
                  onChange={(e) =>
                    setField('notifications_customer_sound', e.target.checked ? 'true' : 'false')
                  }
                />
                <span>تشغيل الصوت للعملاء عند وصول إشعار جديد</span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer min-h-[48px]">
                <input
                  type="checkbox"
                  checked={settingsMap.notifications_admin_sound !== 'false'}
                  onChange={(e) =>
                    setField('notifications_admin_sound', e.target.checked ? 'true' : 'false')
                  }
                />
                <span>تشغيل الصوت للإدارة عند ورود طلب أو رسالة</span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer min-h-[48px]">
                <input
                  type="checkbox"
                  checked={settingsMap.notifications_auto_on_ad !== 'false'}
                  onChange={(e) =>
                    setField('notifications_auto_on_ad', e.target.checked ? 'true' : 'false')
                  }
                />
                <span>إرسال إشعار تلقائي للعملاء عند نشر إعلان جديد</span>
              </label>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs sm:text-sm font-bold text-slate-900 cursor-pointer min-h-[48px]">
                <input
                  type="checkbox"
                  checked={settingsMap.notifications_auto_on_offer !== 'false'}
                  onChange={(e) =>
                    setField('notifications_auto_on_offer', e.target.checked ? 'true' : 'false')
                  }
                />
                <span>إرسال إشعار تلقائي للعملاء عند إضافة عرض أو خصم</span>
              </label>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-2">
              <div className="w-full sm:w-72">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نغمة الإشعار الصوتية
                </label>
                <select
                  value={currentTone}
                  onChange={(e) => setField('notifications_sound_tone', e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm"
                >
                  <option value="chime">نغمة واضحة متدرجة (Chime)</option>
                  <option value="bell">رنة جرس دافئة (Bell)</option>
                  <option value="soft">نغمة ناعمة هادئة (Soft)</option>
                </select>
              </div>

              <button
                type="button"
                disabled={savingSettings}
                onClick={handleSaveSettings}
                className="inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ إعدادات الصوت والتنبيهات'}</span>
              </button>
            </div>
          </CollapsibleSection>

          {/* Notifications Log */}
          {notifItems.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="لا توجد إشعارات مسجلة حتى الآن"
              description="استخدم نموذج الإرسال أعلاه لبث أول تنبيه فوري للعملاء أو للإدارة."
            />
          ) : (
            <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3.5 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-slate-700" />
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    سجل الإشعارات ({notifItems.length})
                  </h3>
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {notifItems.map((n) => (
                  <div
                    key={n.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-bold text-slate-900">
                          {RECIPIENT_LABELS[n.recipientType]}
                        </span>
                        <span>·</span>
                        <span>{KIND_LABELS[n.notificationType] || n.notificationType}</span>
                        <span>·</span>
                        <span className="tabular-nums">{formatArabicDateTime(n.createdAt)}</span>
                        {n.playSound && (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                              <Volume2 className="w-3 h-3" /> صوتي
                            </span>
                          </>
                        )}
                      </div>
                      <div className="font-display text-sm font-bold text-slate-900">{n.title}</div>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {n.body}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => toggleNotifActive(n)}
                        className={`inline-flex items-center gap-1 px-3 min-h-[44px] rounded-xl border text-xs font-bold ${
                          n.isActive
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        {n.isActive ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{n.isActive ? 'نشط' : 'مخفي'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNotif(n)}
                        aria-label={`حذف ${n.title}`}
                        className="min-w-[44px] min-h-[44px] rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      <StickyActionBar
        visible={isDirty}
        aboveBottomNav
        statusText="لديك تعديلات غير محفوظة في الشعارات أو إعدادات التنبيهات"
      >
        <button
          type="button"
          disabled={savingSettings}
          onClick={handleSaveSettings}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 min-h-[44px] rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>{savingSettings ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
        </button>
      </StickyActionBar>
    </div>
  );
}

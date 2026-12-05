import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bell, Volume2, VolumeX, X, CheckCheck, ExternalLink } from 'lucide-react';
import { NotificationItem, NotificationTone } from '../../types/daleel.ts';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useRouter } from '../../lib/router.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { parseJsonResponse, resolveApiUrl } from '../../lib/http.ts';
import { formatArabicDateTime, safeExternalHref } from '../../lib/format.ts';
import {
  initSoundUnlockListener,
  isSoundMutedLocally,
  playNotificationSound,
  setSoundMutedLocally,
} from '../../lib/notificationSound.ts';

function readIdsSet(storageKey: string): Set<number> {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(Number).filter((n) => !Number.isNaN(n))) : new Set();
  } catch {
    return new Set();
  }
}

function writeIdsSet(storageKey: string, ids: Set<number>) {
  try {
    const trimmed = Array.from(ids).slice(-120);
    localStorage.setItem(storageKey, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

const KIND_LABELS: Record<string, string> = {
  ad_new: 'إعلان جديد',
  offer_new: 'عرض وتخفيض',
  request_new: 'طلب عميل',
  message_new: 'رسالة جديدة',
  announcement: 'تنبيه عام',
};

export function NotificationBell({
  mode,
  onAdminNavigateTab,
}: {
  mode: 'customer' | 'admin';
  onAdminNavigateTab?: (tabKey: string) => void;
}) {
  const { settings } = usePlatform();
  const { getFreshToken } = useAuth();
  const { navigate } = useRouter();

  const seenKey = `daleel_notif_seen_${mode}`;
  const readKey = `daleel_notif_read_${mode}`;

  const [items, setItems] = useState<NotificationItem[]>([]);
  const [open, setOpen] = useState(false);
  const [muted, setMuted] = useState(() => isSoundMutedLocally(mode));
  const [readIds, setReadIds] = useState<Set<number>>(() => readIdsSet(readKey));
  const [liveAlert, setLiveAlert] = useState<NotificationItem | null>(null);

  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<number>>(readIdsSet(seenKey));
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const liveTimerRef = useRef<number | null>(null);

  const tone: NotificationTone =
    settings.notifications_sound_tone === 'bell' || settings.notifications_sound_tone === 'soft'
      ? settings.notifications_sound_tone
      : 'chime';

  const platformSoundEnabled =
    mode === 'admin'
      ? settings.notifications_admin_sound !== 'false'
      : settings.notifications_customer_sound !== 'false';

  useEffect(() => {
    initSoundUnlockListener();
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  const showLivePopup = useCallback((item: NotificationItem) => {
    setLiveAlert(item);
    if (liveTimerRef.current) window.clearTimeout(liveTimerRef.current);
    liveTimerRef.current = window.setTimeout(() => {
      setLiveAlert(null);
    }, 8000);
  }, []);

  const fetchNotifications = useCallback(async () => {
    try {
      let list: NotificationItem[] = [];
      if (mode === 'admin') {
        const res = await adminFetch<{ items: NotificationItem[] }>(
          '/api/admin/notifications',
          getFreshToken,
          {},
          { silent: true }
        );
        list = (res.items || []).filter(
          (n) => n.recipientType === 'admin' || n.recipientType === 'all'
        );
      } else {
        const res = await fetch(resolveApiUrl('/api/public/notifications'), { cache: 'no-store' });
        if (!res.ok) return;
        const json = await parseJsonResponse<any>(res, undefined, { silent: true }).catch(() => null);
        if (!json) return;
        list = Array.isArray(json?.items) ? json.items : [];
      }

      setItems(list);

      if (!initializedRef.current) {
        initializedRef.current = true;
        // Mark historical items on initial mount so page open doesn't burst old audio
        const recentThreshold = Date.now() - 45_000;
        let playedOnFirstLoad = false;
        for (const item of list) {
          const createdMs = new Date(item.createdAt).getTime();
          if (!seenIdsRef.current.has(item.id)) {
            seenIdsRef.current.add(item.id);
            if (!playedOnFirstLoad && createdMs > recentThreshold) {
              playedOnFirstLoad = true;
              showLivePopup(item);
              if (item.playSound && platformSoundEnabled && !muted) {
                playNotificationSound(tone);
              }
            }
          }
        }
        writeIdsSet(seenKey, seenIdsRef.current);
        return;
      }

      const newlyArrived = list.filter((item) => !seenIdsRef.current.has(item.id));
      if (newlyArrived.length > 0) {
        for (const item of newlyArrived) {
          seenIdsRef.current.add(item.id);
        }
        writeIdsSet(seenKey, seenIdsRef.current);

        const newest = newlyArrived[0];
        showLivePopup(newest);
        if (newest.playSound && platformSoundEnabled && !muted) {
          playNotificationSound(tone);
        }
      }
    } catch {
      // silent background polling resilience
    }
  }, [getFreshToken, mode, muted, platformSoundEnabled, seenKey, showLivePopup, tone]);

  useEffect(() => {
    fetchNotifications();
    const timer = window.setInterval(fetchNotifications, 15000);
    const onFocus = () => fetchNotifications();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [fetchNotifications]);

  const markAsRead = (id: number) => {
    setReadIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      writeIdsSet(readKey, next);
      return next;
    });
  };

  const markAllRead = () => {
    const next = new Set(readIds);
    for (const item of items) next.add(item.id);
    setReadIds(next);
    writeIdsSet(readKey, next);
  };

  const toggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      setSoundMutedLocally(mode, next);
      if (!next) {
        playNotificationSound(tone);
      }
      return next;
    });
  };

  const handleNotificationClick = (item: NotificationItem) => {
    markAsRead(item.id);
    setOpen(false);
    setLiveAlert(null);

    if (mode === 'admin' && onAdminNavigateTab) {
      if (item.notificationType === 'request_new') {
        onAdminNavigateTab('requests');
        return;
      }
      if (item.notificationType === 'message_new') {
        onAdminNavigateTab('messages');
        return;
      }
      if (item.notificationType === 'offer_new') {
        onAdminNavigateTab('offers');
        return;
      }
    }

    const href = safeExternalHref(item.linkUrl);
    if (href) {
      if (href.startsWith('http')) {
        window.location.href = href;
      } else {
        navigate(href);
      }
    }
  };

  const unreadCount = items.filter((item) => !readIds.has(item.id)).length;

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`الإشعارات (${unreadCount} غير مقروء)`}
        className="relative min-w-[40px] min-h-[40px] rounded-xl border border-slate-200 bg-white hover:bg-[#F1F5F9] text-slate-800 flex items-center justify-center transition-colors"
      >
        <Bell className="w-4 h-4 sm:w-[18px] sm:h-[18px]" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-900 text-white text-[10px] font-extrabold flex items-center justify-center tabular-nums shadow-xs">
            {unreadCount > 9 ? '+9' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel showing full notification content & sound controls */}
      {open && (
        <div
          className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:left-0 top-16 sm:top-12 sm:w-96 z-50 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
          role="dialog"
          aria-label="قائمة الإشعارات"
        >
          <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
            <div>
              <div className="font-display text-sm font-extrabold text-slate-900">
                الإشعارات والتنبيهات
              </div>
              <div className="text-[11px] text-slate-500">
                {unreadCount > 0 ? `لديك ${unreadCount} إشعار غير مقروء` : 'جميع الإشعارات مقروءة'}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                title={muted ? 'تشغيل صوت الإشعارات' : 'كتم صوت الإشعارات'}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
                  muted
                    ? 'bg-white border-slate-200 text-slate-500'
                    : 'bg-slate-900 border-slate-900 text-white'
                }`}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                <span>{muted ? 'صامت' : 'الصوت'}</span>
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  title="تحديد الكل كمقروء"
                  className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-200"
                >
                  <CheckCheck className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {items.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                لا توجد إشعارات حالياً.
              </div>
            ) : (
              items.map((item) => {
                const isRead = readIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`w-full text-right p-3.5 sm:p-4 transition-colors hover:bg-[#F8FAFC] flex items-start gap-3 ${
                      isRead ? 'bg-white' : 'bg-slate-50/90'
                    }`}
                  >
                    <div className="pt-1.5 shrink-0">
                      <span
                        className={`block w-2 h-2 rounded-full ${
                          isRead ? 'bg-slate-200' : 'bg-slate-900'
                        }`}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="font-bold text-slate-700">
                          {KIND_LABELS[item.notificationType] || 'إشعار'}
                        </span>
                        <span className="tabular-nums">{formatArabicDateTime(item.createdAt)}</span>
                      </div>
                      <div className="font-display text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                        {item.title}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {item.body}
                      </p>
                      {item.linkUrl && (
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-900 pt-0.5">
                          <span>عرض التفاصيل</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Incoming Live Sound Notification Card showing Content */}
      {liveAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-16 sm:top-20 left-3 right-3 sm:right-auto sm:left-6 sm:w-96 z-50 bg-slate-900 text-white rounded-2xl border border-slate-700 shadow-2xl p-4 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0 mt-0.5">
            <Volume2 className="w-4 h-4 text-white" />
          </div>
          <button
            type="button"
            onClick={() => handleNotificationClick(liveAlert)}
            className="flex-1 min-w-0 text-right space-y-1"
          >
            <div className="text-[11px] text-slate-300 font-medium">
              {KIND_LABELS[liveAlert.notificationType] || 'إشعار جديد'}
            </div>
            <div className="font-display text-sm font-extrabold text-white leading-snug">
              {liveAlert.title}
            </div>
            <div className="text-xs text-slate-200 line-clamp-3 leading-relaxed">
              {liveAlert.body}
            </div>
          </button>
          <button
            type="button"
            onClick={() => setLiveAlert(null)}
            aria-label="إغلاق التنبيه"
            className="p-1 text-slate-300 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}

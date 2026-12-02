import React, { useCallback, useEffect, useState } from 'react';
import { Trash2, ArrowUpLeft, ArrowRight, CheckCircle2, MailOpen, Mail } from 'lucide-react';
import { AdRequestItem, ContactMessageItem, RequestStatus } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { formatArabicDateTime, REQUEST_STATUS_LABELS } from '../../lib/format.ts';

export function AdminRequestsView({ onConvertedToAd }: { onConvertedToAd: () => void }) {
  const { getFreshToken } = useAuth();
  const { showToast, confirm } = useToast();

  const [requests, setRequests] = useState<AdRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<AdRequestItem | null>(null);
  const [notes, setNotes] = useState('');
  const [status, setStatus] = useState<RequestStatus>('new');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: AdRequestItem[] }>('/api/admin/requests', getFreshToken);
      setRequests(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب الطلبات', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openItem = (r: AdRequestItem) => {
    setSelected(r);
    setNotes(r.adminNotes || '');
    setStatus(r.status);
  };

  const handleSaveUpdate = async () => {
    if (!selected) return;
    try {
      const res = await adminFetch<{ request: AdRequestItem; message: string }>(
        `/api/admin/requests/${selected.id}`,
        getFreshToken,
        {
          method: 'PATCH',
          body: JSON.stringify({ status, adminNotes: notes }),
        }
      );
      showToast(res.message, 'success');
      setSelected(res.request);
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث الطلب', 'error');
    }
  };

  const handleConvert = async (r: AdRequestItem) => {
    const ok = await confirm({
      title: 'تحويل الطلب إلى إعلان',
      message: `سيتم إنشاء مسودة إعلان جديدة من طلب العميل «${r.customerName}» وتحديث حالة الطلب إلى مكتمل.`,
      confirmText: 'تحويل الآن',
    });
    if (!ok) return;
    try {
      const res = await adminFetch<{ message: string }>(
        `/api/admin/requests/${r.id}/convert`,
        getFreshToken,
        { method: 'POST' }
      );
      showToast(res.message, 'success');
      setSelected(null);
      load();
      onConvertedToAd();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحويل الطلب', 'error');
    }
  };

  const handleDelete = async (r: AdRequestItem) => {
    const ok = await confirm({
      title: 'حذف الطلب',
      message: `هل تريد حذف طلب العميل «${r.customerName}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/requests/${r.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف الطلب', 'success');
      if (selected?.id === r.id) setSelected(null);
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الطلب', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900">
          طلبات نشر الإعلانات (أعلن معنا)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          مراجعة طلبات العملاء، تحديث حالات المتابعة، إضافة ملاحظات داخلية، وتحويل الطلبات المعتمدة إلى إعلانات.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className={`lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden ${
            selected ? 'hidden lg:block' : 'block'
          }`}
        >
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">جاري التحميل...</div>
          ) : requests.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">لا توجد طلبات واردة حالياً.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {requests.map((r) => (
                <div
                  key={r.id}
                  onClick={() => openItem(r)}
                  className={`p-4 min-h-[64px] cursor-pointer transition-colors flex items-center justify-between gap-4 ${
                    selected?.id === r.id ? 'bg-slate-100/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      <span className="tabular-nums text-slate-400">#{r.id}</span>
                      <span className="truncate">{r.customerName}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 truncate">
                      {r.advertisementType} · {r.phone} · {formatArabicDateTime(r.createdAt)}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap shrink-0 ${
                      r.status === 'new'
                        ? 'text-slate-900'
                        : r.status === 'approved' || r.status === 'completed'
                        ? 'text-emerald-700'
                        : r.status === 'rejected'
                        ? 'text-red-600'
                        : 'text-amber-700'
                    }`}
                  >
                    {REQUEST_STATUS_LABELS[r.status]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div
          className={`lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 ${
            selected ? 'block' : 'hidden lg:block'
          }`}
        >
          {!selected ? (
            <div className="py-12 text-center text-xs text-slate-400">
              اختر طلباً من القائمة لعرض تفاصيله ومعالجته.
            </div>
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="lg:hidden inline-flex items-center gap-1.5 px-3 min-h-[38px] rounded-xl bg-[#F1F5F9] text-slate-800 text-xs font-bold"
              >
                <ArrowRight className="w-4 h-4" />
                <span>العودة لقائمة الطلبات</span>
              </button>

              <div className="flex items-center justify-between border-b border-slate-100 pb-3 gap-2">
                <h3 className="font-display text-base font-bold text-slate-900 truncate">
                  طلب #{selected.id} — {selected.customerName}
                </h3>
                <button
                  type="button"
                  onClick={() => handleDelete(selected)}
                  aria-label="حذف الطلب"
                  className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="text-xs space-y-1.5 text-slate-600">
                <div>
                  <span className="font-bold text-slate-800">الهاتف:</span>{' '}
                  <a href={`tel:${selected.phone}`} dir="ltr" className="underline">
                    {selected.phone}
                  </a>
                </div>
                <div>
                  <span className="font-bold text-slate-800">النوع المطلوب:</span>{' '}
                  {selected.advertisementType}
                </div>
                <div>
                  <span className="font-bold text-slate-800">وسيلة التواصل المفضلة:</span>{' '}
                  {selected.preferredContact === 'whatsapp'
                    ? 'واتساب'
                    : selected.preferredContact === 'phone'
                    ? 'اتصال هاتفي'
                    : 'بريد إلكتروني'}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                {selected.requestDescription}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">حالة الطلب</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as RequestStatus)}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
                >
                  {Object.entries(REQUEST_STATUS_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ملاحظات الإدارة الداخلية
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs"
                />
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleSaveUpdate}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>حفظ الحالة والملاحظات</span>
                </button>
                {!selected.convertedAdId && (
                  <button
                    type="button"
                    onClick={() => handleConvert(selected)}
                    className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#F1F5F9] hover:bg-slate-200 border border-slate-200 text-slate-900 text-xs font-bold"
                  >
                    <ArrowUpLeft className="w-4 h-4" />
                    <span>تحويل إلى إعلان</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function AdminMessagesView() {
  const { getFreshToken } = useAuth();
  const { showToast, confirm } = useToast();
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<{ items: ContactMessageItem[] }>(
        '/api/admin/messages',
        getFreshToken
      );
      setMessages(res.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب الرسائل', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleRead = async (m: ContactMessageItem) => {
    try {
      await adminFetch(`/api/admin/messages/${m.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ isRead: !m.isRead }),
      });
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث الرسالة', 'error');
    }
  };

  const handleDelete = async (m: ContactMessageItem) => {
    const ok = await confirm({
      title: 'حذف الرسالة',
      message: `هل تريد حذف رسالة «${m.subject}»؟`,
      confirmText: 'حذف',
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`/api/admin/messages/${m.id}`, getFreshToken, { method: 'DELETE' });
      showToast('تم حذف الرسالة', 'success');
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر حذف الرسالة', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-extrabold text-[#172554]">رسائل تواصل معنا</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          استعراض الرسائل والاستفسارات المرسلة من صفحة تواصل معنا.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">جاري التحميل...</div>
        ) : messages.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">لا توجد رسائل واردة.</div>
        ) : (
          messages.map((m) => (
            <div key={m.id} className={`p-4 sm:p-5 space-y-2 ${!m.isRead ? 'bg-slate-50/90' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold text-sm text-slate-900">{m.subject}</div>
                  <div className="text-xs text-slate-500 mt-0.5 break-words">
                    {m.name} {m.phone ? `· ${m.phone}` : ''} {m.email ? `· ${m.email}` : ''} ·{' '}
                    {formatArabicDateTime(m.createdAt)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleRead(m)}
                    title={m.isRead ? 'تحديد كغير مقروءة' : 'تحديد كمقروءة'}
                    className="min-w-[40px] min-h-[40px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center"
                  >
                    {m.isRead ? <MailOpen className="w-4 h-4" /> : <Mail className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    aria-label="حذف الرسالة"
                    className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {m.message}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

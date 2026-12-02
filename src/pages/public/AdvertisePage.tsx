import React, { useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  MessageCircle,
  Phone,
  ShieldCheck,
  Send,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { buildWhatsappUrl } from '../../lib/format.ts';
import { SeoHead } from '../../components/common/SeoHead.tsx';

export function AdvertisePage() {
  const { settings } = usePlatform();
  const { showToast } = useToast();

  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [advertisementType, setAdvertisementType] = useState('منتج');
  const [requestDescription, setRequestDescription] = useState('');
  const [preferredContact, setPreferredContact] = useState<'whatsapp' | 'phone' | 'email'>('whatsapp');
  const [submitting, setSubmitting] = useState(false);
  const [requestNumber, setRequestNumber] = useState<number | null>(null);

  const whatsappHref = buildWhatsappUrl(
    settings.contact_whatsapp,
    'مرحباً إدارة منصة دليل، أرغب في طلب نشر إعلان جديد.'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch('/api/public/ad-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          phone,
          advertisementType,
          requestDescription,
          preferredContact,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'تعذر إرسال الطلب');

      setRequestNumber(json.requestNumber);
      setCustomerName('');
      setPhone('');
      setRequestDescription('');
      showToast(json.message, 'success');
    } catch (err: any) {
      showToast(err?.message || 'حدث خطأ أثناء إرسال الطلب', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <SeoHead
        title="أعلن معنا"
        description="اطلب نشر إعلانك على منصة دليل (DALEEL). تراجع إدارة المنصة جميع الطلبات لضمان الجودة والموثوقية."
      />

      {/* Clean White/Light Gray Header */}
      <div className="bg-white border border-slate-200 text-slate-900 rounded-2xl p-8 sm:p-12 space-y-3">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold">أعلن معنا في منصة دليل</h1>
        <p className="text-slate-600 max-w-2xl text-sm sm:text-base leading-relaxed">
          للحفاظ على جودة وموثوقية المحتوى المنشور، تتم إدارة ونشر جميع الإعلانات حصرياً عبر إدارة
          المنصة. قدّم طلبك عبر النموذج التالي أو تواصل معنا مباشرة وسيتولى فريقنا مراجعة التفاصيل
          ونشر إعلانك بشكل احترافي.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* How It Works + Channels */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-slate-900">
              كيف يتم نشر إعلانك؟
            </h2>
            <ol className="space-y-4 text-sm text-slate-600">
              <li className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] border border-slate-200 text-slate-900 font-bold flex items-center justify-center shrink-0 tabular-nums">
                  1
                </span>
                <div>
                  <div className="font-bold text-slate-900">إرسال طلب الإعلان</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    املأ بيانات التواصل ونوع الإعلان ووصفاً مختصراً لما ترغب في الترويج له.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] border border-slate-200 text-slate-900 font-bold flex items-center justify-center shrink-0 tabular-nums">
                  2
                </span>
                <div>
                  <div className="font-bold text-slate-900">المراجعة والتواصل</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    يتواصل معك فريق الإدارة لتأكيد التفاصيل والصور والمدة والباقة المناسبة.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="w-7 h-7 rounded-lg bg-[#F1F5F9] border border-slate-200 text-slate-900 font-bold flex items-center justify-center shrink-0 tabular-nums">
                  3
                </span>
                <div>
                  <div className="font-bold text-slate-900">النشر والظهور للزوار</div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    يُعتمد الإعلان ويُنشر في التصنيف المناسب مع عد تنازلي وروابط تواصل مباشرة.
                  </p>
                </div>
              </li>
            </ol>

            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-slate-700" />
                <span>قنوات التواصل السريعة مع الإدارة</span>
              </div>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>التواصل عبر واتساب الإدارة</span>
                </a>
              )}
              {settings.contact_phone && (
                <a
                  href={`tel:${settings.contact_phone}`}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#F1F5F9] border border-slate-200 hover:bg-slate-200/70 text-slate-900 font-bold text-sm transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  <span dir="ltr">{settings.contact_phone}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Request Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          {requestNumber !== null ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="font-display text-2xl font-bold text-slate-900">
                تم تسجيل طلب الإعلان بنجاح
              </h2>
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F1F5F9] border border-slate-200 text-sm font-bold text-slate-900 tabular-nums">
                <ClipboardCheck className="w-4 h-4 text-slate-700" />
                <span>رقم الطلب المرجعي: #{requestNumber}</span>
              </div>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                حُفظ طلبك في نظام إدارة المنصة بحالة «جديد»، وسيتواصل معك فريقنا عبر وسيلة التواصل
                التي اخترتها.
              </p>
              <button
                type="button"
                onClick={() => setRequestNumber(null)}
                className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
              >
                إرسال طلب إعلان آخر
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-xl font-bold text-slate-900 mb-1">
                نموذج طلب نشر إعلان
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                يُرسل هذا النموذج الطلب إلى إدارة المنصة للمراجعة ولا ينشر الإعلان تلقائياً.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    اسم العميل / الجهة *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="الاسم الكامل أو اسم الشركة"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الهاتف / الجوال *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="77xxxxxxx"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    نوع الإعلان المطلوب *
                  </label>
                  <select
                    value={advertisementType}
                    onChange={(e) => setAdvertisementType(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="وظيفة">وظيفة</option>
                    <option value="منتج">منتج</option>
                    <option value="متجر">متجر / شركة</option>
                    <option value="عقار">عقار</option>
                    <option value="خدمة">خدمة</option>
                    <option value="عرض ترويجي">عرض وخصم</option>
                    <option value="بنر إعلاني">بنر / رول أب</option>
                    <option value="إعلان عام">إعلان عام</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    وسيلة التواصل المفضلة
                  </label>
                  <select
                    value={preferredContact}
                    onChange={(e) =>
                      setPreferredContact(e.target.value as 'whatsapp' | 'phone' | 'email')
                    }
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  >
                    <option value="whatsapp">واتساب</option>
                    <option value="phone">اتصال هاتفي</option>
                    <option value="email">بريد إلكتروني</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  وصف مختصر للطلب *
                </label>
                <textarea
                  required
                  rows={5}
                  value={requestDescription}
                  onChange={(e) => setRequestDescription(e.target.value)}
                  placeholder="اذكر تفاصيل الإعلان المطلوب، المدينة، السعر إن وجد، والمدة المقترحة..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري إرسال الطلب...' : 'إرسال طلب الإعلان'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

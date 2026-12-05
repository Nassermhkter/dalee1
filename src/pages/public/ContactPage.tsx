import React, { useState } from 'react';
import { Phone, Mail, MapPin, MessageCircle, Send, CheckCircle2 } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { buildWhatsappUrl, safeExternalHref } from '../../lib/format.ts';
import { SeoHead } from '../../components/common/SeoHead.tsx';
import { apiFetchJson } from '../../lib/http.ts';

export function ContactPage() {
  const { settings, socialLinks } = usePlatform();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const whatsappUrl = buildWhatsappUrl(
    settings.contact_whatsapp,
    'مرحباً إدارة منصة دليل، أود التواصل معكم.'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const json = await apiFetchJson<any>(
        '/api/public/contact',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, email, phone, subject, message }),
        },
        'تعذر إرسال الرسالة'
      );
      setSent(true);
      setName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
      showToast(json.message, 'success');
    } catch (err: any) {
      showToast(err?.message || 'حدث خطأ أثناء الإرسال', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <SeoHead
        title="تواصل معنا"
        description="تواصل مع إدارة منصة دليل عبر الهاتف أو الواتساب أو البريد الإلكتروني أو نموذج المراسلة المباشر."
      />

      <div className="max-w-2xl space-y-2">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900">
          تواصل معنا
        </h1>
        <p className="text-slate-600 text-sm sm:text-base leading-relaxed">
          نسعد باستقبال استفساراتكم وملاحظاتكم واقتراحاتكم لتطوير منصة دليل.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Direct Contact Channels */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-slate-900">قنوات التواصل المباشر</h2>

            {settings.contact_phone && (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">رقم الهاتف</div>
                  <a
                    href={`tel:${settings.contact_phone}`}
                    dir="ltr"
                    className="text-sm font-bold text-slate-900 hover:underline tabular-nums"
                  >
                    {settings.contact_phone}
                  </a>
                </div>
              </div>
            )}

            {whatsappUrl && (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">واتساب المنصة</div>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-bold text-slate-900 hover:underline"
                  >
                    بدء محادثة عبر واتساب
                  </a>
                </div>
              </div>
            )}

            {settings.contact_email && (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">البريد الإلكتروني</div>
                  <a
                    href={`mailto:${settings.contact_email}`}
                    className="text-sm font-bold text-slate-900 hover:underline"
                  >
                    {settings.contact_email}
                  </a>
                </div>
              </div>
            )}

            {settings.contact_address && (
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-slate-500">العنوان</div>
                  <p className="text-sm font-semibold text-slate-900">{settings.contact_address}</p>
                </div>
              </div>
            )}

            {socialLinks.length > 0 && (
              <div className="pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-500 mb-2.5">حسابات التواصل الاجتماعي</div>
                <div className="flex flex-wrap gap-2">
                  {socialLinks.map((soc, i) => {
                    const href = safeExternalHref(soc.url);
                    if (!href) return null;
                    return (
                      <a
                        key={soc.id ?? i}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-[#F1F5F9] hover:bg-slate-200 text-xs font-bold text-slate-900 transition-colors"
                      >
                        {soc.platform}
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Message Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8">
          {sent ? (
            <div className="py-10 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h2 className="font-display text-xl font-bold text-slate-900">
                تم استلام رسالتك بنجاح
              </h2>
              <p className="text-sm text-slate-600">
                سيقوم فريق منصة دليل بمراجعة رسالتك والرد عليك في أقرب وقت.
              </p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold"
              >
                إرسال رسالة أخرى
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 mb-2">
                أرسل رسالة للإدارة
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    الاسم الكامل *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="أدخل اسمك"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    رقم الهاتف
                  </label>
                  <input
                    type="tel"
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
                    البريد الإلكتروني
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    موضوع الرسالة *
                  </label>
                  <input
                    type="text"
                    required
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="عنوان مختصر للرسالة"
                    className="w-full h-11 px-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  نص الرسالة *
                </label>
                <textarea
                  required
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="اكتب رسالتك هنا..."
                  className="w-full p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] text-sm focus:bg-white focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition-colors disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                <span>{submitting ? 'جاري الإرسال...' : 'إرسال الرسالة'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

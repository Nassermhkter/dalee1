import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, Shield, History, KeyRound } from 'lucide-react';
import { AdminUser } from '../../types/daleel.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { adminFetch } from '../../lib/adminApi.ts';
import { formatArabicDateTime } from '../../lib/format.ts';

interface AuditItem {
  id: number;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export function AdminTeamAndLogsView() {
  const { getFreshToken, adminUser } = useAuth();
  const { showToast } = useToast();

  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [logs, setLogs] = useState<AuditItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('admin');
  const [submitting, setSubmitting] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [admRes, logRes] = await Promise.all([
        adminFetch<{ items: AdminUser[] }>('/api/admin/administrators', getFreshToken),
        adminFetch<{ items: AuditItem[] }>('/api/admin/audit-logs', getFreshToken),
      ]);
      setAdmins(admRes.items || []);
      setLogs(logRes.items || []);
    } catch (err: any) {
      showToast(err?.message || 'تعذر جلب بيانات الفريق والسجل', 'error');
    } finally {
      setLoading(false);
    }
  }, [getFreshToken, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await adminFetch<{ message: string }>('/api/admin/administrators', getFreshToken, {
        method: 'POST',
        body: JSON.stringify({ fullName, email, password: password || undefined, role }),
      });
      showToast(res.message, 'success');
      setFullName('');
      setEmail('');
      setPassword('');
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر إضافة المدير', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setChangingPass(true);
    try {
      const res = await adminFetch<{ message: string }>('/api/admin/change-password', getFreshToken, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      showToast(res.message, 'success');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      showToast(err?.message || 'تعذر تحديث كلمة المرور', 'error');
    } finally {
      setChangingPass(false);
    }
  };

  const toggleActive = async (adm: AdminUser) => {
    try {
      await adminFetch(`/api/admin/administrators/${adm.id}`, getFreshToken, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !adm.isActive }),
      });
      showToast('تم تحديث حالة المدير', 'success');
      load();
    } catch (err: any) {
      showToast(err?.message || 'تعذر التحديث', 'error');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-extrabold text-[#172554]">
          المدراء وسجل التدقيق (Audit Log)
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          إدارة حسابات مدراء المنصة المصرّح لهم، تحديث كلمة المرور، ومراقبة سجل العمليات الإدارية.
        </p>
      </div>

      {/* Add Admin */}
      <form
        onSubmit={handleAddAdmin}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <UserPlus className="w-4 h-4 text-slate-700" />
          <span>تخويل مدير جديد</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            type="text"
            required
            placeholder="الاسم الكامل"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs"
          />
          <input
            type="email"
            required
            placeholder="البريد الإلكتروني"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs"
          />
          <input
            type="password"
            placeholder="كلمة المرور (اختياري)"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs"
          >
            <option value="admin">مدير محتوى</option>
            <option value="super_admin">مدير عام</option>
            <option value="editor">محرر</option>
          </select>
          <button
            type="submit"
            disabled={submitting}
            className="h-11 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            {submitting ? 'جاري الإضافة...' : 'إضافة مدير'}
          </button>
        </div>
      </form>

      {/* Change Current Admin Password */}
      <form
        onSubmit={handleChangePassword}
        className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <KeyRound className="w-4 h-4 text-slate-700" />
          <span>تغيير كلمة المرور لحسابك الحالي</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="password"
            placeholder="كلمة المرور الحالية"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="كلمة المرور الجديدة (8 أحرف فأكثر)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-slate-50 text-base sm:text-xs"
          />
          <button
            type="submit"
            disabled={changingPass}
            className="h-11 px-4 rounded-xl bg-slate-900 text-white text-xs font-bold"
          >
            {changingPass ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
          </button>
        </div>
      </form>

      {/* Admins Table / Cards */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-2 text-sm font-bold text-slate-900">
          <Shield className="w-4 h-4 text-slate-700" />
          <span>حسابات الإدارة المسجلة</span>
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">جاري التحميل...</div>
        ) : (
          <>
            <div className="md:hidden divide-y divide-slate-100">
              {admins.map((a) => (
                <div key={a.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-bold text-sm text-slate-900 truncate">{a.fullName}</div>
                    <div className="text-[11px] text-slate-500 truncate">{a.email}</div>
                    <div className="text-[11px] flex items-center gap-2 text-slate-500">
                      <span>
                        {a.role === 'super_admin' ? 'مدير عام' : a.role === 'editor' ? 'محرر' : 'مدير'}
                      </span>
                      <span>·</span>
                      <span className={a.isActive ? 'text-emerald-700 font-bold' : 'text-red-600'}>
                        {a.isActive ? 'نشط' : 'معطل'}
                      </span>
                    </div>
                  </div>
                  {a.id !== adminUser?.id ? (
                    <button
                      type="button"
                      onClick={() => toggleActive(a)}
                      className="px-3 min-h-[38px] rounded-xl bg-[#F1F5F9] text-xs font-bold text-slate-900 shrink-0"
                    >
                      {a.isActive ? 'تعطيل' : 'تفعيل'}
                    </button>
                  ) : (
                    <span className="text-[11px] text-slate-400 shrink-0">الحساب الحالي</span>
                  )}
                </div>
              ))}
            </div>

            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-bold">الاسم</th>
                    <th className="py-3 px-4 font-bold">البريد الإلكتروني</th>
                    <th className="py-3 px-4 font-bold">الدور</th>
                    <th className="py-3 px-4 font-bold">الحالة</th>
                    <th className="py-3 px-4 font-bold">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {admins.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-bold text-slate-900">{a.fullName}</td>
                      <td className="py-3 px-4 text-slate-600">{a.email}</td>
                      <td className="py-3 px-4">
                        {a.role === 'super_admin' ? 'مدير عام' : a.role === 'editor' ? 'محرر' : 'مدير'}
                      </td>
                      <td className="py-3 px-4">
                        <span className={a.isActive ? 'text-emerald-700 font-bold' : 'text-red-600'}>
                          {a.isActive ? 'نشط' : 'معطل'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {a.id !== adminUser?.id ? (
                          <button
                            type="button"
                            onClick={() => toggleActive(a)}
                            className="text-xs font-bold text-slate-900 hover:underline"
                          >
                            {a.isActive ? 'تعطيل' : 'تفعيل'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">الحساب الحالي</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Audit Logs */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-100 flex items-center gap-2 text-sm font-bold text-slate-900">
          <History className="w-4 h-4 text-slate-700" />
          <span>سجل التدقيق الأمني والإداري</span>
        </div>
        <div className="md:hidden divide-y divide-slate-100 max-h-96 overflow-y-auto">
          {logs.map((l) => (
            <div key={l.id} className="p-3.5 space-y-1 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">{l.action}</span>
                <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                  {formatArabicDateTime(l.createdAt)}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {l.entityType} {l.entityId ? `#${l.entityId}` : ''} · {l.adminEmail}
              </div>
            </div>
          ))}
        </div>
        <div className="hidden md:block overflow-x-auto max-h-96">
          <table className="w-full text-right text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 sticky top-0">
              <tr>
                <th className="py-3 px-4 font-bold">العملية</th>
                <th className="py-3 px-4 font-bold">الكيان</th>
                <th className="py-3 px-4 font-bold">المنفذ</th>
                <th className="py-3 px-4 font-bold">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-bold text-slate-900">{l.action}</td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {l.entityType} {l.entityId ? `#${l.entityId}` : ''}
                  </td>
                  <td className="py-2.5 px-4 text-slate-500">{l.adminEmail}</td>
                  <td className="py-2.5 px-4 text-slate-400 tabular-nums">
                    {formatArabicDateTime(l.createdAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

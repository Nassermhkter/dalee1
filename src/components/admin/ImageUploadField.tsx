import React, { useRef, useState } from 'react';
import { Upload, X, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { uploadAdminImage } from '../../lib/adminApi.ts';
import { SafeImage } from '../common/SafeImage.tsx';

export function ImageUploadField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  hint?: string;
}) {
  const { getFreshToken } = useAuth();
  const { showToast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadAdminImage(file, getFreshToken);
      onChange(url);
      showToast('تم رفع الصورة وتحسينها بنجاح', 'success');
    } catch (err: any) {
      showToast(err?.message || 'فشل رفع الصورة', 'error');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-bold text-slate-700">{label}</label>
        <span className="text-[11px] text-slate-400">PNG / JPG / WebP / GIF</span>
      </div>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="رابط الصورة أو ارفع صورة من جهازك"
          className="flex-1 h-11 px-3.5 rounded-xl border border-slate-200 bg-slate-50 text-sm sm:text-xs focus:bg-white focus:border-slate-900 focus:outline-none"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            {uploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{uploading ? 'جاري الرفع...' : 'رفع من الجهاز'}</span>
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0"
              aria-label="إزالة الصورة"
              title="إزالة الصورة"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
      {hint && <p className="text-[11px] text-slate-400 leading-relaxed">{hint}</p>}
      {value && (
        <div className="inline-flex items-center gap-3 p-2 rounded-xl border border-slate-200 bg-[#F8FAFC]">
          <div className="w-24 h-16 rounded-lg overflow-hidden border border-slate-200 bg-white shrink-0">
            <SafeImage src={value} alt={label} className="w-full h-full object-cover" />
          </div>
          <div className="text-[11px] text-slate-500 max-w-[200px] truncate dir-ltr">{value}</div>
        </div>
      )}
    </div>
  );
}

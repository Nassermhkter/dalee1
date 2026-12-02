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
    <div className="space-y-2">
      <label className="block text-xs font-bold text-slate-700">{label}</label>
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="رابط الصورة أو ارفع صورة من جهازك"
          className="flex-1 h-10 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs focus:bg-white focus:border-[#2563EB] focus:outline-none"
        />
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#172554] text-xs font-bold transition-colors whitespace-nowrap shrink-0"
        >
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          <span>{uploading ? 'جاري الرفع...' : 'رفع صورة'}</span>
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="h-10 px-3 rounded-xl border border-slate-200 text-slate-500 hover:text-red-600 text-xs"
            aria-label="إزالة الصورة"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
      {value && (
        <div className="w-28 h-20 rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
          <SafeImage src={value} alt={label} className="w-full h-full object-cover" />
        </div>
      )}
    </div>
  );
}

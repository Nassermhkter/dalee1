import { useCallback, useEffect } from 'react';
import { useToast } from '../context/ToastContext.tsx';

export function useUnsavedChangesWarning(isDirty: boolean) {
  const { confirm } = useToast();

  useEffect(() => {
    if (!isDirty || typeof window === 'undefined') return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isDirty]);

  const confirmDiscardIfDirty = useCallback(
    async (
      message = 'لديك تعديلات غير محفوظة. هل تريد المغادرة وتجاهل التغييرات؟'
    ): Promise<boolean> => {
      if (!isDirty) return true;
      return confirm({
        title: 'تعديلات غير محفوظة',
        message,
        confirmText: 'مغادرة وتجاهل',
        cancelText: 'الاستمرار في التعديل',
        danger: true,
      });
    },
    [confirm, isDirty]
  );

  return { confirmDiscardIfDirty };
}

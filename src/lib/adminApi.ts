import { ParseJsonOptions, parseJsonResponse, resolveApiUrl } from './http.ts';

export async function adminFetch<T = any>(
  url: string,
  getFreshToken: () => Promise<string | null>,
  options: RequestInit = {},
  parseOptions?: ParseJsonOptions
): Promise<T> {
  const token = await getFreshToken();
  if (!token) {
    throw new Error('انتهت جلسة الدخول، يرجى تسجيل الدخول مجدداً');
  }

  const headers = new Headers(options.headers || {});
  headers.set('Authorization', `Bearer ${token}`);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(resolveApiUrl(url), { ...options, headers });
  return parseJsonResponse<T>(res, 'حدث خطأ أثناء تنفيذ العملية', parseOptions);
}

export async function uploadAdminImage(
  file: File,
  getFreshToken: () => Promise<string | null>
): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);
  const res = await adminFetch<{ url: string }>('/api/admin/upload', getFreshToken, {
    method: 'POST',
    body: formData,
  });
  return res.url;
}

export async function uploadAdminVideo(
  file: File,
  getFreshToken: () => Promise<string | null>
): Promise<string> {
  const formData = new FormData();
  formData.append('video', file);
  const res = await adminFetch<{ url: string }>('/api/admin/upload-video', getFreshToken, {
    method: 'POST',
    body: formData,
  });
  return res.url;
}

export async function uploadAdminAnimatedMedia(
  file: File,
  getFreshToken: () => Promise<string | null>
): Promise<string> {
  const formData = new FormData();
  formData.append('image', file);
  const res = await adminFetch<{ url: string }>(
    '/api/admin/upload?preserveAnimated=1',
    getFreshToken,
    {
      method: 'POST',
      body: formData,
    }
  );
  return res.url;
}


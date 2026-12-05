export class ApiResponseError extends Error {
  status?: number;
  code?: string;

  constructor(message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ApiResponseError';
    this.status = status;
    this.code = code;
  }
}

function getValidatedApiBaseUrl(): string {
  const raw = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(raw)) {
    return '';
  }
  try {
    const parsed = new URL(raw);
    return parsed.hostname ? raw : '';
  } catch {
    return '';
  }
}

export function resolveApiUrl(pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl;
  }
  const base = getValidatedApiBaseUrl();
  if (!base) {
    return pathOrUrl;
  }
  return pathOrUrl.startsWith('/') ? `${base}${pathOrUrl}` : `${base}/${pathOrUrl}`;
}

export interface ParseJsonOptions {
  silent?: boolean;
}

export async function parseJsonResponse<T = any>(
  res: Response,
  fallbackErrorMsg = 'تعذر إتمام الطلب، يرجى المحاولة مجدداً',
  options?: ParseJsonOptions
): Promise<T> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  const rawText = await res.text();
  const trimmed = rawText.trim();

  let parsed: any = null;
  let isValidJson = false;

  if (
    trimmed.length > 0 &&
    (contentType.includes('application/json') ||
      contentType.includes('+json') ||
      trimmed.startsWith('{') ||
      trimmed.startsWith('['))
  ) {
    try {
      parsed = JSON.parse(trimmed);
      isValidJson = true;
    } catch {
      isValidJson = false;
    }
  }

  if (!isValidJson) {
    const isWarmupSplash =
      contentType.includes('text/html') &&
      /<title>\s*(?:server\s+starting|starting)/i.test(trimmed);

    if (!options?.silent) {
      if (isWarmupSplash) {
        console.warn('[DALEEL API] Server is warming up, retrying shortly:', {
          url: res.url,
          status: res.status,
        });
      } else {
        console.error('[DALEEL API] Non-JSON response received:', {
          url: res.url,
          status: res.status,
          contentType,
          preview: trimmed.slice(0, 160),
        });
      }
    }

    if (isWarmupSplash) {
      throw new ApiResponseError(
        'الخادم قيد التشغيل الآن، يرجى المحاولة بعد لحظات.',
        503
      );
    }

    if (res.status === 404) {
      throw new ApiResponseError(
        'تعذر الوصول إلى خدمة البيانات المطلوبة (404)، يرجى التحقق من اتصال الواجهة بالخادم.',
        404
      );
    }
    if (res.status >= 500) {
      throw new ApiResponseError(
        'الخادم غير متاح مؤقتاً أو حدث خطأ أثناء المعالجة، يرجى المحاولة بعد قليل.',
        res.status
      );
    }
    throw new ApiResponseError(
      fallbackErrorMsg || 'استلم المتصفح استجابة غير صالحة من الخادم، يرجى المحاولة مجدداً.',
      res.status
    );
  }

  if (!res.ok) {
    throw new ApiResponseError(
      parsed?.error || fallbackErrorMsg,
      res.status,
      parsed?.code
    );
  }

  return parsed as T;
}

export async function apiFetchJson<T = any>(
  url: string,
  options: RequestInit = {},
  fallbackErrorMsg = 'تعذر تحميل البيانات من الخادم',
  parseOptions?: ParseJsonOptions
): Promise<T> {
  const res = await fetch(resolveApiUrl(url), options);
  return parseJsonResponse<T>(res, fallbackErrorMsg, parseOptions);
}

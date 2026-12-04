let inMemoryCustomerToken: string | null = null;

export function setCustomerInMemoryToken(token: string | null) {
  inMemoryCustomerToken = token;
}

export function getCustomerInMemoryToken(): string | null {
  return inMemoryCustomerToken;
}

export interface CustomerApiError extends Error {
  status?: number;
  code?: string;
}

export async function customerFetch<T = any>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Daleel-CSRF', '1');
  if (inMemoryCustomerToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryCustomerToken}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  let data: any = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err: CustomerApiError = new Error(
      data?.error || 'تعذر تنفيذ الطلب، يرجى المحاولة مجدداً'
    );
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }

  if (
    typeof window !== 'undefined' &&
    data &&
    typeof data === 'object' &&
    data.mascotEvent &&
    typeof data.mascotEvent.eventKey === 'string'
  ) {
    window.dispatchEvent(
      new CustomEvent('daleel:mascot-verified-event', {
        detail: data.mascotEvent,
      })
    );
  }

  return data as T;
}

export async function uploadCustomerImage(
  file: File,
  _folder = 'customers'
): Promise<{ url: string }> {
  const formData = new FormData();
  formData.append('image', file);
  const headers = new Headers();
  headers.set('X-Daleel-CSRF', '1');
  if (inMemoryCustomerToken) {
    headers.set('Authorization', `Bearer ${inMemoryCustomerToken}`);
  }

  const res = await fetch('/api/customer/upload-image', {
    method: 'POST',
    body: formData,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'تعذر رفع الصورة، تأكد من الصيغة والحجم');
  }
  return { url: data.url };
}

import { ApiErrorBody } from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api/v1';

export class ApiClientError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

function readCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^;]*)'));
  return match ? decodeURIComponent(match[1]) : null;
}

let refreshPromise: Promise<boolean> | null = null;

async function attemptSessionRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const headers: Record<string, string> = { Accept: 'application/json' };
        const xsrf = readCookie('XSRF-TOKEN');
        if (xsrf) {
          headers['X-XSRF-TOKEN'] = xsrf;
        }
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers,
        });
        return res.ok;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipRefresh?: boolean;
  rawResponse?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipRefresh = false, rawResponse = false, ...fetchInit } = options;
  const method = (fetchInit.method || 'GET').toUpperCase();
  const headers = new Headers(fetchInit.headers || {});

  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (fetchInit.body && !(fetchInit.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const xsrf = readCookie('XSRF-TOKEN');
    if (xsrf) {
      headers.set('X-XSRF-TOKEN', xsrf);
    }
  }

  let response = await fetch(`${API_BASE}${path}`, {
    ...fetchInit,
    method,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !skipRefresh && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
        const freshXsrf = readCookie('XSRF-TOKEN');
        if (freshXsrf) {
          headers.set('X-XSRF-TOKEN', freshXsrf);
        }
      }
      response = await fetch(`${API_BASE}${path}`, {
        ...fetchInit,
        method,
        headers,
        credentials: 'include',
      });
    }
  }

  if (!response.ok) {
    let errorBody: Partial<ApiErrorBody> = {};
    try {
      errorBody = (await response.json()) as Partial<ApiErrorBody>;
    } catch {
      // non-JSON response
    }
    throw new ApiClientError(
      response.status,
      errorBody.code || 'REQUEST_FAILED',
      errorBody.message || `Request failed with status ${response.status}`,
      errorBody.fieldErrors || {}
    );
  }

  if (rawResponse) {
    return response as unknown as T;
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const qs = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== null && val !== '') {
      qs.set(key, String(val));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export function getApiBaseUrl(): string {
  return API_BASE;
}

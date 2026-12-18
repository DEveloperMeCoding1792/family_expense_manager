import { clientEnv } from './env';

const ACCESS_TOKEN_KEY = 'fem_access_token';
const REFRESH_TOKEN_KEY = 'fem_refresh_token';
const ACTIVE_FAMILY_KEY = 'fem_active_family_id';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export const tokenStorage = {
  getAccessToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  },
  getRefreshToken(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  },
  setTokens(accessToken: string, refreshToken: string) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },
  clearTokens() {
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
  getActiveFamilyId(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(ACTIVE_FAMILY_KEY);
  },
  setActiveFamilyId(familyId: string | null) {
    if (typeof window === 'undefined') return;
    if (familyId) {
      window.localStorage.setItem(ACTIVE_FAMILY_KEY, familyId);
    } else {
      window.localStorage.removeItem(ACTIVE_FAMILY_KEY);
    }
  },
};

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${clientEnv.apiUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) {
          tokenStorage.clearTokens();
          return null;
        }
        const data = (await res.json()) as { accessToken: string; refreshToken: string };
        tokenStorage.setTokens(data.accessToken, data.refreshToken);
        return data.accessToken;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const isFormData = typeof FormData !== 'undefined' && rest.body instanceof FormData;
  const accessToken = skipAuth ? null : tokenStorage.getAccessToken();

  const buildHeaders = (token: string | null): HeadersInit => ({
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...headers,
  });

  let response = await fetch(`${clientEnv.apiUrl}${path}`, {
    ...rest,
    headers: buildHeaders(accessToken),
  });

  if (response.status === 401 && !skipAuth) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      response = await fetch(`${clientEnv.apiUrl}${path}`, {
        ...rest,
        headers: buildHeaders(newAccessToken),
      });
    }
  }

  if (!response.ok) {
    let errorMessage = `Request failed with status ${response.status}`;
    try {
      const payload = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        errorMessage = payload.message.join(', ');
      } else if (typeof payload.message === 'string') {
        errorMessage = payload.message;
      }
    } catch {
      // ignore non-json error bodies
    }
    throw new ApiError(response.status, errorMessage);
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    return (await response.json()) as T;
  }

  return (await response.text()) as unknown as T;
}

export async function downloadProtectedFile(path: string, filename: string): Promise<void> {
  let token = tokenStorage.getAccessToken();
  let response = await fetch(`${clientEnv.apiUrl}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (response.status === 401) {
    token = await refreshAccessToken();
    if (token) {
      response = await fetch(`${clientEnv.apiUrl}${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
    }
  }

  if (!response.ok) {
    throw new ApiError(response.status, `Download failed (HTTP ${response.status})`);
  }

  const blob = await response.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

const API_BASE = '/api';

export function getStoredToken(): string | null {
  return localStorage.getItem('evalyzer_token');
}

export function setStoredToken(token: string | null) {
  if (token) {
    localStorage.setItem('evalyzer_token', token);
  } else {
    localStorage.removeItem('evalyzer_token');
  }
}

export function getStoredRefreshToken(): string | null {
  return localStorage.getItem('evalyzer_refresh_token');
}

export function setStoredRefreshToken(refreshToken: string | null) {
  if (refreshToken) {
    localStorage.setItem('evalyzer_refresh_token', refreshToken);
  } else {
    localStorage.removeItem('evalyzer_refresh_token');
  }
}

export async function apiFetch<T = any>(path: string, options: RequestInit = {}, _retried = false): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && !_retried && path !== '/auth/login' && path !== '/auth/refresh') {
    const rt = getStoredRefreshToken();
    if (rt) {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        if (refreshed?.token) {
          setStoredToken(refreshed.token);
          if (refreshed.refreshToken) setStoredRefreshToken(refreshed.refreshToken);
          return apiFetch<T>(path, options, true);
        }
      } else {
        setStoredToken(null);
        setStoredRefreshToken(null);
      }
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

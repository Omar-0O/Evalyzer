const API_BASE = '/api';

export function getPortalToken(): string | null {
  return localStorage.getItem('evalyzer_portal_token');
}

export function setPortalToken(token: string | null) {
  if (token) localStorage.setItem('evalyzer_portal_token', token);
  else localStorage.removeItem('evalyzer_portal_token');
}

export function getPortalRefreshToken(): string | null {
  return localStorage.getItem('evalyzer_portal_refresh_token');
}

export function setPortalRefreshToken(token: string | null) {
  if (token) localStorage.setItem('evalyzer_portal_refresh_token', token);
  else localStorage.removeItem('evalyzer_portal_refresh_token');
}

export async function portalFetch<T = any>(
  path: string,
  options: RequestInit = {},
  _retried = false
): Promise<T> {
  const token = getPortalToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });

  if (res.status === 401 && !_retried && path !== '/auth/login' && path !== '/auth/refresh') {
    const rt = getPortalRefreshToken();
    if (rt) {
      const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rt }),
      });
      if (refreshRes.ok) {
        const refreshed = await refreshRes.json();
        if (refreshed?.token) {
          setPortalToken(refreshed.token);
          if (refreshed.refreshToken) setPortalRefreshToken(refreshed.refreshToken);
          return portalFetch<T>(path, options, true);
        }
      } else {
        setPortalToken(null);
        setPortalRefreshToken(null);
      }
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Request failed (${res.status})`);
  return data as T;
}

const NO_CACHE_PATHS = new Set([
  '/',
  '/index.html',
  '/flutter_bootstrap.js',
  '/flutter_service_worker.js',
  '/version.json',
  '/manifest.json',
]);

function applySecurityHeaders(response, pathname) {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=(self)');

  const contentType = headers.get('content-type') || '';
  if (NO_CACHE_PATHS.has(pathname) || contentType.includes('text/html')) {
    headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
  } else if (pathname.startsWith('/assets/') || pathname.startsWith('/canvaskit/')) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const proxyToOrigin = async (isApiRoute) => {
      const originBase = (env.API_ORIGIN || '').replace(/\/+$/, '');
      if (!originBase) {
        return new Response(
          JSON.stringify({
            error: 'API_ORIGIN is not configured on this Cloudflare Worker.',
          }),
          {
            status: 503,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff',
            },
          }
        );
      }

      const targetUrl = originBase + url.pathname + url.search;
      const headers = new Headers();
      for (const [k, v] of request.headers.entries()) {
        const lower = k.toLowerCase();
        if (
          lower === 'host' ||
          lower.startsWith('cf-') ||
          lower.startsWith('x-forwarded-') ||
          lower === 'x-real-ip'
        ) {
          continue;
        }
        headers.set(k, v);
      }
      headers.set('origin', url.origin);

      const init = {
        method: request.method,
        headers,
        redirect: 'manual',
      };
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        init.body = request.body;
      }

      try {
        const upstreamRes = await fetch(targetUrl, init);
        const contentType = (upstreamRes.headers.get('content-type') || '').toLowerCase();
        const isGatewayFailure =
          upstreamRes.status === 502 ||
          upstreamRes.status === 503 ||
          upstreamRes.status === 504 ||
          (upstreamRes.status >= 520 && upstreamRes.status <= 530);

        if (isApiRoute && isGatewayFailure && !contentType.includes('application/json')) {
          return new Response(
            JSON.stringify({
              error: 'Backend API gateway error',
              status: upstreamRes.status,
            }),
            {
              status: upstreamRes.status,
              headers: {
                'Content-Type': 'application/json',
                'Cache-Control': 'no-store',
                'X-Content-Type-Options': 'nosniff',
              },
            }
          );
        }

        const outHeaders = new Headers(upstreamRes.headers);
        outHeaders.set('X-Content-Type-Options', 'nosniff');
        return new Response(upstreamRes.body, {
          status: upstreamRes.status,
          statusText: upstreamRes.statusText,
          headers: outHeaders,
        });
      } catch {
        return new Response(
          JSON.stringify({
            error: 'Backend API is temporarily unreachable',
            code: 'UPSTREAM_UNREACHABLE',
          }),
          {
            status: 502,
            headers: {
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
              'X-Content-Type-Options': 'nosniff',
            },
          }
        );
      }
    };

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return proxyToOrigin(true);
    }

    if (url.pathname.startsWith('/products/')) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return applySecurityHeaders(assetRes, url.pathname);
      }
      return proxyToOrigin(false);
    }

    const assetRes = await env.ASSETS.fetch(request);
    return applySecurityHeaders(assetRes, url.pathname);
  },
};

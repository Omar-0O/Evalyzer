export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const proxyToOrigin = async () => {
      const originBase = (env.API_ORIGIN || '').replace(/\/+$/, '');
      if (!originBase) {
        return new Response(
          JSON.stringify({
            error: 'API_ORIGIN is not configured on this Cloudflare Worker.',
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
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
      return fetch(targetUrl, init);
    };

    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return proxyToOrigin();
    }

    if (url.pathname.startsWith('/products/')) {
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return assetRes;
      }
      return proxyToOrigin();
    }

    return env.ASSETS.fetch(request);
  },
};

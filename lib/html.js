export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Minimal shared page shell so each app only renders its body.
export const page = (title, body) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
     <title>${esc(title)}</title><style>body{font:16px/1.4 system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}li{margin:.6rem 0}</style>
     ${body}`;

export const html = (body, { maxAge = 0, headers = {}, status = 200 } = {}) =>
  new Response(body, {
    status,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      ...(maxAge ? { 'cache-control': `public, max-age=${maxAge}` } : {}),
      ...headers,
    },
  });

// Serve from the edge cache if present; otherwise build, store (2xx only), return.
export async function cached(request, ctx, build) {
  const cache = caches.default;
  const { origin, pathname } = new URL(request.url);
  const key = new Request(origin + (pathname.replace(/\/+$/, '') || '/')); // /hn and /hn/ share one entry
  const hit = await cache.match(key);
  if (hit) return hit;
  const res = await build();
  if (res.ok) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

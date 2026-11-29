const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function hn(ctx) {
  const cache = caches.default;
  const key = new Request('https://mauikut.com/hn');
  const cached = await cache.match(key);
  if (cached) return cached;

  const api = await fetch('https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30');
  if (!api.ok) return new Response('HN upstream error', { status: 502 });
  const { hits } = await api.json();

  const rows = hits.map((h, i) => {
    const host = h.url ? new URL(h.url).hostname.replace(/^www\./, '') : 'news.ycombinator.com';
    const href = h.url || `https://news.ycombinator.com/item?id=${h.objectID}`;
    return `<li><a href="${esc(href)}">${esc(h.title)}</a> <small>(${esc(host)})</small><br>
      <small>${h.points} pts · <a href="https://news.ycombinator.com/item?id=${esc(h.objectID)}">${h.num_comments} comments</a></small></li>`;
  }).join('');

  const res = new Response(
    `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
     <title>hn</title><style>body{font:16px/1.4 system-ui;max-width:42rem;margin:2rem auto;padding:0 1rem}li{margin:.6rem 0}</style>
     <ol>${rows}</ol>`,
    { headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, max-age=120',
        'x-robots-tag': 'noindex',
    } },
  );
  ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

export default {
  async fetch(request, _env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/hn' || path === '/hn/') return hn(ctx);
    // Define your routing rules
    // Map paths to different Cloudflare Pages projects
    const routes = {
      '/0': 'https://me-6rb.pages.dev',
      // '/': 'https://vps',
    };

    // Find matching route
    for (const [prefix, target] of Object.entries(routes)) {
      if (path.startsWith(prefix)) {
        // Build the target URL
        const targetUrl = new URL(request.url);
        targetUrl.hostname = new URL(target).hostname;
        // Optionally strip the prefix if you want /site1/page -> /page
        // targetUrl.pathname = path.replace(prefix, '');
        
        // Fetch from the target Pages project
        const response = await fetch(targetUrl.toString(), {
          method: request.method,
          headers: request.headers,
          body: request.body,
        });

        // Return the response, optionally modify headers
        return new Response(response.body, {
          status: response.status,
          statusText: response.statusText,
          headers: response.headers,
        });
      }
    }

    // Default route (root domain or unmatched paths)
    // Could serve a main site or a 404
    return new Response('Page probably on stealth right now! We are mauikutjkt on instagram.', {
      headers: { 'content-type': 'text/html' },
    });
  },
};

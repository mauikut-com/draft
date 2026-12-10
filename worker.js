import hn from './apps/hn.js';
import fx, { route as fxRoute } from './apps/fx.js';
import links, { route as linksRoute } from './apps/links.js';

// Apps rendered by this Worker, checked in order; first match wins.
// `match` is an exact path (trailing slash also matches) or a RegExp whose
// capture groups are passed to the app as its 4th argument.
// To add one: create apps/<name>.js exporting
// `(request, env, ctx, params) => Response`, import it above, add a line here.
// An app may return null to decline the request; matching then continues.
const apps = [
  { match: '/hn', app: hn },
  { match: fxRoute, app: fx }, // /<amount>[/<source>[/<target>]]
  { match: linksRoute, app: links }, // /<slug> from D1; keep last, it matches any one-segment path
];

// Path prefixes proxied to other origins (e.g. Cloudflare Pages projects).
// Matched per segment (/0 and /0/..., not /0.5) and checked before apps.
// The path is forwarded unchanged: /0/page -> https://me-6rb.pages.dev/0/page
const proxies = {
  '/0': 'https://me-6rb.pages.dev',
};

async function proxy(request, target) {
  const url = new URL(request.url);
  url.hostname = new URL(target).hostname;
  const res = await fetch(url, {
    method: request.method,
    headers: request.headers,
    body: request.body,
  });
  return new Response(res.body, res);
}

const fallback = () =>
  new Response('Page probably on stealth right now! We are mauikutjkt on instagram.', {
    headers: { 'content-type': 'text/html' },
  });

export default {
  async fetch(request, env, ctx) {
    const path = new URL(request.url).pathname;

    for (const [prefix, target] of Object.entries(proxies)) {
      if (path === prefix || path.startsWith(prefix + '/')) return proxy(request, target);
    }

    for (const { match, app } of apps) {
      if (typeof match === 'string') {
        if (path !== match && path !== match + '/') continue;
        const res = await app(request, env, ctx, []);
        if (res) return res;
      } else {
        const m = path.match(match);
        if (!m) continue;
        const res = await app(request, env, ctx, m.slice(1));
        if (res) return res;
      }
    }

    return fallback();
  },
};

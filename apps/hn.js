import { esc, page, html, cached } from '../lib/html.js';

const API = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=30';
const item = (id) => `https://news.ycombinator.com/item?id=${id}`;

export default function hn(request, _env, ctx) {
  return cached(request, ctx, async () => {
    const api = await fetch(API);
    if (!api.ok) return new Response('HN upstream error', { status: 502 });
    const { hits } = await api.json();

    const rows = hits.map((h) => {
      const host = h.url ? new URL(h.url).hostname.replace(/^www\./, '') : 'news.ycombinator.com';
      const href = h.url || item(h.objectID);
      return `<li><a href="${esc(href)}">${esc(h.title)}</a> <small>(${esc(host)})</small><br>
      <small>${h.points} pts · <a href="${esc(item(h.objectID))}">${h.num_comments} comments</a></small></li>`;
    }).join('');

    return html(page('hn', `<ol>${rows}</ol>`), {
      maxAge: 120,
      headers: { 'x-robots-tag': 'noindex' },
    });
  });
}

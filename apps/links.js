import { esc, page, html } from '../lib/html.js';

// Link-in-bio pages: /<slug>, with profiles and links stored in D1 (binding DB,
// database mkt-db; schema: profiles(slug, name, bio, avatar), links(slug, position, label, url)).
// Edit pages with SQL in the dashboard's D1 console; changes show on the next request.
// Must stay last in worker.js's apps: it matches any single-segment path, and an
// unknown slug returns null so the worker falls through to its fallback page.
export const route = /^\/([a-z0-9_-]+)\/?$/i;

const QUERY = `SELECT p.name, p.bio, p.avatar, l.label, l.url
  FROM profiles p LEFT JOIN links l ON l.slug = p.slug
  WHERE p.slug = ? ORDER BY l.position`;

const style = `<style>
  body{text-align:center;max-width:28rem}
  img{width:96px;height:96px;border-radius:50%;object-fit:cover}
  h1{font-size:1.3rem;margin:.5rem 0 .25rem}
  .bio{color:#666;margin:0 0 1.5rem}
  .links a{display:block;margin:.75rem 0;padding:.9rem 1rem;border:2px solid currentColor;
    border-radius:.75rem;color:inherit;text-decoration:none;font-weight:600}
  .links a:hover{background:#0001}
  @media (prefers-color-scheme:dark){body{background:#111;color:#eee}.bio{color:#aaa}.links a:hover{background:#fff1}}
</style>`;

export default async function links(request, env, _ctx, [slug]) {
  const { results: rows } = await env.DB.prepare(QUERY).bind(slug).all();
  if (!rows.length) return null;
  const p = rows[0]; // name, bio, avatar repeat on every row
  const url = new URL(request.url);

  // Social previews (WhatsApp, X, iMessage) read these; they land in <head>
  // because the shell has no explicit <body> before them.
  const meta = `
    <meta name="description" content="${esc(p.bio || p.name)}">
    <meta property="og:title" content="${esc(p.name)}">
    <meta property="og:description" content="${esc(p.bio)}">
    <meta property="og:url" content="${esc(url.origin + url.pathname)}">
    ${p.avatar ? `<meta property="og:image" content="${esc(p.avatar)}">` : ''}`;

  const body = `${meta}${style}
    ${p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : ''}
    <h1>${esc(p.name)}</h1>
    ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ''}
    <nav class="links">${rows
      .filter((l) => l.url) // a profile with no links yields one row of NULLs
      .map((l) => `<a href="${esc(l.url)}" rel="me noopener">${esc(l.label)}</a>`)
      .join('')}</nav>`;

  return html(page(p.name, body), { maxAge: 300 });
}

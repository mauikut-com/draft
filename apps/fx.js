import { esc, page, html } from '../lib/html.js';

// Route: /<amount>[/<source>[/<target>]]   e.g. /12.5, /12.5/eur, /12.5/eur/jpy
// source defaults to USD; target defaults to IDR, or USD when source is IDR.
export const route = /^\/(\d*\.?\d+)(?:\/([a-z]{3})(?:\/([a-z]{3}))?)?\/?$/i;

// Free, keyless, ~daily updates. Terms ask for the attribution link below.
const RATES = (base) => `https://open.er-api.com/v6/latest/${base}`;

// Amounts use the currency's usual decimals; rates (precise=true) keep 6 significant digits.
const fmt = (n, cur, precise = false) => {
  const opts = precise ? { maximumSignificantDigits: 6 } : {};
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, ...opts }).format(n);
  } catch {
    return `${n.toLocaleString('en-US', opts)} ${cur}`;
  }
};

const fail = (status, msg) =>
  html(page('fx', `<p>${esc(msg)}</p>`), { status, headers: { 'x-robots-tag': 'noindex' } });

export default async function fx(_request, _env, _ctx, [amountStr, src, dst]) {
  const amount = Number(amountStr);
  const source = (src || 'usd').toUpperCase();
  const target = (dst || (source === 'IDR' ? 'usd' : 'idr')).toUpperCase();

  // Rates per source change once a day; let Cloudflare's cache absorb repeat lookups.
  const api = await fetch(RATES(source), { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!api.ok) return fail(502, 'Rates upstream error');
  const data = await api.json();
  if (data.result !== 'success') return fail(404, `Unknown currency: ${source}`);
  const rate = data.rates[target];
  if (rate == null) return fail(404, `Unknown currency: ${target}`);

  const swap = `/${amountStr}/${target.toLowerCase()}/${source.toLowerCase()}`;
  const body = `
    <h1>${esc(fmt(amount, source))} = ${esc(fmt(amount * rate, target))}</h1>
    <p>1 ${esc(source)} = ${esc(fmt(rate, target, true))} · 1 ${esc(target)} = ${esc(fmt(1 / rate, source, true))}</p>
    <p><a href="${esc(swap)}">swap ⇄</a></p>
    <p><small>Updated ${esc(data.time_last_update_utc)} ·
      <a href="https://www.exchangerate-api.com">Rates By Exchange Rate API</a></small></p>`;

  return html(page(`${source}→${target}`, body), {
    maxAge: 300,
    headers: { 'x-robots-tag': 'noindex' },
  });
}

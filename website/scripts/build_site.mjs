/**
 * Renders every route as crawlable HTML from the root catalog, using the same
 * page components the browser runs, and writes the deployable site to dist/.
 *
 *   node scripts/build_site.mjs
 *
 * Output: one HTML file per route, a real 404 page, sitemap.xml, robots.txt,
 * _headers for Cloudflare Pages, routes.json, and mawaid.ics (a calendar feed
 * of every dated event). The catalog JSON is copied byte-for-byte.
 */
import { JSDOM } from 'jsdom';
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, dirname } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '..');
const out = resolve(root, 'dist');
const origin = 'https://mawaid.mair.ma';

const shell = await readFile(resolve(root, 'index.html'), 'utf8');
const dom = new JSDOM(shell, { url: `${origin}/` });
const { window } = dom;
for (const key of ['window', 'document', 'Node', 'HTMLElement', 'location', 'history', 'FormData']) globalThis[key] = key === 'window' ? window : window[key];
window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
globalThis.matchMedia = window.matchMedia;
globalThis.requestAnimationFrame = () => 0;

const { buildCatalog } = await import('../web/js/data.js');
const { toICS } = await import('../web/js/ics.js');
const { formatDay, notFoundState } = await import('../web/js/components.js');
const raw = JSON.parse(await readFile(resolve(repo, 'catalog/events.json'), 'utf8'));
const catalog = buildCatalog(raw);

const { default: home } = await import('../web/js/pages/home.js');
const { default: events } = await import('../web/js/pages/events.js');
const { default: eventPage } = await import('../web/js/pages/event.js');
const { default: deadlines } = await import('../web/js/pages/deadlines.js');
const { default: about } = await import('../web/js/pages/about.js');
const { default: contribute } = await import('../web/js/pages/contribute.js');

for (const bundle of ['islands', 'motion']) {
  if (!existsSync(resolve(root, 'web/dist', `${bundle}.js`))) throw new Error(`web/dist/${bundle}.js is missing. Run node scripts/build_bundles.mjs first.`);
}

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
// Publish only browser assets, never build tools or node_modules.
for (const dir of ['css', 'js', 'dist']) await cp(resolve(root, 'web', dir), resolve(out, 'web', dir), { recursive: true });
for (const dir of ['catalog', 'api', 'assets', 'taxonomy']) await cp(resolve(repo, dir), resolve(out, dir), { recursive: true });
await cp(resolve(root, 'assets'), resolve(out, 'assets'), { recursive: true });

const routes = [
  ['', home], ['events', events], ['deadlines', deadlines], ['about', about], ['contribute', contribute],
  ...catalog.events.map((e) => [e.href, eventPage, { id: e.id }]),
];

function meta(doc, key, value, property = false) {
  const attr = property ? 'property' : 'name';
  let node = doc.querySelector(`meta[${attr}="${key}"]`);
  if (!node) { node = doc.createElement('meta'); node.setAttribute(attr, key); doc.head.append(node); }
  node.content = value;
}

function finish(doc) {
  let html = dom.serialize();
  for (const name of ['islands', 'motion']) html = html.replace(`<meta name="mawaid-${name}" content="">`, `<meta name="mawaid-${name}" content="web/dist/${name}.js">`);
  return html;
}

const manifest = [];
for (const [path, render, params = {}] of routes) {
  dom.reconfigure({ url: `${origin}/${path}` });
  const page = render(catalog, params);
  if (page.status === 404) throw new Error(`Unresolved catalog route: ${path}`);
  const doc = document;
  doc.querySelector('#main').replaceChildren(page.node);
  doc.querySelectorAll('[data-reveal]').forEach((n) => n.removeAttribute('data-reveal'));
  doc.querySelectorAll('main script[type="application/ld+json"]').forEach((n) => { n.textContent = n.textContent.replaceAll('<', '\\u003c'); });
  doc.title = page.title;
  const description = page.description || 'A community-curated calendar of AI events in Morocco.';
  const url = `${origin}/${path}`;
  meta(doc, 'description', description);
  meta(doc, 'og:title', page.title, true); meta(doc, 'og:description', description, true);
  meta(doc, 'og:url', url, true); meta(doc, 'og:image', `${origin}/assets/logo.png`, true);
  meta(doc, 'og:image:alt', 'MAIR, Moroccan Artificial Intelligence Research', true);
  meta(doc, 'twitter:title', page.title); meta(doc, 'twitter:description', description);
  meta(doc, 'twitter:image', `${origin}/assets/logo.png`);
  meta(doc, 'robots', 'index,follow');
  let canonical = doc.querySelector('link[rel="canonical"]');
  if (!canonical) { canonical = doc.createElement('link'); canonical.rel = 'canonical'; doc.head.append(canonical); }
  canonical.href = url;
  doc.querySelector('#footer-meta').textContent = `${catalog.stats.events} events · built ${formatDay(catalog.today)}`;
  for (const a of doc.querySelectorAll('#site-nav a[data-nav]')) {
    if (a.dataset.nav === path.split('/')[0]) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const target = path ? resolve(out, `${path}.html`) : resolve(out, 'index.html');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, finish(doc));
  manifest.push({ path, title: page.title, description });
  page.onLeave?.();
}

// A real 404 for unknown URLs, while every catalog route has its own HTML.
document.querySelector('#main').replaceChildren(notFoundState('This page is not in the MAWAID catalog.'));
document.querySelectorAll('#site-nav a[aria-current]').forEach((a) => a.removeAttribute('aria-current'));
document.title = 'Page not found · MAWAID';
document.querySelector('meta[name="robots"]').content = 'noindex,follow';
document.querySelector('link[rel="canonical"]').remove();
await writeFile(resolve(out, '404.html'), finish(document));

const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
await writeFile(resolve(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${manifest.map((r) => `  <url><loc>${escape(`${origin}/${r.path}`)}</loc></url>`).join('\n')}\n</urlset>\n`);
await writeFile(resolve(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(resolve(out, 'routes.json'), JSON.stringify(manifest, null, 2));
await writeFile(resolve(out, 'mawaid.ics'), toICS(catalog.events));
await writeFile(resolve(out, '_headers'), [
  '/*',
  '  X-Content-Type-Options: nosniff',
  '  Referrer-Policy: strict-origin-when-cross-origin',
  '  Cache-Control: public, max-age=0, must-revalidate',
  '/catalog/*',
  '  Cache-Control: no-cache',
  '/mawaid.ics',
  '  Content-Type: text/calendar; charset=utf-8',
  '  Cache-Control: public, max-age=3600',
  'https://:project.pages.dev/*',
  '  X-Robots-Tag: noindex',
  '',
].join('\n'));

const dated = catalog.events.filter((e) => e.start).length;
console.log(`Rendered ${routes.length} pages from ${catalog.stats.events} events; mawaid.ics has ${dated} dated events.`);
window.close();

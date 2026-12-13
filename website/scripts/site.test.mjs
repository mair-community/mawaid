import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');
const ORIGIN = 'https://mawaid.mair.ma';

// data.js reads only plain JS, so it can be loaded without a DOM.
const { buildCatalog, queryEvents } = await import('../web/js/data.js');
const raw = JSON.parse(read('../catalog/events.json'));
const routes = JSON.parse(read('dist/routes.json'));

test('published catalog is byte-for-byte the root catalog', () => {
  assert.equal(read('dist/catalog/events.json'), read('../catalog/events.json'));
  assert.equal(routes.length, 5 + raw.events.length);
});

test('every event has a page, and event ids are unique', () => {
  const ids = raw.events.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(existsSync(resolve(root, `dist/events/${id}.html`)), id);
});

test('all pages have crawlable content, canonical metadata and valid local links', () => {
  for (const route of routes) {
    const dom = new JSDOM(read(`dist/${route.path || 'index'}.html`), { url: `${ORIGIN}/` });
    const doc = dom.window.document;
    assert.equal(doc.querySelectorAll('main h1').length, 1, route.path);
    assert.ok(doc.querySelector('main').textContent.trim().length > 80, route.path);
    assert.equal(doc.querySelector('link[rel="canonical"]').href, `${ORIGIN}/${route.path}`);
    assert.ok(doc.querySelector('meta[name="description"]').content.length > 30, route.path);
    assert.equal(doc.querySelector('meta[property="og:image"]').content, `${ORIGIN}/assets/logo.png`);
    for (const node of doc.querySelectorAll('a[href],img[src],script[src],link[rel="stylesheet"]')) {
      const url = new URL(node.getAttribute('href') || node.getAttribute('src'), `${ORIGIN}/`);
      if (url.origin !== ORIGIN) continue;
      const path = decodeURIComponent(url.pathname).replace(/^\//, '');
      assert.ok(existsSync(resolve(root, 'dist', path || 'index.html')) || existsSync(resolve(root, 'dist', `${path}.html`)), `${route.path}: ${path}`);
    }
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) assert.doesNotThrow(() => JSON.parse(script.textContent));
    dom.window.close();
  }
});

test('sitemap lists every route', () => {
  const xml = read('dist/sitemap.xml');
  assert.equal((xml.match(/<loc>/g) || []).length, routes.length);
});

test('calendar feed has one VEVENT per dated event', () => {
  const ics = read('dist/mawaid.ics');
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  const dated = raw.events.filter((e) => e.dates?.start).length;
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, dated);
  for (const line of ics.split('\r\n')) assert.ok(line.length <= 75, line);
});

test('events are placed in time relative to today', () => {
  const catalog = buildCatalog({
    events: [
      { id: 'a', title: 'Past', dates: { start: '2026-01-01', end: '2026-01-02' }, deadlines: [] },
      { id: 'b', title: 'Live', dates: { start: '2026-06-01', end: '2026-06-03' }, deadlines: [] },
      { id: 'c', title: 'Next', dates: { start: '2026-09-01', end: null }, deadlines: [{ type: 'registration', date: '2026-08-01T23:59:00' }] },
      { id: 'd-2027', title: 'TBA', dates: { start: null, end: null }, deadlines: [] },
    ],
  }, { today: '2026-06-02' });
  assert.deepEqual(catalog.events.map((e) => e.when), ['past', 'ongoing', 'upcoming', 'undated']);
  assert.equal(catalog.byId.get('d-2027').year, '2027');
  assert.equal(catalog.stats.openDeadlines, 1);
  assert.deepEqual(queryEvents(catalog, {}).map((e) => e.id), ['b', 'c', 'd-2027', 'a']);
  assert.deepEqual(queryEvents(catalog, { filters: { when: ['past'] } }).map((e) => e.id), ['a']);
});

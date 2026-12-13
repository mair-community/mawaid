/**
 * Application bootstrap: chrome behaviour, routing and page rendering.
 */
import { el, clear } from './dom.js';
import { BASE, ORIGIN } from './config.js';
import { loadCatalog } from './data.js';
import { route, start, currentPath, to, navigate } from './router.js';
import { loadingState, errorState, notFoundState, formatDay } from './components.js';
import { initMotion, motion } from './motion.js';

import home from './pages/home.js';
import events from './pages/events.js';
import eventPage from './pages/event.js';
import deadlines from './pages/deadlines.js';
import about from './pages/about.js';
import contribute from './pages/contribute.js';

const main = document.getElementById('main');
const header = document.getElementById('site-header');
const nav = document.getElementById('site-nav');
const navToggle = document.getElementById('nav-toggle');
const footerMeta = document.getElementById('footer-meta');

// Started before rendering so the bundle downloads alongside the catalog.
const motionReady = initMotion();
const headerHeight = () => header?.offsetHeight || 0;

/* ---------------------------------------------------------------- chrome */
const setStuck = () => header.setAttribute('data-stuck', String(window.scrollY > 8));
setStuck();
addEventListener('scroll', setStuck, { passive: true });

function closeNav() {
  nav.dataset.open = 'false';
  navToggle.setAttribute('aria-expanded', 'false');
}

navToggle?.addEventListener('click', () => {
  const open = nav.dataset.open !== 'true';
  nav.dataset.open = String(open);
  navToggle.setAttribute('aria-expanded', String(open));
});

addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeNav();
  if (event.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) {
    const search = document.querySelector('input[type="search"]');
    if (search) { event.preventDefault(); search.focus(); }
  }
});

function markActiveNav(path) {
  const section = path.split('/')[0] || '';
  for (const link of nav.querySelectorAll('a[data-nav]')) {
    if (link.dataset.nav === section) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

/* -------------------------------------------------------------- metadata */
function setMeta({ title, description }) {
  const url = `${ORIGIN}/${currentPath()}`;
  const robots = document.querySelector('meta[name="robots"]');
  if (robots) robots.content = /not found/i.test(title || '') ? 'noindex,follow' : 'index,follow';
  if (title) document.title = title;
  for (const [selector, value] of [
    ['meta[property="og:url"]', url],
    ['meta[property="og:title"]', title],
    ['meta[name="twitter:title"]', title],
    ['meta[name="description"]', description],
    ['meta[property="og:description"]', description],
    ['meta[name="twitter:description"]', description],
  ]) if (value) document.head.querySelector(selector)?.setAttribute('content', value);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = el('link', { rel: 'canonical' });
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', url);
}

/* ------------------------------------------------------------- rendering */
let catalogPromise = null;
let leaveCurrent = null;

function render(node) {
  leaveCurrent?.();
  leaveCurrent = null;
  motion.leave();
  clear(main);
  main.appendChild(node);
  motion.enter(main);
}

async function renderPage(builder, params, { keepScroll = false, restore = false } = {}) {
  // Keep the prerendered content visible on the first load.
  if (!main.children.length || leaveCurrent) render(el('div.shell.sec', null, loadingState()));

  let catalog;
  try {
    catalogPromise = catalogPromise || loadCatalog();
    [catalog] = await Promise.all([catalogPromise, motionReady]);
  } catch (error) {
    catalogPromise = null;
    render(el('div.shell', null, errorState(error, () => renderPage(builder, params))));
    setMeta({ title: 'Catalog unavailable · MAWAID' });
    return;
  }

  // Pages are rebuilt in the browser even when prerendered, because whether an
  // event is "upcoming" or "past" depends on today's date, not the build date.
  const page = builder(catalog, params);
  render(page.node);
  leaveCurrent = page.onLeave || null;

  setMeta({ title: page.title, description: page.description });
  markActiveNav(currentPath());
  updateFooterMeta(catalog);

  if (!keepScroll && !restore) motion.scrollTo(0, { immediate: true });
  if (!restore) main.focus({ preventScroll: true });
}

function updateFooterMeta(catalog) {
  if (!footerMeta || footerMeta.dataset.filled) return;
  footerMeta.dataset.filled = 'true';
  footerMeta.replaceChildren(
    document.createTextNode(`${catalog.stats.events} events · as of ${formatDay(catalog.today)} · `),
    el('a', { href: `${BASE}catalog/events.json`, text: 'raw data' }),
    document.createTextNode(' · '),
    el('a', { href: `${BASE}mawaid.ics`, text: 'calendar feed' }),
  );
}

/* ------------------------------------------------------- in-page anchors */
document.addEventListener('click', (event) => {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = event.target.closest('a[href^="#"]');
  const id = anchor?.getAttribute('href').slice(1);
  const target = id ? document.getElementById(id) : null;
  if (!target) return;
  event.preventDefault();
  history.replaceState(history.state, '', `#${id}`);
  motion.scrollTo(target, { offset: -headerHeight() });
  target.focus({ preventScroll: true });
});

/* ---------------------------------------------------------------- routes */
route('', home);
route('events', events);
route('events/:id', eventPage);
route('deadlines', deadlines);
route('about', about);
route('contribute', contribute);

const REDIRECTS = {
  event: () => to('events'),
  calendar: () => to('events'),
  hackathons: () => to('events', { type: 'hackathon' }),
  conferences: () => to('events', { type: 'conference' }),
};
for (const [path, target] of Object.entries(REDIRECTS)) route(path, target);

start(({ handler, params, ...options }) => {
  closeNav();
  if (!handler) {
    render(el('div.shell', null, notFoundState(`There is no page at “${currentPath() || '/'}”.`)));
    setMeta({ title: 'Page not found · MAWAID' });
    markActiveNav('');
    motion.scrollTo(0, { immediate: true });
    return;
  }
  if (Object.values(REDIRECTS).includes(handler)) {
    navigate(handler(), { replace: true });
    return;
  }
  renderPage(handler, params, options);
});

/**
 * Shared UI pieces for MAWAID: agenda rows, event cards, date tiles, deadline
 * tickets, timelines, the month strip, section labels and page states.
 */
import { el, icon, hostOf, reveal } from './dom.js';
import { to } from './router.js';
import { daysUntil } from './data.js';
import { LINKS, label } from './config.js';

/* -------------------------------------------------------------------------- */
/* Dates                                                                       */
/* -------------------------------------------------------------------------- */

export const parts = (iso) => {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const fmt = (options) => date.toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
  return {
    day: date.getUTCDate(),
    month: fmt({ month: 'long' }),
    mon: fmt({ month: 'short' }),
    year: date.getUTCFullYear(),
    weekday: fmt({ weekday: 'short' }),
  };
};

/** `14 December 2026`. */
export function formatDay(iso) {
  if (!iso) return '';
  const p = parts(iso);
  return `${p.day} ${p.month} ${p.year}`;
}

/** `14–16 December 2026`, `28 Sep – 2 Oct 2026`, `30 Dec 2026 – 2 Jan 2027`. */
export function formatRange(start, end) {
  if (!start) return 'Dates to be announced';
  if (!end || end === start) return formatDay(start);
  const a = parts(start);
  const b = parts(end);
  if (a.year !== b.year) return `${a.day} ${a.mon} ${a.year} – ${b.day} ${b.mon} ${b.year}`;
  if (a.month !== b.month) return `${a.day} ${a.mon} – ${b.day} ${b.mon} ${b.year}`;
  return `${a.day}–${b.day} ${a.month} ${a.year}`;
}

/** `December 2026` from `2026-12`. */
export function monthTitle(key) {
  return new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** `in 3 days`, `tomorrow`, `today`, `2 weeks ago`. */
export function relative(iso, today) {
  const days = daysUntil(iso, today);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days === -1) return 'yesterday';
  const abs = Math.abs(days);
  const span = abs < 14 ? `${abs} days` : abs < 60 ? `${Math.round(abs / 7)} weeks` : abs < 730 ? `${Math.round(abs / 30.4)} months` : `${Math.round(abs / 365)} years`;
  return days > 0 ? `in ${span}` : `${span} ago`;
}

export function placeLabel(event) {
  const cities = event.cities.filter((c) => c.toLowerCase() !== 'online');
  if (cities.length) return cities.join(' · ');
  if (event.format === 'online') return 'Online';
  return 'City to be confirmed';
}

const typeLine = (event) => event.types.map((t) => label('type', t)).join(' · ');

/* -------------------------------------------------------------------------- */
/* Small marks                                                                 */
/* -------------------------------------------------------------------------- */

export function statusChip(event, today) {
  let text = label('when', event.when);
  if (event.when === 'upcoming') text = `Starts ${relative(event.start, today)}`;
  return el('span.chip.chip--status', { dataset: { when: event.when }, text });
}

export function typeChip(type) {
  return el('span.chip.chip--type', { dataset: { type }, text: label('type', type) });
}

/** A two-digit numbered label above each section: `01 · Coming up`. */
export function sectionLabel(index, text) {
  return el('p.kicker', null, el('span.kicker__n', { text: String(index).padStart(2, '0') }), el('span', { text }));
}

export function sectionTitle(index, kicker, title, { lede = null, action = null } = {}) {
  return el('header.sec-title', null,
    el('div.sec-title__text', null,
      sectionLabel(index, kicker),
      el('h2.h2', { text: title }),
      lede && el('p.lede', { text: lede }),
    ),
    action,
  );
}

export function moreLink(text, href) {
  return el('a.more-link', { href }, el('span', { text }), icon('arrow', 16));
}

/* -------------------------------------------------------------------------- */
/* Agenda                                                                      */
/* -------------------------------------------------------------------------- */

/** The left column of an agenda row: weekday, big day, month. */
function agendaDate(event) {
  if (!event.start) {
    return el('div.agenda__date.agenda__date--tba', { 'aria-hidden': 'true' },
      el('span.agenda__wd', { text: event.year || '' }),
      el('span.agenda__day', { text: 'TBA' }));
  }
  const p = parts(event.start);
  const end = event.end && event.end !== event.start ? parts(event.end) : null;
  return el('div.agenda__date', { 'aria-hidden': 'true' },
    el('span.agenda__wd', { text: p.weekday }),
    el('span.agenda__day', { text: String(p.day) }),
    el('span.agenda__mon', { text: end ? p.mon : `${p.mon} ${p.year}` }),
    // A range gets its end on a line of its own, so the column never overflows.
    end && el('span.agenda__to', { text: end.mon === p.mon ? `→ ${end.day}` : `→ ${end.day} ${end.mon}` }));
}

export function agendaRow(event, today) {
  const next = event.openDeadlines[0];
  return el('li.agenda__row', { dataset: { when: event.when } },
    agendaDate(event),
    el('div.agenda__main', null,
      el('div.agenda__types', null, event.types.slice(0, 2).map(typeChip)),
      el('h3.agenda__title', null, el('a', { href: to(event.href), text: event.title })),
      el('p.agenda__meta', null,
        el('span', null, icon('pin', 14), placeLabel(event)),
        event.format !== 'in_person' && placeLabel(event) !== label('format', event.format) && el('span', null, icon('globe', 14), label('format', event.format)),
        el('span', null, icon('calendar', 14), formatRange(event.start, event.end)),
      ),
    ),
    el('div.agenda__side', null,
      statusChip(event, today),
      next && el('span.agenda__deadline', null, icon('flag', 13), `${label('deadline', next.type)} ${relative(next.date, today)}`),
    ),
  );
}

/**
 * Events as an agenda: dated ones under month headings, then a TBA block and
 * the archive. With `group: false` the given order is kept in a single list.
 */
export function agenda(events, today, { group = true, revealRows = true } = {}) {
  const wrap = el('div.agenda');
  const list = (rows) => {
    const ol = el('ol.agenda__list');
    rows.forEach((event, i) => ol.appendChild(revealRows ? reveal(agendaRow(event, today), Math.min(i, 6) * 30) : agendaRow(event, today)));
    return ol;
  };
  if (!group) { wrap.appendChild(list(events)); return wrap; }

  const live = events.filter((e) => e.when === 'ongoing' || e.when === 'upcoming');
  const months = new Map();
  for (const event of live) {
    const key = event.when === 'ongoing' ? 'now' : event.start.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(event);
  }
  const blocks = [
    ...[...months].map(([key, rows]) => [key === 'now' ? 'Happening now' : monthTitle(key), rows, key === 'now' ? 'now' : 'month']),
    ['Dates to be announced', events.filter((e) => e.when === 'undated'), 'tba'],
    ['Archive', events.filter((e) => e.when === 'past'), 'past'],
  ].filter(([, rows]) => rows.length);

  for (const [title, rows, kind] of blocks) {
    wrap.appendChild(el('section.agenda__block', { dataset: { kind } },
      el('h3.agenda__month', null, el('span', { text: title }), el('span.agenda__count', { text: String(rows.length) })),
      list(rows)));
  }
  return wrap;
}

/* -------------------------------------------------------------------------- */
/* Cards (grid view and home)                                                  */
/* -------------------------------------------------------------------------- */

export function eventCard(event, today) {
  const p = event.start ? parts(event.start) : null;
  return el('article.ecard', { dataset: { when: event.when } },
    el('div.ecard__band', null,
      el('span.ecard__date', { text: p ? `${p.day} ${p.mon}` : 'TBA' }),
      el('span.ecard__year', { text: p ? String(p.year) : (event.year || '') }),
    ),
    el('div.ecard__body', null,
      el('p.ecard__type', { text: typeLine(event) }),
      el('h3.ecard__title', null, el('a', { href: to(event.href), text: event.title })),
      el('p.ecard__meta', null, icon('pin', 14), el('span', { text: placeLabel(event) })),
    ),
    el('div.ecard__foot', null, statusChip(event, today)),
  );
}

export function cardGrid(events, today) {
  const grid = el('div.ecards');
  events.forEach((event, i) => grid.appendChild(reveal(eventCard(event, today), Math.min(i, 5) * 50)));
  return grid;
}

/** The big date block on an event page. */
export function dateTile(event) {
  if (!event.start) {
    return el('div.datetile.datetile--tba', { 'aria-hidden': 'true' },
      el('span.datetile__day', { text: 'TBA' }),
      el('span.datetile__mon', { text: event.year ? `Edition ${event.year}` : 'Dates soon' }));
  }
  const a = parts(event.start);
  const b = event.end && event.end !== event.start ? parts(event.end) : null;
  const sameMonth = b && a.mon === b.mon && a.year === b.year;
  return el('div.datetile', { 'aria-hidden': 'true', dataset: { when: event.when } },
    el('span.datetile__day', { text: b ? (sameMonth ? `${a.day}–${b.day}` : `${a.day} ${a.mon}`) : String(a.day) }),
    el('span.datetile__mon', { text: b && !sameMonth ? `→ ${b.day} ${b.mon} ${b.year}` : `${a.month} ${a.year}` }),
  );
}

/* -------------------------------------------------------------------------- */
/* Deadlines                                                                   */
/* -------------------------------------------------------------------------- */

/** A ticket with a countdown, for the home page's horizontal rail. */
export function deadlineTicket(deadline, today) {
  const days = daysUntil(deadline.date, today);
  return el('li.ticket', { dataset: { urgency: days <= 14 ? 'soon' : 'open' } },
    el('div.ticket__count', null,
      el('span.ticket__n', { text: String(days) }),
      el('span.ticket__unit', { text: days === 1 ? 'day left' : 'days left' })),
    el('div.ticket__body', null,
      el('span.ticket__type', { text: label('deadline', deadline.type) }),
      el('a.ticket__event', { href: to(deadline.event.href), text: deadline.event.title }),
      el('span.ticket__date', { text: `${formatDay(deadline.date)}${deadline.time ? ` · ${deadline.time}` : ''}` })),
  );
}

/**
 * A vertical timeline. Items: `{date, title, sub, href?, kind}` where kind is
 * `deadline`, `start`, `end` or `today`. A "today" marker is inserted in order.
 */
export function timeline(items, today, { withToday = true } = {}) {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date));
  if (withToday && sorted.length && sorted[0].date <= today && sorted.at(-1).date >= today) {
    const at = sorted.findIndex((item) => item.date > today);
    sorted.splice(at === -1 ? sorted.length : at, 0, { date: today, title: 'Today', kind: 'today' });
  }
  return el('ol.timeline', null, sorted.map((item) => {
    const past = item.kind !== 'today' && item.date < today;
    const days = daysUntil(item.date, today);
    return el('li.timeline__item', { dataset: { kind: item.kind, past: String(past), soon: String(!past && days <= 14) } },
      el('span.timeline__dot', { 'aria-hidden': 'true' }),
      el('time.timeline__date', { datetime: item.date, text: formatDay(item.date) }),
      el('div.timeline__body', null,
        item.href ? el('a.timeline__title', { href: item.href, text: item.title }) : el('span.timeline__title', { text: item.title }),
        item.sub && el('span.timeline__sub', { text: item.sub }),
      ),
      item.kind !== 'today' && el('span.timeline__left', { text: past ? 'Closed' : relative(item.date, today) }),
    );
  }));
}

/* -------------------------------------------------------------------------- */
/* Overviews                                                                   */
/* -------------------------------------------------------------------------- */

export function typeTiles(rows) {
  return el('ul.tiles', null, rows.map((row) => el('li', null,
    el('a.tile', { href: to('events', { type: row.value }) },
      el('span.tile__n.stat__n', { text: String(row.count) }),
      el('span.tile__label', { text: label('type', row.value) }),
      icon('arrow', 18)),
  )));
}

export function chipCloud(rows, { hrefFor, labelFor = (v) => v }) {
  return el('div.chips', null, rows.map((row) => el('a.chip.chip--link', { href: hrefFor(row) },
    labelFor(row.value), el('span.chip__n', { text: String(row.count) }))));
}

export function externalLinks(links) {
  return el('ul.links', null, links.map(({ kind, url }) => el('li', null,
    el('a', { href: url, rel: 'noopener nofollow', target: '_blank' },
      el('span.links__text', null, el('strong', { text: label('link', kind) }), el('span', { text: hostOf(url) })),
      icon('external', 15),
    ),
  )));
}

export function breadcrumbs(trail) {
  return el('nav.crumbs', { 'aria-label': 'Breadcrumb' },
    trail.flatMap((crumb, i) => [
      i ? el('span', { 'aria-hidden': 'true', text: '›' }) : null,
      crumb.href ? el('a', { href: crumb.href, text: crumb.label }) : el('span', { 'aria-current': 'page', text: crumb.label }),
    ]),
  );
}

export function contributeBand() {
  return el('section.band', null,
    el('div.shell.band__inner', null,
      el('div', null,
        el('p.band__kicker', { text: 'Open data · MAIR community' }),
        el('h2.band__title', { text: 'Organizing an AI event in Morocco? Put it on the map.' }),
        el('p.band__text', { text: 'Suggest an event with its official link, or correct a date that moved. Every change is reviewed in public before it goes live.' }),
      ),
      el('div.band__actions', null,
        el('a.btn.btn--light', { href: LINKS.newEvent, target: '_blank', rel: 'noopener' }, 'Suggest an event', icon('arrow', 16)),
        el('a.btn.btn--outline-light', { href: to('contribute') }, 'How it works'),
      ),
    ),
  );
}

/* -------------------------------------------------------------------------- */
/* States                                                                      */
/* -------------------------------------------------------------------------- */

export function loadingState(count = 5) {
  const list = el('div.skeletons', { 'aria-busy': 'true', 'aria-label': 'Loading events' });
  for (let i = 0; i < count; i += 1) list.appendChild(el('div.skeleton-row', null, el('div.skeleton'), el('div.skeleton'), el('div.skeleton')));
  return list;
}

export function emptyState({ title, text, action = null, mark = 'search' }) {
  return el('div.state', { role: 'status' },
    el('span.state__mark', null, icon(mark, 36)),
    el('p.state__title', { text: title }),
    text && el('p.state__text', { text }),
    action,
  );
}

export function errorState(error, retry) {
  return el('div.state', { role: 'alert' },
    el('span.state__mark', null, icon('calendar', 36)),
    el('p.state__title', { text: 'The event catalog could not be loaded' }),
    el('p.state__text', { text: error?.message || 'Something went wrong while reading catalog/events.json.' }),
    el('div.row', null,
      retry && el('button.btn.btn--primary', { type: 'button', on: { click: retry } }, 'Try again'),
      el('a.btn', { href: LINKS.catalogFile, rel: 'noopener' }, 'Open the data on GitHub'),
    ),
  );
}

export function notFoundState(message = 'We could not find that page.') {
  return el('div.state', null,
    el('span.state__mark', null, icon('spark', 36)),
    el('h1.state__title', { text: 'Nothing on the calendar here' }),
    el('p.state__text', { text: message }),
    el('div.row', null,
      el('a.btn.btn--primary', { href: to('events') }, 'Browse all events'),
      el('a.btn', { href: to('') }, 'Back home'),
    ),
  );
}

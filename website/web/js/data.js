/**
 * Catalog loading and normalisation.
 *
 * Reads the repository's real `catalog/events.json`. Nothing here mutates it:
 * every event keeps a pointer back to its raw record, and derived fields (its
 * place in time, its next deadline) are computed against today's date in
 * Morocco each time the catalog is built.
 */
import { SOURCES, TIMEZONE, WHEN_ORDER, label } from './config.js';

const collator = new Intl.Collator('en');

/** Today as `YYYY-MM-DD` in Moroccan local time. */
export function todayISO(now = new Date()) {
  // en-CA formats as ISO; the time zone keeps late-evening visitors abroad honest.
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

function clean(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function list(value) {
  const raw = value == null ? [] : Array.isArray(value) ? value : [value];
  const out = [];
  for (const item of raw) {
    const text = clean(item);
    if (text && !out.includes(text)) out.push(text);
  }
  return out;
}

function isoDate(value) {
  const text = clean(value);
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : null;
}

/** Where an event sits relative to `today`. */
function whenOf(start, end, today) {
  if (!start) return 'undated';
  const last = end || start;
  if (last < today) return 'past';
  if (start <= today) return 'ongoing';
  return 'upcoming';
}

/** Whole days from `today` to `iso` (both `YYYY-MM-DD`). */
export function daysUntil(iso, today = todayISO()) {
  const a = Date.UTC(...today.split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  const b = Date.UTC(...iso.slice(0, 10).split('-').map((n, i) => Number(n) - (i === 1 ? 1 : 0)));
  return Math.round((b - a) / 86400000);
}

function normalise(raw, today) {
  const location = raw.location || {};
  const start = isoDate(raw.dates?.start);
  const end = isoDate(raw.dates?.end) || start;
  const cities = list(location.cities);
  const links = Object.entries(raw.links || {})
    .filter(([, url]) => typeof url === 'string' && /^https?:\/\//.test(url))
    .map(([kind, url]) => ({ kind, url }));

  const deadlines = (raw.deadlines || [])
    .map((d) => ({
      type: clean(d.type) || 'deadline',
      date: isoDate(d.date),
      time: /T(\d{2}:\d{2})/.exec(d.date || '')?.[1] || null,
      timezone: d.timezone || TIMEZONE,
    }))
    .filter((d) => d.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const when = whenOf(start, end, today);
  // Undated records still carry their edition year in the slug (`aicset-2026`).
  const year = start ? start.slice(0, 4) : (/(20\d{2})(?!.*20\d{2})/.exec(raw.id)?.[1] || null);

  const event = {
    id: raw.id,
    href: `events/${raw.id}`,
    title: clean(raw.title),
    description: clean(raw.description),
    types: list(raw.event_type),
    topics: list(raw.topics),
    audience: list(raw.audience),
    organizers: (raw.organizers || []).map((o) => ({ name: clean(o?.name), url: o?.url || null })).filter((o) => o.name),
    format: raw.format || 'unknown',
    cities,
    venue: clean(location.venue) || null,
    start,
    end,
    when,
    year,
    deadlines,
    openDeadlines: deadlines.filter((d) => d.date >= today),
    links,
    website: links.find((l) => l.kind === 'website')?.url || links[0]?.url || null,
    raw,
  };

  event.searchText = [
    event.title, event.description, event.id,
    ...event.types.map((t) => label('type', t)),
    ...event.topics.map((t) => label('topic', t)),
    ...event.cities, ...event.organizers.map((o) => o.name), event.venue,
  ].filter(Boolean).join(' ').toLowerCase();

  return event;
}

/** Counts values of `pick(event)` across events, most frequent first. */
function countBy(events, pick, order = null) {
  const counts = new Map();
  for (const event of events) for (const value of [].concat(pick(event)).filter(Boolean)) counts.set(value, (counts.get(value) || 0) + 1);
  const rows = [...counts].map(([value, count]) => ({ value, count }));
  if (order) return rows.sort((a, b) => order(a.value, b.value));
  return rows.sort((a, b) => b.count - a.count || collator.compare(a.value, b.value));
}

/** Facet key → the event values it filters on. */
export const FIELD_OF = {
  when: (e) => e.when,
  type: (e) => e.types,
  format: (e) => e.format,
  city: (e) => e.cities,
  topic: (e) => e.topics,
  audience: (e) => e.audience,
  year: (e) => e.year,
  month: (e) => (e.start ? e.start.slice(0, 7) : null),
};

export function buildCatalog(raw, { today = todayISO() } = {}) {
  const events = (raw.events || []).map((record) => normalise(record, today));
  const byId = new Map(events.map((e) => [e.id, e]));

  const facets = {
    when: countBy(events, FIELD_OF.when, (a, b) => WHEN_ORDER.indexOf(a) - WHEN_ORDER.indexOf(b)),
    type: countBy(events, FIELD_OF.type),
    format: countBy(events, FIELD_OF.format),
    city: countBy(events, FIELD_OF.city),
    topic: countBy(events, FIELD_OF.topic),
    audience: countBy(events, FIELD_OF.audience),
    year: countBy(events, FIELD_OF.year, (a, b) => b.localeCompare(a)),
    month: countBy(events, FIELD_OF.month, (a, b) => a.localeCompare(b)),
  };

  const deadlines = events
    .flatMap((event) => event.deadlines.map((deadline) => ({ ...deadline, event })))
    .sort((a, b) => a.date.localeCompare(b.date) || collator.compare(a.event.title, b.event.title));

  const count = (when) => events.filter((e) => e.when === when).length;
  const stats = {
    events: events.length,
    upcoming: count('upcoming'),
    ongoing: count('ongoing'),
    undated: count('undated'),
    past: count('past'),
    openDeadlines: deadlines.filter((d) => d.date >= today).length,
    cities: facets.city.filter((c) => c.value.toLowerCase() !== 'online').length,
    types: facets.type.length,
    topics: facets.topic.length,
    hackathons: events.filter((e) => e.types.includes('hackathon')).length,
  };

  return { name: raw.name, scope: raw.scope, today, events, byId, facets, deadlines, stats };
}

export async function loadCatalog() {
  // `no-cache` revalidates, so a fresh deploy is picked up on the next load.
  const response = await fetch(SOURCES.events, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`catalog/events.json returned ${response.status}.`);
  return buildCatalog(await response.json());
}

/* -------------------------------------------------------------------------- */
/* Querying                                                                    */
/* -------------------------------------------------------------------------- */

function matchesFilter(event, key, values) {
  const field = [].concat(FIELD_OF[key]?.(event) ?? []);
  return values.some((value) => field.includes(value));
}

function score(event, query) {
  const title = event.title.toLowerCase();
  if (title === query) return 100;
  if (title.startsWith(query)) return 80;
  if (title.includes(query)) return 60;
  if (event.cities.some((c) => c.toLowerCase().includes(query))) return 40;
  if (event.topics.some((t) => label('topic', t).toLowerCase().includes(query))) return 30;
  return event.searchText.includes(query) ? 10 : 0;
}

/** Chronological "what is next" order: live and upcoming first, then TBA, then the archive. */
function soonest(a, b) {
  const rank = WHEN_ORDER.indexOf(a.when) - WHEN_ORDER.indexOf(b.when);
  if (rank) return rank;
  if (a.when === 'past') return b.start.localeCompare(a.start) || collator.compare(a.title, b.title);
  if (a.start && b.start) return a.start.localeCompare(b.start) || collator.compare(a.title, b.title);
  return (b.year || '').localeCompare(a.year || '') || collator.compare(a.title, b.title);
}

export const SORTS = {
  soonest: { label: 'Soonest first' },
  relevance: { label: 'Best match' },
  latest: { label: 'Newest dates first' },
  title: { label: 'Title (A–Z)' },
};

/**
 * @param {object} catalog
 * @param {{q?: string, filters?: Record<string, string[]>, sort?: string}} query
 */
export function queryEvents(catalog, { q = '', filters = {}, sort = 'soonest' } = {}, { except = null } = {}) {
  const needle = q.trim().toLowerCase();
  const active = Object.entries(filters).filter(([key, values]) => key !== except && values?.length);
  let rows = catalog.events.filter((event) => active.every(([key, values]) => matchesFilter(event, key, values)));

  if (needle) {
    const scored = rows.map((event) => ({ event, s: score(event, needle) })).filter((row) => row.s > 0);
    if (sort === 'relevance') return scored.sort((a, b) => b.s - a.s || soonest(a.event, b.event)).map((row) => row.event);
    rows = scored.map((row) => row.event);
  }

  if (sort === 'title') return [...rows].sort((a, b) => collator.compare(a.title, b.title));
  if (sort === 'latest') return [...rows].sort((a, b) => (b.start || '').localeCompare(a.start || '') || collator.compare(a.title, b.title));
  return [...rows].sort(soonest);
}

/** Facet counts against every *other* active filter, so options stay reachable. */
export function facetCounts(catalog, state, key) {
  const counts = new Map();
  for (const event of queryEvents(catalog, state, { except: key })) {
    for (const value of [].concat(FIELD_OF[key](event)).filter(Boolean)) counts.set(value, (counts.get(value) || 0) + 1);
  }
  return counts;
}

/** Events sharing the most types and topics with `event`, nearest in time first. */
export function relatedEvents(catalog, event, limit = 3) {
  return catalog.events
    .filter((other) => other.id !== event.id)
    .map((other) => ({
      other,
      s: other.types.filter((t) => event.types.includes(t)).length * 2
        + other.topics.filter((t) => event.topics.includes(t)).length
        + (other.cities.some((c) => event.cities.includes(c)) ? 1 : 0)
        + (other.when === 'upcoming' || other.when === 'ongoing' ? 1 : 0),
    }))
    .filter((row) => row.s > 1)
    .sort((a, b) => b.s - a.s || soonest(a.other, b.other))
    .slice(0, limit)
    .map((row) => row.other);
}

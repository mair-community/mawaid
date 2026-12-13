import { el, icon, reveal, plural } from '../dom.js';
import { to, navigate } from '../router.js';
import { queryEvents, daysUntil } from '../data.js';
import {
  sectionTitle, sectionLabel, moreLink, agenda, deadlineTicket, typeTiles, chipCloud, contributeBand,
  formatRange, placeLabel, parts,
} from '../components.js';
import { liveSearch } from '../livesearch.js';
import { calendar } from '../calendar.js';
import { label } from '../config.js';

function heroSuggestions(catalog, query) {
  const needle = query.toLowerCase();
  const matches = queryEvents(catalog, { q: query, sort: 'relevance' });
  const events = matches.slice(0, 6).map((event) => ({
    mono: event.start ? parts(event.start).mon.toUpperCase() : 'TBA',
    label: event.title,
    meta: [formatRange(event.start, event.end), placeLabel(event)].join(' · '),
    href: to(event.href),
  }));
  const cities = catalog.facets.city
    .filter((c) => c.value.toLowerCase().includes(needle)).slice(0, 2)
    .map((c) => ({ mono: '◎', label: c.value, meta: `City · ${plural(c.count, 'event')}`, href: to('events', { city: c.value }) }));
  const topics = catalog.facets.topic
    .filter((t) => label('topic', t.value).toLowerCase().includes(needle)).slice(0, 3)
    .map((t) => ({ mono: '#', label: label('topic', t.value), meta: `Topic · ${plural(t.count, 'event')}`, href: to('events', { topic: t.value }) }));
  return { items: [...events, ...cities, ...topics], total: matches.length };
}

/** The next dated event as a ticket, with a countdown. */
function nextUp(catalog) {
  const [event] = queryEvents(catalog, { filters: { when: ['ongoing', 'upcoming'] } });
  if (!event) return null;
  const days = event.when === 'ongoing' ? 0 : daysUntil(event.start, catalog.today);
  return el('a.nextup', { href: to(event.href) },
    el('span.nextup__label', { text: event.when === 'ongoing' ? 'Happening now' : 'Next up' }),
    el('span.nextup__count', null,
      el('span.nextup__n', { text: event.when === 'ongoing' ? 'Live' : String(days) }),
      event.when !== 'ongoing' && el('span.nextup__unit', { text: days === 1 ? 'day to go' : 'days to go' })),
    el('span.nextup__title', { text: event.title }),
    el('span.nextup__meta', { text: `${formatRange(event.start, event.end)} · ${placeLabel(event)}` }),
    el('span.nextup__go', null, 'View event', icon('arrow', 16)),
  );
}

function hero(catalog) {
  const { stats } = catalog;
  const input = el('input', {
    type: 'search', name: 'q', id: 'hero-search', size: 1, autocomplete: 'off',
    placeholder: 'Try “hackathon”, “Rabat” or “NLP”', 'aria-label': 'Search events',
  });
  const form = el('form.bigsearch', {
    role: 'search',
    on: { submit: (event) => { event.preventDefault(); navigate(to('events', { q: input.value.trim() })); } },
  }, icon('search', 20), input, el('button.btn.btn--primary', { type: 'submit' }, 'Search'));
  const field = el('div.searchfield', null, form);
  const search = liveSearch(input, {
    host: field,
    suggest: (query) => heroSuggestions(catalog, query),
    onSubmit: (query) => navigate(to('events', { q: query })),
    footer: (query, total) => ({ label: total ? `See all ${plural(total, 'result')} for “${query}”` : `Search every event for “${query}”`, href: to('events', { q: query }) }),
  });

  const node = el('section.hero', null,
    el('div.shell.hero__grid', null,
      el('div.hero__copy', null,
        el('p.hero__ar', { lang: 'ar', dir: 'rtl', text: 'مواعيد' }),
        el('h1.hero__title', null, 'The calendar of ', el('em', { text: 'AI events' }), ' in Morocco.'),
        el('p.hero__lede', { text: 'Conferences, hackathons, seasonal schools and meetups from Tangier to Dakhla, with the dates and deadlines that matter, in one open catalog.' }),
        field,
        el('div.hero__quick', null,
          el('a.chip.chip--link', { href: to('events', { when: ['upcoming', 'ongoing'] }) }, 'Upcoming', el('span.chip__n', { text: String(stats.upcoming + stats.ongoing) })),
          el('a.chip.chip--link', { href: to('deadlines') }, 'Open deadlines', el('span.chip__n', { text: String(stats.openDeadlines) })),
          el('a.chip.chip--link', { href: to('events', { type: 'hackathon' }) }, 'Hackathons', el('span.chip__n', { text: String(stats.hackathons) })),
          el('a.chip.chip--link', { href: to('events', { type: 'conference' }) }, 'Conferences', el('span.chip__n', { text: String(catalog.facets.type.find((t) => t.value === 'conference')?.count || 0) })),
        ),
      ),
      el('aside.hero__aside', null,
        nextUp(catalog),
        el('dl.hero__stats', null,
          ...[[stats.events, 'events'], [stats.cities, 'cities'], [stats.topics, 'topics']].map(([n, text]) => el('div', null,
            el('dt.stat__n', { text: String(n) }), el('dd', { text: text }))),
        ),
      ),
    ),
    el('div.shell.hero__cal', null, calendar(catalog)),
  );
  return { node, search };
}

function comingUp(catalog) {
  const next = queryEvents(catalog, { filters: { when: ['ongoing', 'upcoming'] } }).slice(0, 6);
  return el('section.sec', null,
    el('div.shell', null,
      sectionTitle(1, 'On the calendar', 'Coming up', {
        lede: 'The next events with confirmed dates. Events still waiting on dates are in the full list.',
        action: moreLink('Full agenda', to('events')),
      }),
      next.length ? agenda(next, catalog.today) : el('p.muted', { text: 'No upcoming event has confirmed dates yet.' }),
    ),
  );
}

function deadlinesRail(catalog) {
  const open = catalog.deadlines.filter((d) => d.date >= catalog.today).slice(0, 8);
  if (!open.length) return null;
  return el('section.sec.sec--tint', null,
    el('div.shell', null,
      sectionTitle(2, 'Don’t miss it', 'Deadlines closing soon', {
        lede: `${plural(catalog.stats.openDeadlines, 'open deadline')}: submissions, applications and registrations.`,
        action: moreLink('All deadlines', to('deadlines')),
      }),
      el('ol.tickets', null, open.map((d) => deadlineTicket(d, catalog.today))),
    ),
  );
}

function kinds(catalog) {
  const cities = catalog.facets.city.filter((c) => c.value.toLowerCase() !== 'online');
  return el('section.sec', null,
    el('div.shell', null,
      sectionTitle(3, 'Browse', 'By kind of event', { lede: `${catalog.stats.types} kinds of events, from research conferences to weekend hackathons.` }),
      typeTiles(catalog.facets.type),
      el('div.duo', null,
        el('div', null,
          el('h3.h4', { text: 'Cities' }),
          chipCloud(cities, { hrefFor: (row) => to('events', { city: row.value }) })),
        el('div', null,
          el('h3.h4', { text: 'Popular topics' }),
          chipCloud(catalog.facets.topic.slice(0, 16), { hrefFor: (row) => to('events', { topic: row.value }), labelFor: (v) => label('topic', v) })),
      ),
    ),
  );
}

function subscribe() {
  return el('section.sec', null,
    el('div.shell', null,
      el('div.feed', null,
        el('span.feed__icon', null, icon('calendar', 28)),
        el('div.feed__text', null,
          sectionLabel(4, 'Calendar feed'),
          el('h2.h3', { text: 'Subscribe in Google Calendar, Apple Calendar or Outlook' }),
          el('p.muted', { text: 'Every dated event, updated whenever the catalog changes.' }),
        ),
        el('div.feed__actions', null,
          el('code.feed__url', { text: 'https://mawaid.mair.ma/mawaid.ics' }),
          el('a.btn.btn--primary', { href: `${to('')}mawaid.ics`, download: 'mawaid.ics' }, icon('download', 16), 'Get the .ics'),
        ),
      ),
    ),
  );
}

export default function home(catalog) {
  const { node: heroSection, search } = hero(catalog);
  const page = el('div.home', null,
    heroSection,
    comingUp(catalog),
    deadlinesRail(catalog),
    kinds(catalog),
    subscribe(),
    contributeBand(),
  );
  page.querySelectorAll('.sec-title, .tickets, .tiles, .duo, .feed').forEach((node) => reveal(node));

  return {
    node: page,
    title: 'MAWAID · AI events in Morocco',
    description: `A community-curated calendar of ${catalog.stats.events} AI events in Morocco: conferences, hackathons, summer schools, workshops and meetups, with dates and deadlines.`,
    onLeave: () => search?.destroy(),
  };
}

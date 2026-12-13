import { el, icon, plural } from '../dom.js';
import { to } from '../router.js';
import { relatedEvents } from '../data.js';
import {
  breadcrumbs, cardGrid, externalLinks, notFoundState, statusChip, typeChip, formatRange, placeLabel, dateTile, timeline, chipCloud,
} from '../components.js';
import { toICS } from '../ics.js';
import { ORIGIN, LINKS, label } from '../config.js';

/** schema.org Event, so search engines can show dates and places. */
function structuredData(event) {
  const place = event.cities.filter((c) => c.toLowerCase() !== 'online');
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description,
    url: `${ORIGIN}/${event.href}`,
    eventAttendanceMode: `https://schema.org/${{ online: 'OnlineEventAttendanceMode', hybrid: 'MixedEventAttendanceMode' }[event.format] || 'OfflineEventAttendanceMode'}`,
    location: event.format === 'online'
      ? { '@type': 'VirtualLocation', url: event.website || `${ORIGIN}/${event.href}` }
      : { '@type': 'Place', name: event.venue || place.join(', ') || 'Morocco', address: { '@type': 'PostalAddress', addressLocality: place.join(', ') || undefined, addressCountry: 'MA' } },
  };
  if (event.start) { data.startDate = event.start; data.endDate = event.end || event.start; }
  if (event.organizers.length) data.organizer = event.organizers.map((o) => ({ '@type': 'Organization', name: o.name, url: o.url || undefined }));
  return el('script', { type: 'application/ld+json', text: JSON.stringify(data) });
}

function downloadICS(event) {
  const blob = new Blob([toICS([event], { name: event.title })], { type: 'text/calendar' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: `${event.id}.ics` });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function fact(iconName, key, value) {
  if (value == null || (Array.isArray(value) && !value.length)) return null;
  const body = value instanceof Node ? value : el('span', { text: Array.isArray(value) ? value.join(', ') : String(value) });
  return el('div.fact', null, el('span.fact__icon', null, icon(iconName, 18)), el('div', null, el('dt', { text: key }), el('dd', null, body)));
}

export default function eventPage(catalog, { id }) {
  const event = catalog.byId.get(id);
  if (!event) {
    return { node: el('div.shell', null, notFoundState(`No event with the id “${id}” is in the catalog.`)), title: 'Event not found · MAWAID', status: 404 };
  }
  const { today } = catalog;
  const related = relatedEvents(catalog, event);

  const milestones = [
    ...event.deadlines.map((d) => ({ date: d.date, title: label('deadline', d.type), sub: d.time ? `${d.time} · ${d.timezone}` : null, kind: 'deadline' })),
    event.start && { date: event.start, title: event.end && event.end !== event.start ? 'Event begins' : 'Event day', sub: placeLabel(event), kind: 'start' },
    event.end && event.end !== event.start && { date: event.end, title: 'Event ends', kind: 'end' },
  ].filter(Boolean);

  const organizers = event.organizers.length
    ? el('span', null, event.organizers.flatMap((o, i) => [i ? ', ' : null, o.url ? el('a', { href: o.url, target: '_blank', rel: 'noopener nofollow', text: o.name }) : o.name]))
    : null;

  const head = el('header.ev-head', null,
    el('div.shell', null,
      breadcrumbs([{ label: 'Home', href: to('') }, { label: 'Agenda', href: to('events') }, { label: event.title }]),
      el('div.ev-head__grid', null,
        dateTile(event),
        el('div.ev-head__text', null,
          el('div.ev-head__chips', null, statusChip(event, today), event.types.map(typeChip)),
          el('h1.ev-head__title', { text: event.title }),
          event.description && el('p.lede', { text: event.description }),
          el('div.row', null,
            event.website && el('a.btn.btn--primary', { href: event.website, target: '_blank', rel: 'noopener nofollow' }, 'Official page', icon('external', 15)),
            event.start && el('button.btn', { type: 'button', on: { click: () => downloadICS(event) } }, icon('calendar', 16), 'Add to calendar'),
          ),
        ),
      ),
    ),
  );

  const main = el('div.ev-main', null,
    el('section.panel', null,
      el('h2.h4', { text: 'At a glance' }),
      el('dl.facts', null,
        fact('calendar', 'When', formatRange(event.start, event.end)),
        fact('pin', 'Where', [placeLabel(event), event.venue].filter(Boolean).join(' · ')),
        fact('globe', 'Format', label('format', event.format)),
        fact('users', 'Audience', event.audience.map((a) => label('audience', a))),
        fact('building', 'Organizers', organizers),
      ),
    ),
    milestones.length ? el('section.panel', null,
      el('h2.h4', { text: 'Key dates' }),
      timeline(milestones, today),
    ) : el('section.panel.panel--quiet', null,
      el('h2.h4', { text: 'Key dates' }),
      el('p.muted', { text: 'No dates or deadlines have been published for this edition yet. Check the official page, or tell us when they are announced.' }),
    ),
    event.topics.length ? el('section.panel', null,
      el('h2.h4', { text: 'Topics' }),
      chipCloud(event.topics.map((t) => ({ value: t, count: catalog.facets.topic.find((r) => r.value === t)?.count || 0 })), {
        hrefFor: (row) => to('events', { topic: row.value }), labelFor: (v) => label('topic', v),
      }),
    ) : null,
  );

  const aside = el('aside.ev-aside', null,
    el('div.panel.panel--sticky', null,
      el('h2.h4', { text: 'Official links' }),
      event.links.length ? externalLinks(event.links) : el('p.muted.small', { text: 'No official link recorded yet.' }),
      el('p.small.muted', { text: 'Dates, fees and eligibility on the official page always take precedence over this catalog.' }),
      el('hr'),
      el('div.stack-sm', null,
        ...event.types.map((t) => el('a.side-link', { href: to('events', { type: t }) }, `More ${label('type', t).toLowerCase()}s`, icon('arrow', 15))),
        ...event.cities.filter((c) => c.toLowerCase() !== 'online').map((c) => el('a.side-link', { href: to('events', { city: c }) }, `More in ${c}`, icon('arrow', 15))),
        el('a.side-link', {
          href: `${LINKS.repo}/issues/new?template=add-event.yml&title=${encodeURIComponent(`[Correction]: ${event.title}`)}`, target: '_blank', rel: 'noopener',
        }, 'Report a correction', icon('external', 14)),
      ),
    ),
  );

  const page = el('div.event-page', null,
    structuredData(event),
    head,
    el('div.shell.ev-body', null, main, aside),
    related.length ? el('section.sec.sec--tint', null,
      el('div.shell', null,
        el('h2.h3.sec-sub', { text: 'You might also like' }),
        cardGrid(related, today)),
    ) : null,
  );

  const when = event.start ? formatRange(event.start, event.end) : 'dates to be announced';
  return {
    node: page,
    title: `${event.title} · MAWAID`,
    description: `${event.description} ${placeLabel(event)}, ${when}.${event.openDeadlines.length ? ` ${plural(event.openDeadlines.length, 'open deadline')}.` : ''}`.slice(0, 300),
  };
}

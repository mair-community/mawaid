import { el, reveal, plural } from '../dom.js';
import { to } from '../router.js';
import { timeline, emptyState, contributeBand, monthTitle, placeLabel } from '../components.js';
import { LINKS, label } from '../config.js';

const item = (d) => ({
  date: d.date,
  title: d.event.title,
  href: to(d.event.href),
  sub: [label('deadline', d.type), placeLabel(d.event), d.time ? `${d.time} (${d.timezone})` : null].filter(Boolean).join(' · '),
  kind: 'deadline',
});

export default function deadlines(catalog) {
  const { today } = catalog;
  const open = catalog.deadlines.filter((d) => d.date >= today);
  const closed = catalog.deadlines.filter((d) => d.date < today).reverse();

  const months = new Map();
  for (const d of open) {
    const key = d.date.slice(0, 7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(d);
  }

  const page = el('div.deadlines-page', null,
    el('header.page-head', null,
      el('div.shell', null,
        el('p.kicker', null, el('span.kicker__n', { text: String(open.length) }), el('span', { text: 'open deadlines' })),
        el('h1.h1', { text: 'Deadlines' }),
        el('p.lede', { text: 'Paper submissions, applications and registrations across Moroccan AI events, in the order they close. Always confirm the exact time and time zone on the official page.' }),
      ),
    ),
    el('div.shell.dl-body', null,
      open.length
        ? el('div.dl-months', null, [...months].map(([key, list]) => reveal(el('section.dl-month', null,
          el('h2.dl-month__title', null, el('span', { text: monthTitle(key) }), el('span.agenda__count', { text: String(list.length) })),
          timeline(list.map(item), today, { withToday: false }),
        ))))
        : emptyState({
          title: 'No open deadlines right now',
          text: 'No event in the catalog has a deadline ahead of today. Know of one? Add it.',
          action: el('a.btn.btn--primary', { href: LINKS.newEvent, target: '_blank', rel: 'noopener' }, 'Suggest an event'),
          mark: 'flag',
        }),
      closed.length ? el('details.archive', null,
        el('summary', null, `Closed deadlines (${closed.length})`),
        timeline(closed.map(item), today, { withToday: false }),
      ) : null,
      el('p.small.muted.dl-note', null,
        'Only deadlines recorded in the catalog appear here; many events publish theirs late. See ',
        el('a', { href: to('events', { when: ['upcoming', 'ongoing'] }), text: 'upcoming events' }),
        ' for the full picture.'),
    ),
    contributeBand(),
  );

  return {
    node: page,
    title: 'Deadlines · MAWAID',
    description: `${plural(open.length, 'open deadline')} for AI conferences, hackathons and schools in Morocco: paper submissions, applications and registrations, soonest first.`,
  };
}

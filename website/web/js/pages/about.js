import { el, icon } from '../dom.js';
import { to } from '../router.js';
import { sectionTitle, contributeBand } from '../components.js';
import { LINKS } from '../config.js';

export default function about(catalog) {
  const { stats } = catalog;
  const page = el('div.prose-page', null,
    el('header.page-head', null,
      el('div.shell', null,
        el('p.kicker', null, el('span.kicker__n', { text: 'مواعيد' }), el('span', { text: '“appointments”' })),
        el('h1.h1', { text: 'One open calendar for AI events in Morocco.' }),
        el('p.lede', { text: 'AI events in Morocco are announced across university pages, conference sites, social media and community channels. MAWAID brings them together into one structured, reusable catalog.' }),
        el('div.row', null,
          el('a.btn.btn--primary', { href: to('events') }, 'Open the agenda', icon('arrow', 16)),
          el('a.btn', { href: LINKS.mair, target: '_blank', rel: 'noopener' }, 'About MAIR', icon('external', 15)),
        ),
      ),
    ),

    el('section.sec', null,
      el('div.shell.duo.duo--wide', null,
        el('div.prose', null,
          el('h2.h3', { text: 'What it is' }),
          el('p', { text: 'MAWAID is a community-maintained catalog of conferences, workshops, hackathons, seasonal schools, meetups, competitions, seminars and other AI-related events taking place in Morocco.' }),
          el('p', { text: 'It helps students, researchers and builders find events and catch application and submission deadlines, and it keeps an archive of past events as an open dataset for anyone studying the ecosystem.' }),
          el('h2.h3', { text: 'What it is not' }),
          el('p', { text: 'It is not an organizer, a ticketing service or an endorsement. Dates, venues, fees and registration conditions change, so the official page linked on every event always takes precedence.' }),
        ),
        el('div.panel', null,
          el('dl.bigstats', null,
            ...[[stats.events, 'events'], [stats.upcoming + stats.ongoing, 'upcoming or live'], [stats.cities, 'cities'], [stats.topics, 'topic tags']]
              .map(([n, text]) => el('div', null, el('dt.stat__n', { text: String(n) }), el('dd', { text }))),
          ),
          el('p.small.muted', { text: 'Computed from catalog/events.json when the page loads, so these numbers never drift from the data.' }),
          el('div.row', null,
            el('a.btn.btn--sm', { href: `${to('')}catalog/events.json`, target: '_blank', rel: 'noopener' }, 'events.json'),
            el('a.btn.btn--sm', { href: `${to('')}mawaid.ics`, download: 'mawaid.ics' }, 'mawaid.ics'),
            el('a.btn.btn--sm.btn--ghost', { href: LINKS.schema, target: '_blank', rel: 'noopener' }, 'Schema', icon('external', 14)),
          ),
        ),
      ),
    ),

    el('section.sec.sec--tint', null,
      el('div.shell', null,
        sectionTitle(1, 'Method', 'How an event gets in', { lede: 'The rules are short on purpose, so the catalog stays trustworthy.' }),
        el('ol.steps', null, [
          ['In Morocco, about AI', 'The event takes place in Morocco, or is an explicitly Morocco-focused online event, with a clear AI, machine learning, data, robotics or computing component.'],
          ['Backed by a public source', 'Every event links to an official website, organizer page or registration page.'],
          ['Nothing is guessed', 'Unknown dates, cities, organizers or deadlines stay empty. “To be announced” beats a wrong date.'],
          ['Reviewed in public', 'Every change is a pull request, validated against a published JSON schema before it is merged and deployed.'],
        ].map(([title, text], i) => el('li.step', null,
          el('span.step__n', { text: String(i + 1) }),
          el('h3.h4', { text: title }),
          el('p.small.muted', { text }))),
        ),
      ),
    ),

    el('section.sec', null,
      el('div.shell.prose', null,
        el('h2.h3', { text: 'Part of the MAIR ecosystem' }),
        el('p', null, 'MAWAID is a MAIR community project, alongside ',
          el('a', { href: LINKS.madrasa, text: 'MADRASA' }),
          ', the catalog of AI education programs and research structures in Morocco. Both are open data on GitHub under the MIT License.'),
      ),
    ),
    contributeBand(),
  );

  return {
    node: page,
    title: 'About · MAWAID',
    description: 'MAWAID is an open, community-maintained catalog of AI events in Morocco, built by the MAIR community. How events are sourced, reviewed and published.',
  };
}

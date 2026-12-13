import { el, icon } from '../dom.js';
import { sectionTitle, contributeBand } from '../components.js';
import { LINKS } from '../config.js';

const EXAMPLE = `{
  "id": "example-ai-event-2027",
  "title": "Example AI Event 2027",
  "event_type": ["conference", "workshop"],
  "description": "Short description of the event.",
  "topics": ["machine-learning", "generative-ai"],
  "audience": ["students", "researchers"],
  "organizers": [{ "name": "Example Organization", "url": "https://example.org" }],
  "format": "in_person",
  "location": { "cities": ["Rabat"], "countries": ["Morocco"], "venue": null },
  "dates": { "start": "2027-05-15", "end": "2027-05-17" },
  "deadlines": [
    { "type": "paper_submission", "date": "2027-02-15T23:59:00", "timezone": "Africa/Casablanca" }
  ],
  "links": { "website": "https://example.org" }
}`;

export default function contribute() {
  const page = el('div.prose-page', null,
    el('header.page-head', null,
      el('div.shell', null,
        el('p.kicker', null, el('span.kicker__n', { text: '+1' }), el('span', { text: 'Contribute' })),
        el('h1.h1', { text: 'Add an event, or fix one that moved.' }),
        el('p.lede', { text: 'MAWAID grows through small, sourced contributions. Corrections are as valuable as new events: if a date, venue or deadline changed, update the existing record rather than adding a duplicate.' }),
        el('div.row', null,
          el('a.btn.btn--primary', { href: LINKS.newEvent, target: '_blank', rel: 'noopener' }, 'Suggest an event', icon('external', 15)),
          el('a.btn', { href: LINKS.discord, target: '_blank', rel: 'noopener' }, 'Ask on Discord'),
        ),
      ),
    ),

    el('section.sec', null,
      el('div.shell', null,
        sectionTitle(1, 'Choose one', 'Two ways in', { lede: 'Only a GitHub account is needed. Maintainers review every change before it is published.' }),
        el('div.duo', null,
          el('a.option', { href: LINKS.newEvent, target: '_blank', rel: 'noopener' },
            el('span.option__n', { text: 'A' }),
            el('h3.h4', { text: 'Open an issue' }),
            el('p.small.muted', { text: 'Fill in the “Add an event” form with the event name, its official link, and whatever dates and cities are confirmed. A maintainer turns it into a catalog entry.' }),
            el('span.more-link', null, el('span', { text: 'Open the form' }), icon('arrow', 16))),
          el('a.option', { href: LINKS.contributing, target: '_blank', rel: 'noopener' },
            el('span.option__n', { text: 'B' }),
            el('h3.h4', { text: 'Send a pull request' }),
            el('p.small.muted', { text: 'Edit catalog/events.json directly, run the validation scripts, and open a focused pull request naming the official source you used.' }),
            el('span.more-link', null, el('span', { text: 'Read CONTRIBUTING.md' }), icon('arrow', 16))),
        ),
      ),
    ),

    el('section.sec.sec--tint', null,
      el('div.shell.duo.duo--wide', null,
        el('div.prose', null,
          el('h2.h3', { text: 'The rules' }),
          el('ul', null,
            el('li', { text: 'The event takes place in Morocco (or is a Morocco-focused online event) and has a clear AI-related component.' }),
            el('li', { text: 'It fits at least one controlled event type, such as conference, hackathon, workshop or summer_school.' }),
            el('li', { text: 'It links to at least one public source, preferably the official event or organizer page.' }),
            el('li', { text: 'Unknown dates, cities, organizers and deadlines stay empty or null. Never guess.' }),
            el('li', { text: 'Descriptions are short and factual.' }),
          ),
          el('h2.h3', { text: 'Before you open a pull request' }),
          el('pre', null, el('code', { text: 'python scripts/validate_catalog.py\npython scripts/build_stats.py' })),
          el('p', null, 'Field definitions live in ', el('a', { href: LINKS.schema, text: 'docs/schema.md' }), '.'),
        ),
        el('div.prose', null,
          el('h2.h3', { text: 'One event, as JSON' }),
          el('pre', null, el('code', { text: EXAMPLE })),
        ),
      ),
    ),
    contributeBand(),
  );

  return {
    node: page,
    title: 'Contribute · MAWAID',
    description: 'Suggest an AI event in Morocco or correct an existing one. MAWAID is open data on GitHub, reviewed by the MAIR community.',
  };
}

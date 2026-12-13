/**
 * The home page calendar: a month grid (Monday first) with every event day
 * and deadline marked, previous/next navigation, and beside it the list of
 * that month's events. Choosing a day narrows the list to that day.
 */
import { el, icon, plural } from './dom.js';
import { to } from './router.js';
import { label } from './config.js';
import { monthTitle, formatRange, formatDay, placeLabel, statusChip, parts } from './components.js';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const shiftMonth = (key, by) => {
  const [y, m] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

/** Events whose dates touch `day`, and deadlines falling on it. */
function onDay(catalog, day) {
  return {
    events: catalog.events.filter((e) => e.start && e.start <= day && (e.end || e.start) >= day),
    deadlines: catalog.deadlines.filter((d) => d.date === day),
  };
}

/** Events overlapping the month, and deadlines inside it. */
function inMonth(catalog, key) {
  const first = `${key}-01`;
  const [y, m] = key.split('-').map(Number);
  const last = iso(y, m, 0); // day 0 of the next month: the last day of this one
  return {
    events: catalog.events
      .filter((e) => e.start && e.start <= last && (e.end || e.start) >= first)
      .sort((a, b) => a.start.localeCompare(b.start)),
    deadlines: catalog.deadlines.filter((d) => d.date.startsWith(key)),
  };
}

function eventItem(event, today) {
  const p = parts(event.start);
  return el('li.cal-item', { dataset: { when: event.when } },
    el('span.cal-item__date', { 'aria-hidden': 'true' },
      el('span.cal-item__day', { text: String(p.day) }),
      el('span.cal-item__mon', { text: p.mon })),
    el('div.cal-item__body', null,
      el('a.cal-item__title', { href: to(event.href), text: event.title }),
      el('span.cal-item__meta', { text: `${event.types.map((t) => label('type', t)).join(' · ')} · ${placeLabel(event)} · ${formatRange(event.start, event.end)}` })),
    statusChip(event, today),
  );
}

function deadlineItem(deadline) {
  const p = parts(deadline.date);
  return el('li.cal-item.cal-item--deadline', null,
    el('span.cal-item__date', { 'aria-hidden': 'true' },
      el('span.cal-item__day', { text: String(p.day) }),
      el('span.cal-item__mon', { text: p.mon })),
    el('div.cal-item__body', null,
      el('span.cal-item__kind', null, icon('flag', 12), label('deadline', deadline.type)),
      el('a.cal-item__title', { href: to(deadline.event.href), text: deadline.event.title })),
  );
}

export function calendar(catalog) {
  const { today } = catalog;
  const dated = catalog.events.filter((e) => e.start);
  const months = [today.slice(0, 7), ...dated.map((e) => e.start.slice(0, 7)), ...dated.map((e) => (e.end || e.start).slice(0, 7)), ...catalog.deadlines.map((d) => d.date.slice(0, 7))].sort();
  const minMonth = months[0];
  const maxMonth = months.at(-1);

  let month = today.slice(0, 7);
  let selected = null;

  const title = el('h3.cal__title', { 'aria-live': 'polite' });
  const prev = el('button.cal__nav', { type: 'button', 'aria-label': 'Previous month' }, icon('back', 18));
  const next = el('button.cal__nav', { type: 'button', 'aria-label': 'Next month' }, icon('arrow', 18));
  const todayBtn = el('button.cal__today', { type: 'button', text: 'Today' });
  const grid = el('div.cal__grid', { role: 'grid', 'aria-label': 'Event calendar' });
  const listHead = el('div.cal-list__head');
  const list = el('ol.cal-list__items');

  prev.addEventListener('click', () => go(shiftMonth(month, -1)));
  next.addEventListener('click', () => go(shiftMonth(month, 1)));
  todayBtn.addEventListener('click', () => { selected = null; go(today.slice(0, 7), today); });

  function go(key, select = null) {
    month = key;
    selected = select;
    render();
  }

  /** The next or previous month that has anything on it, for the empty state. */
  function nearestBusy(direction) {
    let key = shiftMonth(month, direction);
    while (key >= minMonth && key <= maxMonth) {
      const { events, deadlines } = inMonth(catalog, key);
      if (events.length || deadlines.length) return key;
      key = shiftMonth(key, direction);
    }
    return null;
  }

  function renderGrid() {
    const [y, m] = month.split('-').map(Number);
    const firstDow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
    const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const cells = Math.ceil((firstDow + daysIn) / 7) * 7;

    grid.replaceChildren(
      el('div.cal__row.cal__row--head', { role: 'row' }, WEEKDAYS.map((d) => el('span.cal__wd', { role: 'columnheader', text: d }))),
    );
    let row = null;
    for (let i = 0; i < cells; i += 1) {
      if (i % 7 === 0) { row = el('div.cal__row', { role: 'row' }); grid.appendChild(row); }
      const day = iso(y, m - 1, i - firstDow + 1);
      const outside = !day.startsWith(month);
      const { events, deadlines } = onDay(catalog, day);
      const starts = events.filter((e) => e.start === day);
      const flags = [];
      if (events.length) flags.push(plural(events.length, 'event'));
      if (deadlines.length) flags.push(plural(deadlines.length, 'deadline'));

      const cell = el('button.cal__day', {
        type: 'button',
        role: 'gridcell',
        'aria-label': `${formatDay(day)}${flags.length ? `: ${flags.join(', ')}` : ''}`,
        'aria-pressed': String(selected === day),
        dataset: {
          outside: String(outside),
          today: String(day === today),
          past: String(day < today),
          busy: String(events.length > 0),
          // Multi-day events read as one band across the week.
          span: events.some((e) => e.end && e.end !== e.start) ? (events.some((e) => e.start === day) ? 'start' : events.some((e) => e.end === day) ? 'end' : 'mid') : 'none',
        },
      },
        el('span.cal__n', { text: String(Number(day.slice(8))) }),
        el('span.cal__marks', { 'aria-hidden': 'true' },
          ...starts.slice(0, 3).map(() => el('span.cal__dot')),
          deadlines.length ? el('span.cal__flag') : null),
      );
      cell.addEventListener('click', () => {
        if (outside) { go(day.slice(0, 7), day); return; }
        selected = selected === day ? null : day;
        render();
      });
      row.appendChild(cell);
    }
  }

  function renderList() {
    const scope = selected ? onDay(catalog, selected) : inMonth(catalog, month);
    const heading = selected ? formatDay(selected) : `In ${monthTitle(month)}`;
    const summary = [plural(scope.events.length, 'event'), scope.deadlines.length ? plural(scope.deadlines.length, 'deadline') : null].filter(Boolean).join(' · ');

    listHead.replaceChildren(el('div', null, el('p.cal-list__title', { text: heading }), el('p.cal-list__sum', { text: summary })));
    if (selected) listHead.appendChild(el('button.cal__today', { type: 'button', text: 'Whole month', on: { click: () => { selected = null; render(); } } }));

    list.replaceChildren();
    for (const event of scope.events) list.appendChild(eventItem(event, today));
    for (const deadline of scope.deadlines) list.appendChild(deadlineItem(deadline));

    if (!scope.events.length && !scope.deadlines.length) {
      const later = nearestBusy(1);
      const earlier = nearestBusy(-1);
      list.appendChild(el('li.cal-empty', null,
        el('p', { text: selected ? 'Nothing recorded on this day.' : 'Nothing recorded this month yet.' }),
        el('div.row', null,
          later && el('button.btn.btn--sm', { type: 'button', on: { click: () => go(later) } }, `Next: ${monthTitle(later)}`, icon('arrow', 14)),
          !later && earlier && el('button.btn.btn--sm', { type: 'button', on: { click: () => go(earlier) } }, icon('back', 14), `Back to ${monthTitle(earlier)}`),
        )));
    }
  }

  function render() {
    const [y, m] = month.split('-').map(Number);
    title.replaceChildren(
      el('span', { text: new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) }),
      el('span.cal__year', { text: String(y) }));
    prev.disabled = month <= minMonth;
    next.disabled = month >= maxMonth;
    todayBtn.hidden = month === today.slice(0, 7) && !selected;
    renderGrid();
    renderList();
  }

  render();

  return el('div.cal', null,
    el('div.cal__panel', null,
      el('div.cal__bar', null, title, el('div.cal__controls', null, todayBtn, prev, next)),
      grid,
      el('p.cal__legend', null,
        el('span', null, el('span.cal__dot'), 'Event starts'),
        el('span', null, el('span.cal__band'), 'Event days'),
        el('span', null, el('span.cal__flag'), 'Deadline')),
    ),
    el('div.cal-list', null, listHead, list,
      el('a.more-link', { href: to('events') }, el('span', { text: 'Open the full agenda' }), icon('arrow', 16))),
  );
}

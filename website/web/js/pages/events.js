import { el, icon, debounce, plural } from '../dom.js';
import { to, setQuery, query as urlQuery } from '../router.js';
import { queryEvents, facetCounts, SORTS } from '../data.js';
import { agenda, cardGrid, emptyState, monthTitle } from '../components.js';
import { SEARCH_DEBOUNCE } from '../livesearch.js';
import { enhanceSelect, enhanceMultiSelect } from '../islands.js';
import { LINKS, label } from '../config.js';

/** Dropdown filters in the toolbar, in order. `when` has its own chip row. */
const DROPDOWNS = [
  { key: 'type', label: 'Type', group: 'type' },
  { key: 'city', label: 'City' },
  { key: 'topic', label: 'Topic', group: 'topic' },
  { key: 'format', label: 'Format', group: 'format' },
  { key: 'audience', label: 'Audience', group: 'audience' },
  { key: 'year', label: 'Year' },
];
const WHEN_CHIPS = [
  { value: null, text: 'All' },
  { value: 'upcoming', text: 'Upcoming', also: ['ongoing'] },
  { value: 'undated', text: 'Dates TBA' },
  { value: 'past', text: 'Past' },
];
const FILTER_KEYS = ['when', 'month', ...DROPDOWNS.map((d) => d.key)];

const valueLabel = (key, value) => {
  if (key === 'month') return monthTitle(value);
  const group = key === 'when' ? 'when' : DROPDOWNS.find((d) => d.key === key)?.group;
  return group ? label(group, value) : value;
};

function readState() {
  const params = urlQuery();
  const filters = {};
  for (const key of FILTER_KEYS) {
    const raw = params.get(key);
    if (raw) filters[key] = raw.split(',').map((v) => v.trim()).filter(Boolean);
  }
  const q = params.get('q') || '';
  const requested = params.get('sort');
  const sort = SORTS[requested] ? requested : q ? 'relevance' : 'soonest';
  const view = params.get('view') === 'grid' ? 'grid' : 'agenda';
  return { q, filters, sort, view };
}

function writeState(state) {
  setQuery({
    q: state.q || null,
    ...Object.fromEntries(FILTER_KEYS.map((key) => [key, state.filters[key]?.length ? state.filters[key] : null])),
    sort: state.sort === 'soonest' || (state.sort === 'relevance' && state.q) ? null : state.sort,
    view: state.view === 'grid' ? 'grid' : null,
  });
}

export default function events(catalog) {
  const state = readState();
  const { today, stats } = catalog;
  const islands = [];

  /* ---------------------------------------------------------------- search */
  const searchInput = el('input', {
    type: 'search', value: state.q, size: 1, autocomplete: 'off',
    placeholder: 'Search by title, city, topic or organizer', 'aria-label': 'Search events',
  });
  searchInput.addEventListener('input', debounce(() => {
    const had = Boolean(state.q);
    state.q = searchInput.value.trim();
    if (state.q && !had && state.sort === 'soonest') state.sort = 'relevance';
    if (!state.q && state.sort === 'relevance') state.sort = 'soonest';
    update();
  }, SEARCH_DEBOUNCE));

  /* ------------------------------------------------------------- when chips */
  const whenButtons = WHEN_CHIPS.map((chip) => {
    const button = el('button.seg', { type: 'button' }, el('span', { text: chip.text }), el('span.seg__n'));
    button.addEventListener('click', () => {
      if (chip.value) state.filters.when = [chip.value, ...(chip.also || [])];
      else delete state.filters.when;
      update();
    });
    return { chip, button };
  });
  const whenRow = el('div.segs', { role: 'group', 'aria-label': 'When' }, whenButtons.map((w) => w.button));

  /* -------------------------------------------------------------- dropdowns */
  const dropdowns = DROPDOWNS.map((dropdown) => {
    const rows = catalog.facets[dropdown.key] || [];
    const native = el('select.native-select', { multiple: true, 'aria-label': dropdown.label },
      rows.map((row) => el('option', { value: row.value, text: valueLabel(dropdown.key, row.value) })));
    native.addEventListener('change', () => {
      const values = [...native.selectedOptions].map((o) => o.value);
      if (values.length) state.filters[dropdown.key] = values; else delete state.filters[dropdown.key];
      update();
    });
    const wrap = el('div.filter', null, native);
    const item = { ...dropdown, rows, native, wrap, island: null };
    enhanceMultiSelect(native, {
      ariaLabel: `Filter by ${dropdown.label.toLowerCase()}`,
      placeholder: dropdown.label,
      options: optionsFor(item),
      value: state.filters[dropdown.key] || [],
      onChange: (values) => {
        if (values.length) state.filters[dropdown.key] = values; else delete state.filters[dropdown.key];
        update();
      },
    }).then((handle) => { item.island = handle; if (handle) islands.push(handle); });
    return item;
  });

  function optionsFor(item) {
    const counts = facetCounts(catalog, state, item.key);
    return item.rows.map((row) => ({ value: row.value, label: valueLabel(item.key, row.value), count: counts.get(row.value) || 0 }));
  }

  /* ------------------------------------------------------------ sort & view */
  const sortSelect = el('select.native-select', { 'aria-label': 'Sort events' },
    Object.entries(SORTS).map(([value, { label: text }]) => el('option', { value, text, selected: value === state.sort })));
  sortSelect.addEventListener('change', () => { state.sort = sortSelect.value; update(); });
  let sortIsland = null;
  enhanceSelect(sortSelect, { ariaLabel: 'Sort events', onChange: (value) => { state.sort = value; update(); } })
    .then((handle) => { sortIsland = handle; if (handle) islands.push(handle); });

  const viewButtons = [['agenda', 'Agenda', 'layers'], ['grid', 'Grid', 'spark']].map(([value, text, glyph]) => {
    const button = el('button.view-btn', { type: 'button', 'aria-label': `${text} view`, title: `${text} view` }, icon(glyph, 16), el('span', { text }));
    button.addEventListener('click', () => { state.view = value; update(); });
    return [value, button];
  });

  /* ---------------------------------------------------------------- results */
  const countLine = el('p.count', { role: 'status', 'aria-live': 'polite' });
  const pills = el('div.pills');
  const body = el('div.results');

  function resetAll() {
    state.filters = {};
    state.q = '';
    if (state.sort === 'relevance') state.sort = 'soonest';
    searchInput.value = '';
    update();
  }

  function renderPills() {
    pills.replaceChildren();
    const active = Object.entries(state.filters)
      .filter(([key]) => key !== 'when')
      .flatMap(([key, values]) => values.map((value) => ({ key, value })));
    for (const { key, value } of active) {
      pills.appendChild(el('button.pill', {
        type: 'button',
        on: { click: () => {
          state.filters[key] = state.filters[key].filter((v) => v !== value);
          if (!state.filters[key].length) delete state.filters[key];
          update();
        } },
      }, el('span', { text: valueLabel(key, value) }), el('span.pill__x', { 'aria-hidden': 'true', text: '×' }), el('span.sr-only', { text: ' (remove filter)' })));
    }
    if (active.length || state.q) pills.appendChild(el('button.pill.pill--clear', { type: 'button', text: 'Clear everything', on: { click: resetAll } }));
  }

  function update({ pushUrl = true } = {}) {
    const rows = queryEvents(catalog, state);

    const whenCounts = facetCounts(catalog, state, 'when');
    const whenKey = (state.filters.when || [])[0] || null;
    for (const { chip, button } of whenButtons) {
      const n = chip.value ? [chip.value, ...(chip.also || [])].reduce((sum, v) => sum + (whenCounts.get(v) || 0), 0)
        : [...whenCounts.values()].reduce((a, b) => a + b, 0);
      button.querySelector('.seg__n').textContent = String(n);
      button.setAttribute('aria-pressed', String(chip.value === whenKey || (!chip.value && !whenKey)));
    }

    for (const item of dropdowns) {
      const selected = state.filters[item.key] || [];
      for (const option of item.native.options) option.selected = selected.includes(option.value);
      item.island?.update({ value: selected, options: optionsFor(item) });
    }

    sortSelect.value = state.sort;
    sortIsland?.setValue(state.sort);
    for (const [value, button] of viewButtons) button.setAttribute('aria-pressed', String(state.view === value));

    countLine.replaceChildren(el('strong', { text: String(rows.length) }), ` ${rows.length === 1 ? 'event' : 'events'}${state.q ? ` matching “${state.q}”` : ''}`);
    renderPills();

    body.replaceChildren();
    if (!rows.length) {
      body.appendChild(emptyState({
        title: 'Nothing matches those filters',
        text: 'Remove a filter or search for something broader. If a real event is missing, suggesting it takes one GitHub issue.',
        action: el('div.row', null,
          el('button.btn', { type: 'button', text: 'Clear filters', on: { click: resetAll } }),
          el('a.btn.btn--primary', { href: LINKS.newEvent, target: '_blank', rel: 'noopener' }, 'Suggest an event')),
      }));
    } else if (state.view === 'grid') {
      body.appendChild(cardGrid(rows, today));
    } else {
      body.appendChild(agenda(rows, today, { group: state.sort === 'soonest' }));
    }
    if (pushUrl) writeState(state);
  }

  const page = el('div.events-page', null,
    el('header.page-head', null,
      el('div.shell', null,
        el('p.kicker', null, el('span.kicker__n', { text: String(stats.events) }), el('span', { text: 'events in the catalog' })),
        el('h1.h1', { text: 'Agenda' }),
        el('p.lede', { text: `${stats.ongoing + stats.upcoming} upcoming or live, ${stats.undated} waiting on dates and ${stats.past} in the archive.` }),
        el('form.bigsearch.bigsearch--page', { role: 'search', on: { submit: (e) => e.preventDefault() } }, icon('search', 20), searchInput),
      ),
    ),
    el('div.toolbar', null,
      el('div.shell.toolbar__inner', null,
        whenRow,
        el('div.toolbar__filters', null, dropdowns.map((d) => d.wrap)),
        el('div.toolbar__end', null, el('div.filter.filter--sort', null, sortSelect), el('div.views', { role: 'group', 'aria-label': 'View' }, viewButtons.map(([, b]) => b))),
      ),
    ),
    el('div.shell.results-wrap', null,
      el('div.results-bar', null, countLine, pills),
      body,
    ),
  );

  update({ pushUrl: false });

  return {
    node: page,
    title: 'Agenda · MAWAID',
    description: `Browse ${plural(stats.events, 'AI event')} in Morocco by type, city, topic, format and audience: conferences, hackathons, schools, workshops and more.`,
    onLeave: () => { islands.forEach((handle) => handle.destroy()); islands.length = 0; sortIsland = null; },
  };
}

/**
 * Project-wide constants.
 *
 * BASE is derived from this module's own URL so the site works identically at a
 * domain root (`/`) and at a project subpath, with no build-time configuration.
 */
export const BASE = new URL(import.meta.url).protocol === 'file:'
  ? '/' : new URL('../../', import.meta.url).pathname;

export const ORIGIN = 'https://mawaid.mair.ma';

export const REPO = 'https://github.com/mair-community/mawaid';
export const LINKS = {
  repo: REPO,
  schema: `${REPO}/blob/main/docs/schema.md`,
  contributing: `${REPO}/blob/main/CONTRIBUTING.md`,
  reviewPolicy: `${REPO}/blob/main/docs/review-policy.md`,
  governance: `${REPO}/blob/main/docs/governance.md`,
  license: `${REPO}/blob/main/LICENSE`,
  issues: `${REPO}/issues`,
  catalogFile: `${REPO}/blob/main/catalog/events.json`,
  newEvent: `${REPO}/issues/new?template=add-event.yml`,
  discord: 'https://discord.gg/ZtNuKJ7V2H',
  linkedin: 'https://www.linkedin.com/company/mairma/',
  mair: 'https://mair.ma/',
  madrasa: 'https://madrasa.mair.ma/',
};

/** The repository's real catalog, served as-is. */
export const SOURCES = {
  events: `${BASE}catalog/events.json`,
};

/** Dates in the catalog are Moroccan local dates. */
export const TIMEZONE = 'Africa/Casablanca';

/** Words that stay upper-case when a slug is turned into a label. */
const ACRONYMS = new Set(['ai', 'nlp', 'hpc', 'iot', 'mlops', 'llm', 'phd', 'rag']);

/** `retrieval-augmented-generation` → `Retrieval augmented generation`. */
export function humanize(slug) {
  const words = String(slug).split(/[-_\s]+/).filter(Boolean);
  return words.map((word, i) => {
    if (ACRONYMS.has(word.toLowerCase())) return word.toUpperCase();
    return i === 0 ? word[0].toUpperCase() + word.slice(1) : word;
  }).join(' ');
}

export const LABELS = {
  when: {
    upcoming: 'Upcoming',
    ongoing: 'Happening now',
    undated: 'Dates to be announced',
    past: 'Past',
  },
  format: {
    in_person: 'In person',
    online: 'Online',
    hybrid: 'Hybrid',
    unknown: 'Format unknown',
  },
  type: {
    summer_school: 'Summer school',
    winter_school: 'Winter school',
    spring_school: 'Spring school',
    autumn_school: 'Autumn school',
  },
  topic: {
    'large-language-models': 'Large language models',
    'arabic-nlp': 'Arabic NLP',
    'ai-for-good': 'AI for good',
    'retrieval-augmented-generation': 'Retrieval-augmented generation',
    'geospatial-ai': 'Geospatial AI',
    'health-ai': 'Health AI',
  },
  deadline: {
    paper_submission: 'Paper submission',
    camera_ready: 'Camera-ready',
    author_registration: 'Author registration',
    team_application: 'Team application',
    application_review: 'Application review',
  },
  audience: {
    'phd-students': 'PhD students',
  },
  link: {
    cfp: 'Call for papers',
    series: 'Event series',
  },
};

/** Label lookup with a humanized fallback, so new vocabulary never breaks the UI. */
export function label(group, value) {
  return LABELS[group]?.[value] || humanize(value);
}

/** Sort order of the "when" facet, which is chronological rather than by count. */
export const WHEN_ORDER = ['ongoing', 'upcoming', 'undated', 'past'];

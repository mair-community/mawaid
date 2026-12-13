<p align="center">
  <img src="assets/logo.png" alt="MAIR logo" width="200"><br>
</p>

<p align="center">
  <strong>MAIR MAWAID</strong><br>
  A curated catalog of AI events taking place in Morocco.
</p>

<p align="center">
  <a href="https://mawaid.mair.ma/">
    <img src="https://img.shields.io/badge/Website-mawaid.mair.ma-980100" alt="MAWAID Website">
  </a>
  <img src="https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/mair-community/mawaid/main/catalog/mawaid-badge.json&cacheSeconds=300" alt="MAWAID Badge">
  <a href="https://discord.gg/ZtNuKJ7V2H">
    <img src="https://img.shields.io/badge/Discord-Community-5865F2?logo=discord&logoColor=white" alt="Discord: Join the server">
  </a>
  <a href="CONTRIBUTING.md">
    <img src="https://img.shields.io/badge/Contributions-Welcome-980100" alt="Contributions Welcome">
  </a>
  <img src="https://img.shields.io/badge/Status-Active-success" alt="Status: Active">
</p>

MAIR MAWAID is a community-maintained catalog for discovering conferences, workshops, hackathons, summer and winter schools, meetups, competitions, seminars, and other AI-related events across Morocco.

## Why this exists

AI events in Morocco are announced across university pages, conference websites, social media, community channels, and registration forms. MAWAID brings them together into one structured, reusable catalog.

MAWAID helps:

- make Moroccan AI events easier to discover
- surface application, registration, and submission deadlines
- connect students, researchers, builders, and organizations
- preserve an archive of past events
- create an open dataset for ecosystem analysis

## What this repository is

The repository is a structured catalog first and a website second.

The main source of truth is:

- `catalog/events.json`

It is supported by:

- `catalog/schema.json` — machine-readable schema
- `taxonomy/` — controlled event types and supporting vocabularies
- `docs/schema.md` — field reference
- `scripts/validate_catalog.py` — catalog validation
- `scripts/build_stats.py` — generated statistics data

## Repository structure

```text
catalog/
  events.json
  schema.json

taxonomy/
  event_types.json
  formats.json
  topics.json

docs/
  schema.md
  review-policy.md
  governance.md

scripts/
  validate_catalog.py
  build_stats.py

website/
  index.html, web/, scripts/   # the mawaid.mair.ma site

api/
  stats.json
  events-badge.json

assets/
  logo.png

.github/
  ISSUE_TEMPLATE/
  workflows/
```

## Event structure

Each event follows the same basic structure:

```json
{
  "id": "example-ai-event-2027",
  "title": "Example AI Event 2027",
  "event_type": ["conference", "workshop"],
  "description": "Short description of the event.",
  "topics": ["machine-learning", "generative-ai"],
  "audience": ["students", "researchers", "professionals"],
  "organizers": [
    {
      "name": "Example Organization",
      "url": "https://example.org"
    }
  ],
  "format": "in_person",
  "location": {
    "cities": ["Rabat", "Casablanca"],
    "countries": ["Morocco"],
    "venue": null
  },
  "dates": {
    "start": "2027-05-15",
    "end": "2027-05-17"
  },
  "deadlines": [
    {
      "type": "paper_submission",
      "date": "2027-02-15T23:59:00",
      "timezone": "Africa/Casablanca"
    }
  ],
  "links": {
    "website": "https://example.org",
    "registration": "https://example.org/register"
  }
}
```

## Website

The site at [mawaid.mair.ma](https://mawaid.mair.ma/) lives in `website/` and reads `catalog/events.json` directly. To run it locally:

```bash
cd website
npm ci
npm run build
npm run dev      # http://localhost:8100/
```

It deploys with Cloudflare Pages from `main` (build output `website/dist`). See [`website/README.md`](website/README.md) for the build command, deployment settings and the pages it serves.

## How to contribute

1. Check whether the event already exists.
2. Add or update one event in `catalog/events.json`.
3. Use an official source whenever possible.
4. Leave unsupported fields empty instead of inferring them.
5. Run `python scripts/validate_catalog.py`.
6. Run `python scripts/build_stats.py`.
7. Open a pull request.

See `CONTRIBUTING.md` for the full workflow.

## Disclaimer

MAWAID is an independent community catalog. Event dates, deadlines, venues, fees, and registration conditions can change. Always confirm critical details on the official event page before making plans.
# MAWAID schema

`catalog/events.json` is the source of truth.

## Top-level fields

| Field | Type | Description |
| --- | --- | --- |
| `name` | string | Catalog name. |
| `schema_version` | string | Schema version. |
| `scope` | string | Current geographic/content scope. |
| `allowed_event_types` | list | Hard-coded event type values. |
| `events` | list | Event records. |

## Event fields

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | string | yes | Stable lowercase slug. |
| `title` | string | yes | Public event title. |
| `event_type` | list | yes | One or more controlled event types. |
| `description` | string | yes | Short factual description. |
| `topics` | list | yes | Searchable topic tags. |
| `audience` | list | yes | Intended audiences where known. |
| `organizers` | list | yes | Organizers; may be empty when unknown. |
| `format` | string | yes | `in_person`, `online`, `hybrid`, or `unknown`. |
| `location` | object | yes | Moroccan cities, country, and optional venue. |
| `dates` | object | yes | Start/end dates in `YYYY-MM-DD`, or `null`. |
| `deadlines` | list | yes | Zero or more deadline records. |
| `links` | object | yes | Official website, registration, CFP, or other public links; may be empty for legacy/incomplete records. |

## Controlled event types

Values live in `taxonomy/event_types.json` and are hard-coded in the JSON schema.

Current values:

`conference`, `workshop`, `hackathon`, `summer_school`, `winter_school`, `spring_school`, `autumn_school`, `school`, `meetup`, `seminar`, `competition`, `symposium`, `bootcamp`, `summit`, `forum`, `expo`.

## Location rules

`cities` is always a list:

```json
{
  "cities": ["Rabat", "Casablanca"],
  "countries": ["Morocco"],
  "venue": null
}
```

Do not replace an unknown city with a guessed city. An empty list is acceptable.

## Deadlines

An event may contain multiple deadline types:

```json
[
  {
    "type": "paper_submission",
    "date": "2027-02-15T23:59:00",
    "timezone": "Africa/Casablanca"
  },
  {
    "type": "registration",
    "date": "2027-04-30T23:59:00",
    "timezone": "Africa/Casablanca"
  }
]
```

The deadline type is intentionally flexible because different event categories use different terminology.

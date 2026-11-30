# Contributing to MAIR MAWAID

MAWAID grows through community contributions. A useful contribution is small, sourced, and easy to review.

## What can be added?

An event should:

- take place in Morocco, or be an explicitly Morocco-focused online event accepted by maintainers
- have a clear AI, machine-learning, data, robotics, computing, or closely related component
- fit at least one controlled `event_type`
- have at least one public link supporting the entry

## Before adding an event

1. Search `catalog/events.json` for the event name and organizer.
2. Prefer the official event website, organizer page, university page, or registration page.
3. Do not guess dates, cities, organizers, or deadlines.
4. Keep descriptions short and factual.

## Add an event

Edit `catalog/events.json` and append one event object.

Required fields are documented in `docs/schema.md` and enforced by `catalog/schema.json` plus `scripts/validate_catalog.py`.

Then run:

```bash
python scripts/validate_catalog.py
python scripts/build_stats.py
```

## Corrections

Corrections are as valuable as new entries. If an event was postponed, canceled, moved, or has a new deadline, update the existing record rather than creating a duplicate.

## Pull requests

Keep a pull request focused. In the description, include:

- the event or records changed
- the official source used
- anything uncertain that reviewers should check

Thank you for helping maintain an open record of AI events in Morocco.

## Notes

- `event_type` is always a list and uses the controlled values in `taxonomy/event_types.json`.
- `cities` is always a list because an event may take place in more than one Moroccan city.
- `countries` is currently restricted to `Morocco`.
- `deadlines` is a list because one event may have paper, application, early-registration, and other deadlines.
- Unknown information should remain empty or `null`; do not guess.
- Prefer official event or organizer URLs whenever available. Legacy/incomplete records may have an empty `links` object until a source is added.

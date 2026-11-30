#!/usr/bin/env python3
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "catalog" / "events.json"
TYPES = ROOT / "taxonomy" / "event_types.json"
DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")


def fail(errors):
    print("Catalog validation failed:")
    for err in errors:
        print(f"- {err}")
    sys.exit(1)


def main():
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    allowed = json.loads(TYPES.read_text(encoding="utf-8"))
    errors = []

    if data.get("name") != "MAIR MAWAID":
        errors.append("top-level name must be 'MAIR MAWAID'")
    if data.get("allowed_event_types") != allowed:
        errors.append("allowed_event_types must match taxonomy/event_types.json")

    events = data.get("events")
    if not isinstance(events, list):
        fail(errors + ["events must be a list"])

    seen = set()
    required = {
        "id", "title", "event_type", "description", "topics", "audience",
        "organizers", "format", "location", "dates", "deadlines", "links"
    }

    for i, event in enumerate(events):
        label = f"events[{i}]"
        missing = required - set(event)
        if missing:
            errors.append(f"{label}: missing fields {sorted(missing)}")
            continue

        event_id = event["id"]
        if not isinstance(event_id, str) or not ID_RE.match(event_id):
            errors.append(f"{label}: invalid id {event_id!r}")
        if event_id in seen:
            errors.append(f"{label}: duplicate id {event_id!r}")
        seen.add(event_id)

        types = event["event_type"]
        if not isinstance(types, list) or not types:
            errors.append(f"{label}: event_type must be a non-empty list")
        else:
            bad = [x for x in types if x not in allowed]
            if bad:
                errors.append(f"{label}: unsupported event_type values {bad}")
            if len(types) != len(set(types)):
                errors.append(f"{label}: duplicate event_type values")

        loc = event["location"] or {}
        cities = loc.get("cities")
        countries = loc.get("countries")
        if not isinstance(cities, list):
            errors.append(f"{label}: location.cities must be a list")
        if countries != ["Morocco"]:
            errors.append(f"{label}: location.countries must be exactly ['Morocco']")

        dates = event["dates"] or {}
        for key in ("start", "end"):
            value = dates.get(key)
            if value is not None and (not isinstance(value, str) or not DATE_RE.match(value)):
                errors.append(f"{label}: dates.{key} must be YYYY-MM-DD or null")

        if dates.get("start") and dates.get("end") and dates["end"] < dates["start"]:
            errors.append(f"{label}: end date is before start date")

        if not isinstance(event["deadlines"], list):
            errors.append(f"{label}: deadlines must be a list")
        if not isinstance(event["links"], dict):
            errors.append(f"{label}: links must be an object")

    if errors:
        fail(errors)

    print(f"Catalog validation passed: {len(events)} Morocco events, {len(allowed)} event types.")


if __name__ == "__main__":
    main()

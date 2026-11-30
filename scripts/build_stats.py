#!/usr/bin/env python3
import argparse
import json
import shutil
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "catalog" / "events.json"
STATS = ROOT / "api" / "stats.json"
BADGE = ROOT / "api" / "events-badge.json"
WEB_DATA = ROOT / "website" / "data" / "events.json"


def build():
    data = json.loads(CATALOG.read_text(encoding="utf-8"))
    events = data["events"]
    cities = sorted({city for e in events for city in (e.get("location") or {}).get("cities", []) if city})
    types = Counter(t for e in events for t in e.get("event_type", []))
    topics = sorted({t for e in events for t in e.get("topics", [])})
    dated = [e for e in events if (e.get("dates") or {}).get("start")]
    stats = {
        "events": len(events),
        "cities": len(cities),
        "event_types": len(types),
        "topics": len(topics),
        "dated_events": len(dated),
        "by_event_type": dict(sorted(types.items()))
    }
    badge = {
        "schemaVersion": 1,
        "label": "MAWAID events",
        "message": str(len(events)),
        "color": "2f6b4f"
    }
    return stats, badge, data


def render(obj):
    return json.dumps(obj, ensure_ascii=False, indent=2) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    stats, badge, data = build()
    outputs = {
        STATS: render(stats),
        BADGE: render(badge),
        WEB_DATA: render(data),
    }
    if args.check:
        stale = [str(path.relative_to(ROOT)) for path, content in outputs.items() if not path.exists() or path.read_text(encoding="utf-8") != content]
        if stale:
            print("Generated files are out of date:")
            for item in stale:
                print(f"- {item}")
            raise SystemExit(1)
        print("Generated files are up to date.")
        return
    for path, content in outputs.items():
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")
    print(f"Built stats and website data for {stats['events']} events.")


if __name__ == "__main__":
    main()

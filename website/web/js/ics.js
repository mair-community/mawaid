/**
 * iCalendar (RFC 5545) output for dated events.
 *
 * Used twice: the build writes `mawaid.ics`, a feed of every dated event that
 * calendar apps can subscribe to, and each event page offers its own `.ics`.
 * All-day entries are used because the catalog records dates, not times.
 */
import { ORIGIN } from './config.js';

const escape = (text) => String(text).replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\r?\n/g, '\\n');

/** Lines longer than 75 octets are folded, as the RFC requires. */
function fold(line) {
  const out = [];
  let rest = line;
  while (rest.length > 74) { out.push(rest.slice(0, 74)); rest = ` ${rest.slice(74)}`; }
  out.push(rest);
  return out.join('\r\n');
}

const compact = (iso) => iso.replaceAll('-', '');

/** The day after `iso`: DTEND is exclusive for all-day events. */
function nextDay(iso) {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function vevent(event, stamp) {
  const url = `${ORIGIN}/${event.href}`;
  const place = event.cities.filter((c) => c.toLowerCase() !== 'online');
  const location = [event.venue, place.join(', '), place.length ? 'Morocco' : null].filter(Boolean).join(', ') || (event.format === 'online' ? 'Online' : 'Morocco');
  return [
    'BEGIN:VEVENT',
    `UID:${event.id}@mawaid.mair.ma`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(event.start)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(event.end || event.start))}`,
    `SUMMARY:${escape(event.title)}`,
    `DESCRIPTION:${escape(`${event.description}\n\nOfficial page: ${event.website || url}\nMAWAID: ${url}`)}`,
    `LOCATION:${escape(location)}`,
    `URL:${url}`,
    'END:VEVENT',
  ];
}

/**
 * @param {Array} events normalised events; undated ones are skipped
 * @param {{name?: string, now?: Date}} [options]
 */
export function toICS(events, { name = 'MAWAID · AI events in Morocco', now = new Date() } = {}) {
  const stamp = `${now.toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//MAIR//MAWAID//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escape(name)}`,
    'X-WR-TIMEZONE:Africa/Casablanca',
    ...events.filter((e) => e.start).flatMap((e) => vevent(e, stamp)),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}

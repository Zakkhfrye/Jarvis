import "server-only";
import ICAL from "ical.js";
import { DOMParser } from "@xmldom/xmldom";

const DAV = "DAV:";
const CAL = "urn:ietf:params:xml:ns:caldav";
const origin = "https://caldav.icloud.com/";
const maxBytes = 3_000_000;
type CalendarEvent = { title: string; calendar: string; start: string; end: string; allDay: boolean };

export function appleCalendarConfig() {
  const username = process.env.ICLOUD_CALENDAR_ACCOUNT?.trim();
  const password = process.env.ICLOUD_CALENDAR_APP_PASSWORD?.trim();
  const rawNames = process.env.ICLOUD_CALENDAR_NAMES;
  if (!username || !password || !rawNames) return null;
  let names: unknown;
  try { names = JSON.parse(rawNames); } catch { return null; }
  if (!Array.isArray(names) || !names.length || names.length > 12 || names.some(n => typeof n !== "string" || !n.trim() || n.length > 200)) return null;
  return { username, password, names: names as string[] };
}

function appleUrl(href: string, base = origin) {
  const url = new URL(href, base);
  if (url.protocol !== "https:" || !/^(?:p\d+-)?caldav\.icloud\.com$/i.test(url.hostname) ||
      url.username || url.password || url.port || url.hash || url.search) throw new Error("Unexpected calendar endpoint");
  return url.href;
}

async function xmlRequest(url: string, method: "PROPFIND" | "REPORT", depth: "0" | "1", body: string, auth: string, deadline: number) {
  let target = appleUrl(url);
  for (let redirects = 0; redirects <= 4; redirects++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("Calendar request timed out");
    const response = await fetch(target, {
      method, headers: { Authorization: auth, Depth: depth, "Content-Type": "application/xml; charset=utf-8", Accept: "application/xml, text/xml" },
      body, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(Math.min(10000, remaining)),
    });
    if ([301, 302, 307, 308].includes(response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new Error("Missing calendar redirect");
      target = appleUrl(location, target);
      continue;
    }
    if (response.status !== 207 || !response.body) { await response.body?.cancel(); throw new Error("Calendar request failed"); }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let size = 0, xml = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) { await reader.cancel(); throw new Error("Calendar response too large"); }
      xml += decoder.decode(value, { stream: true });
    }
    xml += decoder.decode();
    if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new Error("Invalid calendar XML");
    const doc = new DOMParser({ onError: () => { throw new Error("Invalid calendar XML"); } }).parseFromString(xml, "application/xml");
    if (doc.documentElement?.namespaceURI !== DAV || doc.documentElement.localName !== "multistatus") throw new Error("Invalid calendar response");
    return { doc, target };
  }
  throw new Error("Too many calendar redirects");
}

const propfind = (properties: string) => `<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:" xmlns:c="${CAL}"><d:prop>${properties}</d:prop></d:propfind>`;
const stamp = (value: Date) => value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
function safeText(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 300) : fallback;
}

export function parseExpandedCalendar(text: string, calendar: string): CalendarEvent[] {
  const root = new ICAL.Component(ICAL.parse(text));
  return root.getAllSubcomponents("vevent").flatMap(component => {
    if (component.getFirstPropertyValue("status") === "CANCELLED") return [];
    if (["rrule", "rdate", "exrule", "exdate"].some(name => component.hasProperty(name))) throw new Error("Calendar did not expand recurrences");
    const event = new ICAL.Event(component);
    const start = event.startDate, end = event.endDate;
    if (!start || !end || start.isDate !== end.isDate) throw new Error("Invalid event dates");
    const format = (time: typeof start) => {
      if (time.isDate) return time.toString();
      // CalDAV expansion returns UTC date-times; do not silently reinterpret unknown zones.
      if (time.zone.tzid !== "UTC" && time.zone.tzid !== "Z") throw new Error("Unexpanded event timezone");
      return time.toJSDate().toISOString();
    };
    return [{ title: safeText(event.summary, "Untitled event"), calendar, start: format(start), end: format(end), allDay: start.isDate }];
  });
}

export async function readAppleCalendar(config: NonNullable<ReturnType<typeof appleCalendarConfig>>, start: Date, end: Date) {
  const deadline = Date.now() + 35000;
  const auth = "Basic " + Buffer.from(config.username + ":" + config.password).toString("base64");
  const request = (url: string, method: "PROPFIND" | "REPORT", depth: "0" | "1", body: string) => xmlRequest(url, method, depth, body, auth, deadline);
  const principal = await request(origin, "PROPFIND", "0", propfind("<d:current-user-principal/>"));
  const principalHref = principal.doc.getElementsByTagNameNS(DAV, "current-user-principal")[0]?.getElementsByTagNameNS(DAV, "href")[0]?.textContent;
  if (!principalHref) throw new Error("Calendar principal unavailable");
  const home = await request(appleUrl(principalHref, principal.target), "PROPFIND", "0", propfind("<c:calendar-home-set/>"));
  const homeHref = home.doc.getElementsByTagNameNS(CAL, "calendar-home-set")[0]?.getElementsByTagNameNS(DAV, "href")[0]?.textContent;
  if (!homeHref) throw new Error("Calendar home unavailable");
  const listing = await request(appleUrl(homeHref, home.target), "PROPFIND", "1", propfind("<d:resourcetype/><d:displayname/><c:supported-calendar-component-set/>"));
  const calendars = Array.from(listing.doc.getElementsByTagNameNS(DAV, "response")).flatMap(entry => {
    const href = entry.getElementsByTagNameNS(DAV, "href")[0]?.textContent;
    const props = Array.from(entry.getElementsByTagNameNS(DAV, "propstat")).filter(p => /\b200\b/.test(p.getElementsByTagNameNS(DAV, "status")[0]?.textContent ?? ""));
    const resource = props.find(p => p.getElementsByTagNameNS(CAL, "calendar").length > 0);
    const name = props.map(p => p.getElementsByTagNameNS(DAV, "displayname")[0]?.textContent).find(Boolean);
    if (!href || !resource || !name || !config.names.includes(name)) return [];
    return [{ name, url: appleUrl(href, listing.target) }];
  });
  if (config.names.some(name => !calendars.some(c => c.name === name)) || calendars.length !== config.names.length) throw new Error("Selected calendars missing or ambiguous");
  const from = stamp(start), until = stamp(end);
  const query = `<?xml version="1.0" encoding="utf-8"?><c:calendar-query xmlns:d="DAV:" xmlns:c="${CAL}"><d:prop><c:calendar-data><c:expand start="${from}" end="${until}"/></c:calendar-data></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:time-range start="${from}" end="${until}"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`;
  const results = await Promise.all(calendars.map(async calendar => {
    const result = await request(calendar.url, "REPORT", "1", query);
    const events: CalendarEvent[] = [];
    for (const entry of Array.from(result.doc.getElementsByTagNameNS(DAV, "response"))) {
      const props = Array.from(entry.getElementsByTagNameNS(DAV, "propstat"));
      const data = props.filter(p => /\b200\b/.test(p.getElementsByTagNameNS(DAV, "status")[0]?.textContent ?? "")).flatMap(p => Array.from(p.getElementsByTagNameNS(CAL, "calendar-data")));
      if (!data.length) {
        // Some servers include the collection itself in the multistatus.
        const href = entry.getElementsByTagNameNS(DAV, "href")[0]?.textContent;
        if (href && appleUrl(href, result.target).replace(/\/$/, "") === calendar.url.replace(/\/$/, "")) continue;
        throw new Error("Calendar returned incomplete events");
      }
      for (const item of data) {
        if (!item.textContent) throw new Error("Missing event data");
        events.push(...parseExpandedCalendar(item.textContent, calendar.name));
      }
      if (events.length > 1000) throw new Error("Calendar returned too many events");
    }
    return events;
  }));
  const events = results.flat();
  if (events.length > 1000) throw new Error("Calendar returned too many events");
  return events;
}

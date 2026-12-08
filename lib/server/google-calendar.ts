import "server-only";

type GoogleSource = { label: string; refreshToken: string; calendars: { id: string; name: string }[] };
type AgendaEvent = { title: string; calendar: string; start: string; end: string; allDay: boolean };
export function googleCalendarConfig() {
  const clientId = process.env.GOOGLE_CALENDAR_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CALENDAR_CLIENT_SECRET;
  const raw = process.env.GOOGLE_CALENDAR_SOURCES;
  if (!clientId && !clientSecret && !raw) return null;
  if (!clientId || !clientSecret || !raw) throw new Error("Google Calendar setup incomplete");
  const sources: unknown = JSON.parse(raw);
  const validString = (s: unknown): s is string => typeof s === "string" && s.trim().length > 0 && s.length <= 4096;
  if (!Array.isArray(sources) || !sources.length || sources.length > 4 || sources.some(s =>
    !s || !validString(s.label) || !validString(s.refreshToken) || !Array.isArray(s.calendars) ||
    !s.calendars.length || s.calendars.length > 12 || s.calendars.some((c: { id?: unknown; name?: unknown }) => !c || !validString(c.id) || !validString(c.name))
  )) throw new Error("Google Calendar configuration invalid");
  return {clientId, clientSecret, sources: sources as GoogleSource[]};
}

export async function readGoogleCalendar(config: NonNullable<ReturnType<typeof googleCalendarConfig>>, source: GoogleSource, start: Date, end: Date) {
  const deadline = Date.now() + 30000;
  const signal = () => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error("Google Calendar timed out");
    return AbortSignal.timeout(Math.min(remaining, 10000));
  };
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", body: new URLSearchParams({client_id: config.clientId, client_secret: config.clientSecret, refresh_token: source.refreshToken, grant_type:"refresh_token"}),
    cache:"no-store", redirect:"error", signal:signal(),
  });
  if (!tokenResponse.ok) throw new Error("Google Calendar authorization expired");
  const token = await tokenResponse.json();
  if (typeof token.access_token !== "string") throw new Error("Google Calendar token missing");
  const results = await Promise.all(source.calendars.map(async calendar => {
    const events: AgendaEvent[] = [];
    let cursor: string | undefined;
    let pages = 0;
    do {
      if (++pages > 10) throw new Error("Calendar has too many pages");
      const query = new URLSearchParams({timeMin:start.toISOString(),timeMax:end.toISOString(),singleEvents:"true",showDeleted:"false",orderBy:"startTime",maxResults:"250",
        fields:"nextPageToken,items(summary,status,start(date,dateTime),end(date,dateTime))"});
      if (cursor) query.set("pageToken", cursor);
      const url = "https://www.googleapis.com/calendar/v3/calendars/" + encodeURIComponent(calendar.id) + "/events?" + query;
      const response = await fetch(url,{headers:{Authorization:"Bearer " + token.access_token},cache:"no-store",redirect:"error",signal:signal()});
      if (!response.ok) throw new Error("Google Calendar events unavailable");
      const data = await response.json();
      if (!Array.isArray(data.items)) throw new Error("Invalid Google Calendar response");
      for (const event of data.items) {
        if (event.status === "cancelled") continue;
        const allDay = typeof event.start?.date === "string" && typeof event.end?.date === "string";
        const first = allDay ? event.start.date : event.start?.dateTime, last = allDay ? event.end.date : event.end?.dateTime;
        if (typeof first !== "string" || typeof last !== "string" || !Number.isFinite(Date.parse(first)) || !Number.isFinite(Date.parse(last))) throw new Error("Invalid Google Calendar event dates");
        events.push({title:typeof event.summary === "string" && event.summary.trim() ? event.summary.trim().slice(0,300) : "Untitled event",calendar:source.label + " · " + calendar.name,start:first,end:last,allDay});
      }
      if (events.length > 1000) throw new Error("Too many calendar events");
      cursor = typeof data.nextPageToken === "string" ? data.nextPageToken : undefined;
    } while (cursor);
    return events;
  }));
  return results.flat();
}

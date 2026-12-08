import { requireOwner, json, route, ApiError } from "../../../../lib/server/live-auth";
import { appleCalendarConfig, readAppleCalendar } from "../../../../lib/server/apple-calendar";
import { googleCalendarConfig, readGoogleCalendar } from "../../../../lib/server/google-calendar";

export const dynamic = "force-dynamic";
export const maxDuration = 45;
type Event = { title: string; calendar: string; start: string; end: string; allDay: boolean };
type Source = { label: string; status: "ready" | "unavailable" | "disconnected"; events: Event[] };

export async function GET(request: Request) {
  return route(async () => {
    await requireOwner();
    const params = new URL(request.url).searchParams;
    const start = new Date(params.get("start") ?? ""), end = new Date(params.get("end") ?? "");
    const range = end.getTime() - start.getTime();
    if (!Number.isFinite(range) || range <= 0 || range > 8 * 86400000 || Math.abs(start.getTime() - Date.now()) > 2 * 86400000) throw new ApiError(400, "A valid seven-day agenda range is required.");
    const apple = appleCalendarConfig();
    const pull = async (label: string, read: () => Promise<Event[]>): Promise<Source> => {
      try { return {label,status:"ready",events:await read()}; }
      catch { return {label,status:"unavailable",events:[]}; }
    };
    const disconnected = (label: string): Source => ({label,status:"disconnected",events:[]});
    const jobs: Promise<Source>[] = [apple ? pull("iCloud", () => readAppleCalendar(apple,start,end)) : Promise.resolve(disconnected("iCloud"))];
    try {
      const google = googleCalendarConfig();
      if (google) for (const source of google.sources) jobs.push(pull(source.label, () => readGoogleCalendar(google,source,start,end)));
      else jobs.push(Promise.resolve(disconnected("Google Calendar")));
    } catch { jobs.push(Promise.resolve({label:"Google Calendar",status:"unavailable",events:[]})); }
    const sources = await Promise.all(jobs);
    const connected = sources.some(s => s.status !== "disconnected");
    return json({connected,events:sources.flatMap(s => s.events),sources:sources.map(({label,status})=>({label,status})),updatedAt:new Date().toISOString()});
  });
}

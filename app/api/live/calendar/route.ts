import { requireOwner, json, route, ApiError } from "../../../../lib/server/live-auth";
import { appleCalendarConfig, readAppleCalendar } from "../../../../lib/server/apple-calendar";

export const dynamic = "force-dynamic";
export const maxDuration = 45;
export async function GET(request: Request) {
  return route(async () => {
    await requireOwner();
    const config = appleCalendarConfig();
    if (!config) return json({ connected: false, events: [] });
    const params = new URL(request.url).searchParams;
    const start = new Date(params.get("start") ?? "");
    const end = new Date(params.get("end") ?? "");
    const range = end.getTime() - start.getTime();
    if (!Number.isFinite(range) || range <= 0 || range > 8 * 86400000 || Math.abs(start.getTime() - Date.now()) > 2 * 86400000) {
      throw new ApiError(400, "A valid seven-day agenda range is required.");
    }
    try {
      const events = await readAppleCalendar(config, start, end);
      return json({ connected: true, events, updatedAt: new Date().toISOString() });
    } catch {
      throw new ApiError(502, "iCloud Calendar could not be read. Check the selected calendars and private connection settings.");
    }
  });
}

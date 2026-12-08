import { createHash, timingSafeEqual } from "node:crypto";
import { adminClient, ApiError, dbCheck, json, readJson, requireConfig, requireOwner, route } from "../../../../lib/server/live-auth";

export const dynamic = "force-dynamic";
const table = "jarvis_reminder_snapshot";
const digest = (value: string) => createHash("sha256").update(value).digest();
function bridgeToken() {
  const token = process.env.JARVIS_REMINDERS_SYNC_TOKEN?.trim();
  return token && token.length >= 32 ? token : null;
}

export async function GET() {
  return route(async () => {
    const { settings, userId } = await requireOwner();
    if (!bridgeToken()) return json({status:"disconnected", tasks:[]});
    const { data, error } = await adminClient(settings).from(table).select("list_name,tasks,updated_at").eq("user_id",userId).maybeSingle();
    dbCheck(error);
    return json(data ? {status:"ready",list:data.list_name,tasks:data.tasks,updatedAt:data.updated_at} : {status:"awaiting-sync",tasks:[]});
  });
}

// Only a dedicated write-only Shortcut token is accepted here, not an Apple or Supabase password.
export async function POST(request: Request) {
  return route(async () => {
    const token = bridgeToken();
    const supplied = request.headers.get("authorization") ?? "";
    if (!token || supplied.length > 1024 || !timingSafeEqual(digest(supplied), digest("Bearer " + token))) throw new ApiError(401,"Shortcut authorization required.");
    const settings = requireConfig();
    const body = await readJson(request, 128_000);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400,"Invalid reminder snapshot.");
    const { list, tasks } = body as {list?:unknown;tasks?:unknown};
    if (typeof list !== "string" || !list.trim() || list.length > 120 || !Array.isArray(tasks) || tasks.length > 500) throw new ApiError(400,"Provide a selected list and up to 500 open reminders.");
    const clean = tasks.map((item: unknown) => {
      if (typeof item !== "string" || !item.trim() || item.length > 300) throw new ApiError(400,"Each reminder must be a title of 1–300 characters.");
      return item.trim();
    });
    const db = adminClient(settings);
    const { error } = await db.from(table).upsert({user_id:settings.owner,list_name:list.trim(),tasks:clean,updated_at:new Date().toISOString()},{onConflict:"user_id"});
    dbCheck(error);
    return json({ok:true,count:clean.length});
  });
}

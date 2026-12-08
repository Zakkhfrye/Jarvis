import { record } from "../../../../lib/live";
import { ApiError, dbCheck, json, mutateFromApp, readJson, requireOwner, route } from "../../../../lib/server/live-auth";
import { isWorkspaceMode } from "../../../../lib/work-mode";

export const dynamic = "force-dynamic";

export function GET() {
  return route(async () => {
    const { db } = await requireOwner();
    const { data, error } = await db.from("jarvis_settings").select("workspace_mode").maybeSingle();
    dbCheck(error);
    return json({ mode: data?.workspace_mode ?? null });
  });
}

export function POST(request: Request) {
  return route(async () => {
    const owner = await requireOwner();
    mutateFromApp(request, owner.settings);
    const payload = record(await readJson(request, 256));
    if (Object.keys(payload).length !== 1 || !isWorkspaceMode(payload.mode)) {
      throw new ApiError(400, "Choose Personal or Work mode.");
    }
    const { error } = await owner.db.from("jarvis_settings").upsert({
      user_id: owner.userId, workspace_mode: payload.mode,
    }, { onConflict: "user_id", defaultToNull: false });
    dbCheck(error);
    return json({ mode: payload.mode });
  });
}

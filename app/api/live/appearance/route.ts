import { parseAppearance } from "../../../../lib/appearance";
import { record } from "../../../../lib/live";
import { ApiError, dbCheck, json, mutateFromApp, readJson, requireOwner, route } from "../../../../lib/server/live-auth";

export const dynamic = "force-dynamic";

export function GET() {
  return route(async () => {
    const { db } = await requireOwner();
    const { data, error } = await db.from("jarvis_settings").select("appearance").maybeSingle();
    dbCheck(error);
    return json({ appearance: parseAppearance(data?.appearance) });
  });
}

export function POST(request: Request) {
  return route(async () => {
    const owner = await requireOwner();
    mutateFromApp(request, owner.settings);
    const payload = record(await readJson(request, 2048));
    const appearance = parseAppearance(payload.appearance);
    if (Object.keys(payload).length !== 1 || !appearance) throw new ApiError(400, "Appearance settings are required.");
    const { error } = await owner.db.from("jarvis_settings").upsert({
      user_id: owner.userId, appearance,
    }, { onConflict: "user_id", defaultToNull: false });
    dbCheck(error);
    return json({ appearance });
  });
}

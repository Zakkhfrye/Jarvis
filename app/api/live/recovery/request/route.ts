import { record } from "../../../../../lib/live";
import { recoveryCallback, recoveryEmailValid } from "../../../../../lib/recovery";
import { ApiError, json, mutateFromApp, readJson, requireConfig, route } from "../../../../../lib/server/live-auth";
import { recoveryClient } from "../../../../../lib/server/recovery";

export const maxDuration = 25;

export function POST(request: Request) {
  return route(async () => {
    const settings = requireConfig();
    mutateFromApp(request, settings);
    const { email } = record(await readJson(request, 1024));
    if (!recoveryEmailValid(email)) throw new ApiError(400, "Enter a valid email address.");
    const db = await recoveryClient(settings, email);
    await db.auth.resetPasswordForEmail(settings.email, {
      redirectTo: new URL(recoveryCallback, settings.origin).href,
    });
    return json({ accepted: true }, 202);
  });
}

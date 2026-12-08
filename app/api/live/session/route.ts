import { ApiError, config, json, mutateFromApp, readJson, requireConfig, route, userClient } from "../../../../lib/server/live-auth";
import { record } from "../../../../lib/live";

export const dynamic = "force-dynamic";

export function GET() {
  return route(async () => {
    const settings = config();
    if (!settings) return json({ configured: false, authenticated: false });
    const db = await userClient(settings);
    const { data } = await db.auth.getUser();
    if (data.user?.id !== settings.owner) return json({ configured: true, authenticated: false });
    const { data: authorized, error } = await db.rpc("jarvis_is_owner");
    if (error) throw new ApiError(503, "The live database is unavailable. Check the setup and try again.");
    return json({ configured: true, authenticated: authorized === true });
  });
}

export function POST(request: Request) {
  return route(async () => {
    const settings = requireConfig();
    mutateFromApp(request, settings);
    const values = record(await readJson(request, 2048));
    const denied = "Sign-in failed. Check the email and password for your authorized account.";
    if (typeof values.email !== "string" || values.email.trim().toLowerCase() !== settings.email
      || typeof values.password !== "string" || !values.password || values.password.length > 512) throw new ApiError(401, denied);
    const db = await userClient(settings);
    const { data, error } = await db.auth.signInWithPassword({ email: settings.email, password: values.password });
    if (error?.status === 429) throw new ApiError(429, "Too many sign-in attempts. Try again later.");
    if (error || data.user.id !== settings.owner) {
      if (data.user) await db.auth.signOut({ scope: "local" });
      throw new ApiError(401, denied);
    }
    const { data: authorized } = await db.rpc("jarvis_is_owner");
    if (authorized !== true) {
      await db.auth.signOut({ scope: "local" });
      throw new ApiError(403, "This account is not set up in the JARVIS database.");
    }
    return json({ configured: true, authenticated: true });
  });
}

export function DELETE(request: Request) {
  return route(async () => {
    const settings = requireConfig();
    mutateFromApp(request, settings);
    const db = await userClient(settings);
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) throw new ApiError(502, "Could not complete sign-out. Try again.");
    return json({ configured: true, authenticated: false });
  });
}

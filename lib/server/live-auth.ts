import "server-only";

import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function config() {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, OPENAI_API_KEY, JARVIS_OWNER_ID, JARVIS_OWNER_EMAIL, JARVIS_APP_ORIGIN } = process.env;
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SECRET_KEY || !OPENAI_API_KEY || !JARVIS_OWNER_ID || !JARVIS_OWNER_EMAIL || !JARVIS_APP_ORIGIN) return null;
  return { url: SUPABASE_URL, publishable: SUPABASE_PUBLISHABLE_KEY, secret: SUPABASE_SECRET_KEY, openai: OPENAI_API_KEY, owner: JARVIS_OWNER_ID, email: JARVIS_OWNER_EMAIL.trim().toLowerCase(), origin: JARVIS_APP_ORIGIN };
}

export function requireConfig() {
  const settings = config();
  if (!settings) throw new ApiError(503, "Live services have not been configured.");
  return settings;
}

type Config = NonNullable<ReturnType<typeof config>>;
const sessionCookie = "jarvis-live";

export async function userClient(settings: Config) {
  const jar = await cookies();
  return createServerClient(settings.url, settings.publishable, {
    cookieOptions: { name: sessionCookie, httpOnly: true, sameSite: "lax", secure: new URL(settings.origin).protocol === "https:" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => { for (const { name, value, options } of values) jar.set(name, value, options); },
    },
  });
}

export async function clearLiveSessionCookies() {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name === sessionCookie || name.startsWith(`${sessionCookie}.`)) jar.delete(name);
  }
}

export async function requireOwner() {
  const settings = requireConfig();
  const db = await userClient(settings);
  const { data, error } = await db.auth.getUser();
  if (error || data.user?.id !== settings.owner) throw new ApiError(401, "Sign in to your authorized account.");
  const { data: enabled, error: allowlistError } = await db.rpc("jarvis_is_owner");
  if (allowlistError) throw new ApiError(503, "The live database is unavailable. Check the setup and try again.");
  if (enabled !== true) throw new ApiError(403, "This account is not authorized for JARVIS.");
  return { db, settings, userId: data.user.id };
}

export type Owner = Awaited<ReturnType<typeof requireOwner>>;

export function adminClient(settings: Config) {
  return createClient(settings.url, settings.secret, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function mutateFromApp(request: Request, settings: Config) {
  if (request.headers.get("origin") !== new URL(settings.origin).origin) {
    throw new ApiError(403, "This request did not originate from the configured JARVIS site.");
  }
}

export function json(value: unknown, status = 200) {
  return NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function route(run: () => Promise<Response>) {
  return run().catch((error: unknown) => {
    if (error instanceof ApiError) return json({ error: error.message }, error.status);
    return json({ error: "Live services could not complete the request. Try again." }, 502);
  });
}

export async function readBody(request: Request, limit: number) {
  if (Number(request.headers.get("content-length")) > limit) throw new ApiError(413, "The request is too large.");
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "A request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw new ApiError(413, "The request is too large.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, size);
}

export async function readJson(request: Request, limit = 16_384): Promise<unknown> {
  const body = await readBody(request, limit);
  try { return JSON.parse(body.toString("utf8")); }
  catch { throw new ApiError(400, "The request is not valid JSON."); }
}

export function dbCheck(error: unknown) {
  if (error) throw new ApiError(503, "Couldn’t update or read the live database. Try again.");
}

export function uuid(value: unknown) {
  if (typeof value !== "string" || !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value)) {
    throw new ApiError(400, "The record ID is invalid.");
  }
  return value;
}

import "server-only";

import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { after } from "next/server";
import { sameEmail } from "../recovery";
import { adminClient, type requireConfig } from "./live-auth";

type Settings = ReturnType<typeof requireConfig>;
export const recoveryCodeCookie = "jarvis-recovery-code";
const storageKey = "jarvis-recovery";

export function recoveryCookieOptions(settings: Settings) {
  return {
    httpOnly: true,
    secure: new URL(settings.origin).protocol === "https:",
    sameSite: "lax" as const,
    path: "/api/live/recovery",
  };
}

export async function recoveryClient(settings: Settings, requestedEmail?: string) {
  const jar = await cookies();
  const memory = new Map<string, string>();
  const options = recoveryCookieOptions(settings);
  const isVerifier = (key: string) => key.startsWith(`${storageKey}-`) && key.endsWith("-code-verifier");

  // Only the PKCE verifier survives across requests. Any recovery access and refresh tokens stay in memory.
  return createClient(settings.url, settings.publishable, {
    ...(requestedEmail !== undefined && {
      global: {
        // Let Auth create identical verifier cookies for all requests without handing any
        // unauthorized address to the provider or exposing its delivery response.
        fetch: async (input, init) => {
          after(async () => {
            if (!sameEmail(requestedEmail, settings.email)) return;
            try {
              const { data, error } = await adminClient(settings).auth.admin.getUserById(settings.owner);
              if (!error && data.user?.id === settings.owner && sameEmail(data.user.email, settings.email)) {
                await fetch(input, { ...init, signal: AbortSignal.timeout(10_000) });
              }
            } catch { /* Delivery details are private. */ }
          });
          return Response.json({});
        },
      },
    }),
    auth: {
      flowType: "pkce",
      storageKey,
      detectSessionInUrl: false,
      autoRefreshToken: false,
      persistSession: true,
      storage: {
        getItem: (key) => isVerifier(key) ? jar.get(key)?.value ?? null : memory.get(key) ?? null,
        setItem: (key, value) => {
          if (isVerifier(key)) jar.set(key, value, { ...options, maxAge: 3600 });
          else memory.set(key, value);
        },
        removeItem: (key) => {
          if (isVerifier(key)) jar.set(key, "", { ...options, maxAge: 0 });
          else memory.delete(key);
        },
      },
    },
  });
}

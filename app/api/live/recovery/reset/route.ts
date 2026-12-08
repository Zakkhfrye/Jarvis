import { cookies } from "next/headers";
import { record } from "../../../../../lib/live";
import { isPkceCode, isRecoveryCode, passwordProblem, sameEmail } from "../../../../../lib/recovery";
import { ApiError, clearLiveSessionCookies, json, mutateFromApp, readJson, requireConfig, route } from "../../../../../lib/server/live-auth";
import { recoveryClient, recoveryCodeCookie, recoveryCookieOptions } from "../../../../../lib/server/recovery";

const expired = "This reset link or code is invalid, expired, or already used. Request a new email.";
const browserMismatch = "Open the newest reset link in the browser where you requested it, or use the code from your email.";

export function POST(request: Request) {
  return route(async () => {
    const settings = requireConfig();
    mutateFromApp(request, settings);
    const { password, confirmation, code, method } = record(await readJson(request, 2048));
    const problem = passwordProblem(password, confirmation);
    if (problem || typeof password !== "string") throw new ApiError(400, problem ?? "Enter a new password.");
    if (method !== "link" && method !== "code") throw new ApiError(400, "Choose a reset link or email code.");
    const jar = await cookies();
    const pkce = jar.get(recoveryCodeCookie)?.value;
    const otp = typeof code === "string" ? code.trim() : "";
    if (method === "link" && !isPkceCode(pkce)) throw new ApiError(400, browserMismatch);
    if (method === "code" && !isRecoveryCode(otp)) throw new ApiError(400, "Enter the numeric code from your password reset email.");

    const db = await recoveryClient(settings);
    if (method === "link") jar.set(recoveryCodeCookie, "", { ...recoveryCookieOptions(settings), maxAge: 0 });
    const verified = method === "link" && pkce
      ? await db.auth.exchangeCodeForSession(pkce)
      : await db.auth.verifyOtp({ type: "recovery", email: settings.email, token: otp });

    if (verified.error?.status === 429) throw new ApiError(429, "Too many attempts. Wait a few minutes and request a new reset email.");
    if (verified.error?.code === "pkce_code_verifier_not_found") throw new ApiError(400, browserMismatch);
    if (verified.error || !verified.data.session
      || verified.data.user?.id !== settings.owner
      || !sameEmail(verified.data.user.email, settings.email)
      || (method === "link" && (!("redirectType" in verified.data) || verified.data.redirectType !== "recovery"))) {
      throw new ApiError(400, expired);
    }
    const { data: allowed, error: allowlistError } = await db.rpc("jarvis_is_owner");
    if (allowlistError) throw new ApiError(503, "Account authorization is temporarily unavailable. Request a new reset email and try again later.");
    if (allowed !== true) throw new ApiError(400, expired);

    const { error } = await db.auth.updateUser({ password });
    if (error) {
      if (error.code === "same_password") throw new ApiError(400, "Choose a password different from your current password. Request a new email to try again.");
      if (error.code === "weak_password") throw new ApiError(400, "Supabase rejected this password. Choose a stronger password and request a new reset email.");
      throw new ApiError(502, "The password could not be updated. Request a new reset email and try again.");
    }

    let sessionsRevoked = false;
    try {
      const result = await db.auth.signOut({ scope: "global" });
      sessionsRevoked = !result.error;
    } catch { /* The password was already changed. */ }
    await clearLiveSessionCookies();
    jar.set(recoveryCodeCookie, "", { ...recoveryCookieOptions(settings), maxAge: 0 });
    return json({ updated: true, sessionsRevoked });
  });
}

import { NextResponse } from "next/server";
import { isPkceCode, resetPasswordPage } from "../../../lib/recovery";
import { config } from "../../../lib/server/live-auth";
import { recoveryCodeCookie, recoveryCookieOptions } from "../../../lib/server/recovery";

export function GET(request: Request) {
  const settings = config();
  const incoming = new URL(request.url);
  const destination = new URL(resetPasswordPage, settings?.origin ?? incoming.origin);
  const code = incoming.searchParams.get("code");
  const linked = settings && isPkceCode(code);
  destination.searchParams.set("link", linked ? "ready" : "invalid");
  const response = NextResponse.redirect(destination, {
    status: 303,
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
  if (linked) {
    response.cookies.set(recoveryCodeCookie, code, { ...recoveryCookieOptions(settings), maxAge: 600 });
  }
  return response;
}

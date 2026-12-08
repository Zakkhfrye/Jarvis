import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";

const ownerId = "10000000-0000-4000-8000-000000000001";
const otherId = "10000000-0000-4000-8000-000000000002";
const email = "zakk@example.org";
const callbackCode = "10000000-0000-4000-8000-000000000010";
const accessToken = "fixture-recovery-access-token";

async function listen(server: Server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No local test address.");
  return `http://127.0.0.1:${address.port}`;
}

test("deployed handlers use Supabase PKCE or email proof and preserve the owner UID", async ({ playwright }) => {
  let challenge = "";
  let mailbox = 0;
  let password = "original fixture password";
  let pkceUsed = false;
  let otpUsed = false;
  let revoked = 0;
  let writes = 0;
  let allowed = true;
  const owner = { id: ownerId, email, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {} };
  const token = (user = owner) => ({
    access_token: accessToken, refresh_token: "fixture-recovery-refresh-token",
    token_type: "bearer", expires_in: 3600, user,
  });

  const upstream = createServer(async (req, res) => {
    const uri = new URL(req.url ?? "/", "http://localhost");
    const reply = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const data = raw ? JSON.parse(raw) : {};
    if (uri.pathname === `/auth/v1/admin/users/${ownerId}`) return reply(200, owner);
    if (uri.pathname === "/auth/v1/recover") {
      if (data.email !== email || data.code_challenge_method !== "s256" || !uri.searchParams.get("redirect_to")?.endsWith("/auth/recovery")) {
        return reply(400, { code: "bad_request", msg: "Invalid recovery request" });
      }
      challenge = data.code_challenge;
      mailbox++;
      return reply(200, {});
    }
    if (uri.pathname === "/auth/v1/token" && uri.searchParams.get("grant_type") === "pkce") {
      const proof = createHash("sha256").update(String(data.code_verifier)).digest("base64url");
      if (pkceUsed || !challenge || proof !== challenge || data.auth_code !== callbackCode) {
        return reply(400, { code: "flow_state_not_found", msg: "Expired link" });
      }
      pkceUsed = true;
      return reply(200, token());
    }
    if (uri.pathname === "/auth/v1/token" && uri.searchParams.get("grant_type") === "password") {
      if (data.email === email && data.password === password) return reply(200, token());
      return reply(400, { code: "invalid_credentials", msg: "Invalid sign-in" });
    }
    if (uri.pathname === "/auth/v1/verify" && data.type === "recovery" && data.email === email) {
      if (data.token === "123457") return reply(200, token({ ...owner, id: otherId }));
      if (data.token === "123456" && !otpUsed) {
        otpUsed = true;
        return reply(200, token());
      }
      return reply(403, { code: "otp_expired", msg: "Expired OTP" });
    }
    if (req.headers.authorization !== `Bearer ${accessToken}`) {
      return reply(401, { code: "unauthorized", msg: "No verified session" });
    }
    if (uri.pathname === "/rest/v1/rpc/jarvis_is_owner") return reply(200, allowed);
    if (uri.pathname === "/auth/v1/user" && req.method === "PUT") {
      writes++;
      password = data.password;
      return reply(200, owner);
    }
    if (uri.pathname === "/auth/v1/logout" && uri.searchParams.get("scope") === "global") {
      revoked++;
      return reply(200, {});
    }
    return reply(404, {});
  });
  const supabaseURL = await listen(upstream);
  const portProbe = createServer();
  const origin = await listen(portProbe);
  await new Promise<void>((resolve, reject) => portProbe.close((error) => error ? reject(error) : resolve()));
  const site = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", new URL(origin).port], {
    stdio: "ignore",
    env: {
      ...process.env, SUPABASE_URL: supabaseURL, SUPABASE_PUBLISHABLE_KEY: "test-publishable",
      SUPABASE_SECRET_KEY: "test-secret", OPENAI_API_KEY: "test-unconfigured", JARVIS_OWNER_ID: ownerId,
      JARVIS_OWNER_EMAIL: email, JARVIS_APP_ORIGIN: origin,
    },
  });
  const api = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { Origin: origin } });
  const second = await playwright.request.newContext({ baseURL: origin, extraHTTPHeaders: { Origin: origin } });
  const reset = { password: "replacement fixture password", confirmation: "replacement fixture password" };
  try {
    await expect.poll(async () => {
      try { return (await api.get("/api/live/session")).ok(); }
      catch { return false; }
    }, { timeout: 10_000 }).toBe(true);

    const refused = await api.post("/api/live/recovery/request", {
      headers: { Origin: "https://other.example.org" }, data: { email },
    });
    expect(refused.status()).toBe(403);
    const unrecognized = await api.post("/api/live/recovery/request", { data: { email: "different@example.org" } });
    const recognized = await api.post("/api/live/recovery/request", { data: { email } });
    expect(unrecognized.status()).toBe(202);
    expect(recognized.status()).toBe(202);
    expect(await unrecognized.json()).toEqual(await recognized.json());
    expect(unrecognized.headers()["set-cookie"]).toContain("HttpOnly");
    expect(recognized.headers()["set-cookie"]).toContain("HttpOnly");
    await expect.poll(() => mailbox).toBe(1);

    const brokenLink = await api.get("/auth/recovery?next=https://example.org", { maxRedirects: 0 });
    expect(brokenLink.headers().location).toBe(`${origin}/reset-password?link=invalid`);
    const fallback = await api.get(`/?code=${callbackCode}`, { maxRedirects: 0 });
    expect(fallback.status()).toBe(307);
    expect(fallback.headers().location).toBe(`/auth/recovery?code=${callbackCode}`);
    const link = await api.get(`/auth/recovery?code=${callbackCode}&next=https://example.org`, { maxRedirects: 0 });
    expect(link.status()).toBe(303);
    expect(link.headers().location).toBe(`${origin}/reset-password?link=ready`);
    expect(link.headers()["referrer-policy"]).toBe("no-referrer");
    expect(link.headers()["set-cookie"]).toContain("HttpOnly");
    expect(writes).toBe(0);

    const withoutProof = await second.post("/api/live/recovery/reset", { data: { ...reset, method: "link" } });
    expect(withoutProof.status()).toBe(400);
    const updated = await api.post("/api/live/recovery/reset", { data: { ...reset, method: "link" } });
    expect(await updated.json()).toEqual({ updated: true, sessionsRevoked: true });
    expect(password).toBe(reset.password);
    expect(writes).toBe(1);
    expect((await api.storageState()).cookies.filter((cookie) => cookie.name === "jarvis-live")).toEqual([]);
    expect((await api.post("/api/live/recovery/reset", { data: { ...reset, method: "link" } })).status()).toBe(400);

    const wrongUID = await second.post("/api/live/recovery/reset", { data: { ...reset, method: "code", code: "123457" } });
    expect(wrongUID.status()).toBe(400);
    expect(writes).toBe(1);

    allowed = false;
    expect((await second.post("/api/live/recovery/reset", { data: { ...reset, method: "code", code: "123456" } })).status()).toBe(400);
    expect(writes).toBe(1);

    allowed = true;
    otpUsed = false;
    const otpResult = await second.post("/api/live/recovery/reset", { data: { ...reset, method: "code", code: "123456" } });
    expect(await otpResult.json()).toEqual({ updated: true, sessionsRevoked: true });
    expect((await second.post("/api/live/recovery/reset", { data: { ...reset, method: "code", code: "123456" } })).status()).toBe(400);
    expect(writes).toBe(2);
    expect(revoked).toBe(2);
    expect((await second.post("/api/live/session", { data: { email, password: "original fixture password" } })).status()).toBe(401);
    const loggedIn = await second.post("/api/live/session", { data: { email, password: reset.password } });
    expect(await loggedIn.json()).toEqual({ configured: true, authenticated: true });
  } finally {
    await Promise.all([api.dispose(), second.dispose()]);
    site.kill();
    upstream.closeAllConnections();
    upstream.close();
  }
});

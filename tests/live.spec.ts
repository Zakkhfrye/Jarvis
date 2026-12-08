import { expect, test, type Page } from "@playwright/test";
import { liveDefaults, type LiveMessage, type LiveWorkspace } from "../lib/live";

const threadId = "10000000-0000-4000-8000-000000000001";

async function mockLive(page: Page, signedIn = false) {
  const date = new Date().toISOString();
  const data: LiveWorkspace = {
    threads: [{ id: threadId, title: "Travel plans", updated_at: date }],
    memories: [],
    settings: structuredClone(liveDefaults),
    usage: { text: 0, voice: 0, estimated_micros: 0, input_tokens: 0, output_tokens: 0 },
  };
  const messages: LiveMessage[] = [{
    id: "welcome", thread_id: threadId, role: "assistant", text: "Saved cross-device message",
    source: "text", citations: [], created_at: date,
  }];
  let authenticated = signedIn;
  let lastSettings: unknown;
  let lastChat = "";
  await page.route("**/api/live/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname.endsWith("/session")) {
      if (request.method() === "POST") {
        expect(request.postDataJSON()).toEqual({ email: "zakk@example.org", password: "test-password" });
        authenticated = true;
      }
      if (request.method() === "DELETE") authenticated = false;
      return route.fulfill({ json: { configured: true, authenticated } });
    }
    if (!authenticated) return route.fulfill({ status: 401, json: { error: "Not authorized" } });
    if (url.pathname.endsWith("/workspace")) {
      if (request.method() === "GET") {
        if (url.searchParams.has("thread")) return route.fulfill({ json: { messages } });
        if (url.searchParams.has("search")) return route.fulfill({ json: { threads: data.threads.filter((item) => item.title.toLowerCase().includes(url.searchParams.get("search")!.toLowerCase())) } });
        return route.fulfill({ json: data });
      }
      const input = request.postDataJSON();
      if (input.action === "create-thread") return route.fulfill({ json: { thread: data.threads[0] } });
      if (input.action === "delete-thread") { data.threads = []; messages.length = 0; }
      if (input.action === "save-settings") { data.settings = input.settings; lastSettings = input.settings; }
      if (input.action === "save-memory") data.memories.push({ ...input.note, id: "10000000-0000-4000-8000-000000000002", updated_at: date });
      if (input.action === "voice-transcript") {
        const message: LiveMessage = { id: input.id, thread_id: input.thread, role: input.role, text: input.text, source: "voice", citations: [], created_at: date };
        messages.push(message);
        return route.fulfill({ json: { message } });
      }
      return route.fulfill({ json: { ok: true } });
    }
    if (url.pathname.endsWith("/chat")) {
      lastChat = request.postData() ?? "";
      const message: LiveMessage = { ...messages[0], id: "assistant", text: "Live response fixture", citations: [{ title: "Example source", url: "https://example.org" }] };
      messages.push(message);
      data.usage.text++;
      return route.fulfill({ json: { messages: [message] } });
    }
    if (url.pathname.endsWith("/realtime")) {
      expect(request.postDataJSON()).toEqual({ thread: threadId, sdp: "v=0-test-offer" });
      return route.fulfill({ json: { sdp: "v=0-test-answer", durationMs: 90_000 } });
    }
    return route.abort();
  });
  return { lastChat: () => lastChat, lastSettings: () => lastSettings, messages, data };
}

test("unconfigured production answers no paid requests and keeps auth API out of caches", async ({ request }) => {
  for (const path of ["chat", "realtime", "workspace"]) {
    const response = await request.post(`/api/live/${path}`, { data: {} });
    expect(response.status()).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
  expect(await (await request.get("/api/live/session")).json()).toEqual({ configured: false, authenticated: false });
});

test("sign in, live research and attachments, synchronized history, deletion and offline fallback", async ({ page }) => {
  const fixture = await mockLive(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("textbox", { name: "Email" }).fill("zakk@example.org");
  await page.getByLabel("Password").fill("test-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("button", { name: "LIVE MODE", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Conversations", exact: true }).click();
  await page.getByRole("textbox", { name: "Search live conversations" }).fill("travel");
  await page.getByRole("button", { name: "Travel plans" }).click();
  await expect(page.getByRole("log")).toContainText("Saved cross-device message");
  await page.getByRole("textbox", { name: "Message JARVIS live" }).fill("Research the attachment");
  await page.getByRole("checkbox", { name: "Search the web" }).check();
  await page.getByLabel("Choose live attachment").setInputFiles({ name: "plans.txt", mimeType: "text/plain", buffer: Buffer.from("Paris") });
  await page.getByRole("button", { name: "Send live message" }).click();
  await expect(page.getByRole("link", { name: "Example source" })).toHaveAttribute("href", "https://example.org/");
  expect(fixture.lastChat()).toContain("Research the attachment");
  expect(fixture.lastChat()).toContain("plans.txt");
  expect(fixture.lastChat()).toMatch(/name="research"\s+true/);
  await page.getByRole("button", { name: "Delete conversation", exact: true }).click();
  await page.getByRole("button", { name: "Confirm conversation deletion" }).click();
  await expect(page.getByRole("button", { name: "Travel plans" })).toHaveCount(0);
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await expect(page.getByRole("button", { name: "DEMO MODE", exact: true })).toBeVisible();
  await expect(page.getByRole("log")).not.toContainText("Live response fixture");
});

test("live settings and memories are sent to synchronization routes", async ({ page }) => {
  const fixture = await mockLive(page, true);
  await page.goto("/");
  await expect(page.getByRole("button", { name: "LIVE MODE", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Realtime voice").selectOption("shimmer");
  await page.getByLabel("Text requests per day").fill("22");
  await page.getByRole("button", { name: "Save live settings" }).click();
  await expect.poll(fixture.lastSettings).toMatchObject({ daily_text: 22, preferences: { voice: "shimmer" } });
  await page.getByRole("button", { name: "Memory", exact: true }).click();
  await page.getByRole("button", { name: "Add memory" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Travel preferences");
  await page.getByLabel("Details").fill("Aisle seat");
  await page.getByRole("button", { name: "Save memory" }).click();
  await expect(page.getByText("Aisle seat")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Memory", exact: true }).click();
  await expect(page.getByText("Aisle seat")).toBeVisible();
});

test("WebRTC events animate the existing orb and stop correctly in the foreground", async ({ page }) => {
  const fixture = await mockLive(page, true);
  await page.addInitScript(() => {
    const track = { enabled: true, stop: () => document.documentElement.setAttribute("data-mic-stopped", "true") };
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia: async () => ({ getTracks: () => [track], getAudioTracks: () => [track] }) } });
    class Peer {
      channel = {
        readyState: "open",
        onmessage: undefined as ((event: { data: string }) => void) | undefined,
        onopen: undefined as (() => void) | undefined,
        send: (data: string) => document.documentElement.setAttribute("data-last-event", data),
        close() {},
      };
      addTrack() {}
      createDataChannel() {
        window.addEventListener("test-realtime", (event) => this.channel.onmessage?.({ data: JSON.stringify((event as CustomEvent).detail) }));
        return this.channel;
      }
      async createOffer() { return { type: "offer", sdp: "v=0-test-offer" }; }
      async setLocalDescription() {}
      async setRemoteDescription() { this.channel.onopen?.(); }
      close() {}
    }
    Object.defineProperty(window, "RTCPeerConnection", { value: Peer });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Start live voice session" }).click();
  await expect(page.getByText("Continuous voice · tap square to end")).toBeVisible();
  const event = async (detail: object) => page.evaluate((detail) => window.dispatchEvent(new CustomEvent("test-realtime", { detail })), detail);
  await event({ type: "input_audio_buffer.speech_started" });
  await expect(page.locator(".hero")).toHaveAttribute("data-state", "listening");
  await event({ type: "input_audio_buffer.speech_stopped" });
  await expect(page.locator(".hero")).toHaveAttribute("data-state", "processing");
  await event({ type: "conversation.item.input_audio_transcription.completed", transcript: "Test voice transcript" });
  await event({ type: "output_audio_buffer.started" });
  await expect(page.locator(".hero")).toHaveAttribute("data-state", "speaking");
  await page.getByRole("button", { name: "Interrupt speech" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-last-event", /output_audio_buffer.clear/);
  await expect.poll(() => fixture.messages.some((message) => message.text === "Test voice transcript")).toBeTruthy();
  await page.getByRole("button", { name: "End live voice session" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-mic-stopped", "true");
});

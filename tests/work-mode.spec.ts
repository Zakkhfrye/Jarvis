import { expect, test, type Page } from "@playwright/test";

test("Work Mode isolates local history, keeps the microphone off, and offers useful tools", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("checkbox", { name: "Finances", exact: true }).first().check();
  await page.getByRole("button", { name: "Command Center", exact: true }).click();
  await expect(page.getByRole("button", { name: /Finances Monthly snapshot/ })).toBeVisible();
  await page.getByRole("button", { name: "Conversations", exact: true }).click();
  await page.getByRole("textbox", { name: "Message JARVIS" }).fill("Personal history sample");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("log")).toContainText("Personal history sample");
  await page.getByRole("button", { name: "Command Center", exact: true }).click();

  const requests: string[] = [];
  page.on("request", (request) => { if (request.method() === "POST") requests.push(request.url() + " " + request.postData()); });
  await page.getByRole("button", { name: "Switch to Work Mode" }).click();
  await expect(page.getByRole("heading", { name: "Work Mode" })).toBeVisible();
  await expect(page.getByText("Microphone off")).toBeVisible();
  await expect(page.getByText("Corporate systems disconnected")).toBeVisible();
  await expect(page.locator(".orb-canvas")).toHaveCount(1);
  await expect(page.getByRole("textbox", { name: "Message work JARVIS" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Send work message" })).toBeDisabled();
  await page.getByRole("button", { name: "Local tools", exact: true }).click();
  await expect(page.getByRole("button", { name: /Finances|Memory/ })).toHaveCount(0);
  await page.getByRole("textbox", { name: "Expression" }).fill("(12 + 5) × 2");
  await page.getByRole("button", { name: "Calculate", exact: true }).click();
  await expect(page.getByLabel("Calculation result")).toHaveText("34");
  await page.getByRole("button", { name: /Meeting agenda/ }).click();
  await expect(page.getByText(/Confirm owners, deadlines/)).toBeVisible();
  await page.getByRole("textbox", { name: "Work command" }).fill("Work-only test prompt");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("button", { name: "Work history" }).click();
  await expect(page.getByText("Work-only test prompt", { exact: true })).toBeVisible();
  await expect(page.getByText("Personal history sample")).toHaveCount(0);
  expect(requests).toEqual([]);

  await page.reload();
  await expect(page.getByRole("heading", { name: "Work Mode" })).toBeVisible();
  await page.getByRole("button", { name: "Work history" }).click();
  await page.getByRole("textbox", { name: "Search work history" }).fill("work-only");
  await expect(page.getByText("Work-only test prompt", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear work history", exact: true }).click();
  await page.getByRole("button", { name: "Confirm clear work history" }).click();
  await expect(page.getByText("Work-only test prompt", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Personal tasks" })).toHaveCount(0);
  await page.getByRole("button", { name: "Switch to Personal Mode" }).click();
  await page.getByRole("button", { name: "Conversations", exact: true }).click();
  await expect(page.getByRole("log")).toContainText("Personal history sample");
  await expect(page.getByRole("log")).not.toContainText("Work-only test prompt");
});

test("signed-in devices exchange only the active mode and keep Work inputs local", async ({ browser, baseURL }) => {
  let mode: "personal" | "work" | null = null;
  const writes: unknown[] = [];
  const first = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 } });
  const second = await browser.newPage({ baseURL, viewport: { width: 1180, height: 820 } });
  async function connect(page: Page) {
    await page.route("**/api/live/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path.endsWith("/session")) return route.fulfill({ json: { authenticated: true, configured: true } });
      if (path.endsWith("/mode")) {
        if (request.method() === "POST") {
          const payload = request.postDataJSON();
          writes.push(payload);
          mode = payload.mode;
        }
        return route.fulfill({ json: { mode } });
      }
      expect(request.method()).toBe("GET");
      return route.fulfill({ status: 429, json: { error: "Test live workspace" } });
    });
  }
  try {
    await Promise.all([connect(first), connect(second)]);
    await first.goto("/");
    await first.getByRole("button", { name: "Switch to Work Mode" }).click();
    await expect(first.getByText("Mode preference synced")).toBeVisible();
    await first.getByRole("button", { name: "Local tools", exact: true }).click();
    await first.getByRole("textbox", { name: "Work command" }).fill("Private planning text");
    await first.getByRole("button", { name: "Run", exact: true }).click();
    await second.goto("/");
    await expect(second.getByRole("heading", { name: "Work Mode" })).toBeVisible();
    await expect(second.getByText("Private planning text")).toHaveCount(0);
    await second.getByRole("button", { name: "Switch to Personal Mode" }).click();
    await expect.poll(() => mode).toBe("personal");
    await first.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(first.getByRole("heading", { name: "Work Mode" })).toHaveCount(0);
    expect(writes).toEqual([{ mode: "work" }, { mode: "personal" }]);
  } finally { await first.close(); await second.close(); }
});

test("Work dashboard fits phone and tablet in portrait and landscape", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to Work Mode" }).click();
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(viewport);
    await expect(page.getByRole("heading", { name: "Work Mode" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }
});

test("unauthenticated mode API remains disabled", async ({ request }) => {
  const response = await request.post("/api/live/mode", { data: { mode: "work" } });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("Work requests microphone access only after starting confirmed on-device dictation", async ({ page }) => {
  await page.addInitScript(() => {
    class LocalSpeech {
      processLocally = false;
      onresult?: (event: object) => void;
      onend?: () => void;
      static async available({ processLocally }: { processLocally: boolean }) {
        return processLocally ? "available" : "unavailable";
      }
      start() {
        document.documentElement.dataset.micStarted = this.processLocally ? "local" : "remote";
        window.addEventListener("test-dictation", () => {
          this.onresult?.({ results: [[{ transcript: "Plan my day" }]] });
          this.onend?.();
        }, { once: true });
      }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", { value: LocalSpeech });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Switch to Work Mode" }).click();
  await page.getByRole("button", { name: "Local tools", exact: true }).click();
  const start = page.getByRole("button", { name: "Start on-device dictation" });
  await expect(start).toBeVisible();
  await expect(page.getByText("Microphone off")).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-mic-started");
  await start.click();
  await expect(page.locator("html")).toHaveAttribute("data-mic-started", "local");
  await page.evaluate(() => window.dispatchEvent(new Event("test-dictation")));
  await expect(page.getByRole("textbox", { name: "Work command" })).toHaveValue("Plan my day");
  await expect(page.getByText("Microphone off")).toBeVisible();
  await expect(page.locator(".work-reply")).toHaveCount(0);
});

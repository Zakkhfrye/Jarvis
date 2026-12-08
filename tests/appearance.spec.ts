import { expect, test, type Page } from "@playwright/test";
import { defaultAppearance, themes, type Appearance } from "../lib/appearance";
import { liveDefaults } from "../lib/live";

async function color(page: Page, name: string) {
  return page.locator("html").evaluate((root, property) => getComputedStyle(root).getPropertyValue(property).trim(), name);
}

test("presets, custom colors, and motion controls apply instantly and survive reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Appearance and Theme" })).toBeVisible();
  for (const preset of themes) {
    const button = page.getByRole("button", { name: preset.name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    expect(await color(page, "--primary")).toBe(preset.primary);
    expect(await color(page, "--background")).toBe(preset.background);
  }

  await page.getByLabel("Primary color", { exact: true }).fill("#cc294f");
  await page.getByLabel("Secondary color", { exact: true }).fill("#ffb256");
  await page.getByLabel("Background color", { exact: true }).fill("#0b121a");
  await page.getByLabel("Orb color", { exact: true }).fill("#ff2050");
  await page.getByRole("slider", { name: "Glow intensity" }).fill("0");
  await page.getByRole("slider", { name: "Animation speed" }).fill("0");
  await page.getByRole("slider", { name: "Particle density" }).fill("25");
  await page.getByRole("slider", { name: "Dashboard transparency" }).fill("55");
  await page.getByRole("slider", { name: "Font size" }).fill("125");
  await expect(page.getByText("· Custom")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-motion-paused", "true");
  await expect(page.locator("html")).toHaveCSS("font-size", "20px");

  await page.getByRole("button", { name: "Command Center", exact: true }).click();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(11, 18, 26)");
  await expect(page.locator(".briefing-card")).toHaveCSS("background-color", /rgba\(.+, 0\.45\)/);
  await expect.poll(async () => page.locator("canvas").evaluate((canvas: HTMLCanvasElement) => {
    const pixel = canvas.getContext("2d")?.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data;
    return pixel ? pixel[0] > pixel[1] + 40 && pixel[0] > pixel[2] + 40 : false;
  })).toBe(true);
  await expect(page.locator(".wave-left i").first()).toHaveCSS("box-shadow", /0px 0px 0px/);
  await page.reload();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(11, 18, 26)");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Orb color", { exact: true })).toHaveValue("#ff2050");
  await expect(page.getByRole("slider", { name: "Particle density" })).toHaveValue("25");
  await page.getByRole("button", { name: "Reset appearance" }).click();
  await expect(page.getByRole("button", { name: "Stark Gold", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveCSS("font-size", "16px");
});

test("Appearance settings fit larger type on phone and tablet", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("slider", { name: "Font size" }).fill("125");
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(viewport);
    await expect(page.getByRole("heading", { name: "Appearance and Theme" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }
});

test("signed-in devices sync only the appearance preference", async ({ browser, baseURL }) => {
  let stored: Appearance | null = null;
  const writes: unknown[] = [];
  const first = await browser.newPage({ baseURL });
  const second = await browser.newPage({ baseURL });
  async function mock(page: Page) {
    await page.route("**/api/live/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      if (path.endsWith("/session")) return route.fulfill({ json: { configured: true, authenticated: true } });
      if (path.endsWith("/mode")) return route.fulfill({ json: { mode: null } });
      if (path.endsWith("/appearance")) {
        if (request.method() === "POST") {
          const body = request.postDataJSON();
          writes.push(body);
          stored = body.appearance;
        }
        return route.fulfill({ json: { appearance: stored } });
      }
      expect(request.method()).toBe("GET");
      return route.fulfill({ json: { settings: liveDefaults, threads: [], memories: [],
        usage: { text: 0, voice: 0, estimated_micros: 0, input_tokens: 0, output_tokens: 0 } } });
    });
  }
  try {
    await Promise.all([mock(first), mock(second)]);
    await first.goto("/");
    await first.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(first.getByText("Appearance sync is active")).toBeVisible();
    await first.getByRole("button", { name: "Emerald Green", exact: true }).click();
    await expect.poll(() => stored?.primary).toBe("#6cdda9");

    await second.goto("/");
    await expect.poll(() => color(second, "--primary")).toBe("#6cdda9");
    await second.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(second.getByRole("button", { name: "Emerald Green", exact: true })).toHaveAttribute("aria-pressed", "true");
    await second.getByRole("button", { name: "Ghost White", exact: true }).click();
    await expect.poll(() => stored?.background).toBe("#ecf1f5");
    await first.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => color(first, "--background")).toBe("#ecf1f5");
    const { name: _, ...green } = themes[3];
    const { name: __, ...ghost } = themes[5];
    expect(writes).toEqual([{ appearance: { ...defaultAppearance, ...green } }, { appearance: { ...defaultAppearance, ...ghost } }]);
  } finally { await Promise.all([first.close(), second.close()]); }
});

test("interface sounds are opt-in and Work Mode stays silent", async ({ page }) => {
  await page.addInitScript(() => {
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
    class FixtureAudio {
      state = "running";
      currentTime = 0;
      destination = {};
      createGain() { return { gain: param, connect() {} }; }
      createOscillator() {
        return {
          frequency: param, connect() {}, stop() {},
          start() { document.documentElement.dataset.soundCount = String(Number(document.documentElement.dataset.soundCount ?? 0) + 1); },
        };
      }
    }
    Object.defineProperty(window, "AudioContext", { value: FixtureAudio });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Interface sound effects" })).not.toBeChecked();
  await expect(page.locator("html")).not.toHaveAttribute("data-sound-count");
  await page.getByRole("button", { name: "Preview sound" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "1");
  await page.getByRole("checkbox", { name: "Interface sound effects" }).check();
  await page.getByRole("button", { name: "Command Center", exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "2");
  await page.getByRole("button", { name: "Switch to Work Mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-workspace-theme", "work");
  await page.getByRole("button", { name: "Local tools", exact: true }).click();
  await page.getByRole("button", { name: /Meeting agenda/ }).click();
  await expect(page.locator("html")).toHaveAttribute("data-sound-count", "3");
});

test("appearance stays local when cloud services are unconfigured", async ({ request }) => {
  const response = await request.post("/api/live/appearance", { data: { appearance: defaultAppearance } });
  expect(response.status()).toBe(503);
  expect(response.headers()["cache-control"]).toContain("no-store");
});

test("each workspace restores its own preset and custom color after switching and reloading", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Emerald Green", exact: true }).click();
  await page.getByLabel("Orb color", { exact: true }).fill("#17bb82");
  await page.getByRole("button", { name: "Switch to Work Mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-workspace-theme", "work");
  await expect.poll(() => color(page, "--primary")).toBe("#68caff");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Crimson Red", exact: true }).click();
  await page.getByLabel("Orb color", { exact: true }).fill("#dc2244");
  await page.getByRole("button", { name: "Switch to Personal Mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-workspace-theme", "personal");
  await expect.poll(() => color(page, "--primary")).toBe("#6cdda9");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Orb color", { exact: true })).toHaveValue("#17bb82");
  await page.getByRole("button", { name: "Switch to Work Mode" }).click();
  await expect.poll(() => color(page, "--primary")).toBe("#ff7c88");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-workspace-theme", "work");
  await expect.poll(() => color(page, "--primary")).toBe("#ff7c88");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByLabel("Orb color", { exact: true })).toHaveValue("#dc2244");
  await page.getByRole("button", { name: "Reset appearance" }).click();
  await page.getByRole("button", { name: "Switch to Personal Mode" }).click();
  await expect.poll(() => color(page, "--primary")).toBe("#6cdda9");
});

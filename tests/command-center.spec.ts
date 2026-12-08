import { expect, test } from "@playwright/test";

test("dashboard runs commands, retains history, and updates tasks", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Zakk/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "DEMO MODE", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View full briefing" }).click();
  await expect(page.getByRole("dialog")).toContainText("22°C");
  await page.getByRole("button", { name: "Close dialog" }).click();

  await page.getByRole("button", { name: "Switch to keyboard" }).click();
  await page.getByRole("textbox", { name: "Message JARVIS" }).fill("Add a task: Order supplies");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".hero-message")).toContainText("I added “Order supplies”");
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await page.getByRole("checkbox", { name: "Order supplies" }).check();

  await page.reload();
  await page.getByRole("button", { name: "Tasks", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Order supplies" })).toBeChecked();
  await page.getByRole("button", { name: "Conversations" }).click();
  await expect(page.getByRole("log")).toContainText("Order supplies");
  await page.getByLabel("Choose attachment").setInputFiles({
    name: "example.txt", mimeType: "text/plain", buffer: Buffer.from("local demo file"),
  });
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByRole("log")).toContainText("File analysis needs a live connection.");
});

test("memory supports search, editing, export and confirmed deletion", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Memory", exact: true }).click();
  await page.getByRole("button", { name: "Add memory" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Morning routine");
  await page.getByLabel("Category").selectOption("Routines");
  await page.getByLabel("Details").fill("Walk before work");
  await page.getByRole("button", { name: "Save memory" }).click();
  await page.getByRole("textbox", { name: "Search memories" }).fill("not found");
  await expect(page.getByText("No matching memories.")).toBeVisible();
  await page.getByRole("textbox", { name: "Search memories" }).fill("walk");
  await page.getByRole("button", { name: "Edit Morning routine" }).click();
  await page.getByLabel("Details").fill("Walk after breakfast");
  await page.getByRole("button", { name: "Save memory" }).click();
  await expect(page.getByText("Walk after breakfast")).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export", exact: true }).click();
  expect((await downloaded).suggestedFilename()).toBe("jarvis-memories.json");
  await page.getByRole("button", { name: "Delete Morning routine" }).click();
  await page.getByRole("button", { name: "Confirm delete" }).click();
  await expect(page.getByText("Morning routine")).toHaveCount(0);
});

test("phone and tablet layouts support focus mode and module settings", async ({ page }) => {
  for (const viewport of [
    { width: 390, height: 844 }, { width: 844, height: 390 },
    { width: 820, height: 1180 }, { width: 1180, height: 820 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Zakk/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Enter full-screen command center mode" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard Modules" })).toBeHidden();
  await page.getByRole("button", { name: "Exit command center mode" }).click();
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("checkbox", { name: "Finances", exact: true }).first().check();
  await page.getByRole("checkbox", { name: "Enable performance mode" }).check();
  await page.getByRole("button", { name: "Command Center", exact: true }).click();
  await expect(page.locator(".app-shell")).toHaveClass(/performance/);
  await page.getByRole("button", { name: /Finances Monthly snapshot/ }).click();
  await expect(page.getByRole("dialog")).toContainText("Sample data");
});

test("voice controls show microphone state and gracefully handle denied permission", async ({ page }) => {
  await page.addInitScript(() => {
    class MockRecognition {
      onerror?: (event: { error: string }) => void;
      start() {
        window.addEventListener("jarvis-test-permission-denied", () => this.onerror?.({ error: "not-allowed" }), { once: true });
      }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", { value: MockRecognition });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Mute microphone" }).click();
  await expect(page.getByText("Microphone muted", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Unmute microphone" }).click();
  await page.getByRole("button", { name: "Start voice input" }).click();
  await expect(page.getByRole("button", { name: "Finish listening" })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("jarvis-test-permission-denied")));
  await expect(page.getByText(/Microphone permission was denied/)).toBeVisible();
});

test("production PWA caches its initial shell and supports offline demo reloads", async ({ page, context, request }) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBeTruthy();
  const metadata = await manifest.json();
  expect(metadata.display).toBe("standalone");
  expect(metadata.icons).toContainEqual(expect.objectContaining({ sizes: "192x192" }));

  await page.goto("/");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  await page.reload();
  await page.getByRole("button", { name: "Switch to keyboard" }).click();
  await page.getByRole("textbox", { name: "Message JARVIS" }).fill("Show my tasks");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.locator(".hero-message")).toContainText("Review project notes");
});

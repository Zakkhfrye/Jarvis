import { expect, test } from "@playwright/test";

test("forgot password gives neutral feedback from the existing sign-in form", async ({ page }) => {
  await page.route("**/api/live/session", (route) => route.fulfill({ json: { configured: true, authenticated: false } }));
  await page.route("**/api/live/recovery/request", (route) => {
    expect(route.request().postDataJSON()).toEqual({ email: "zakk@example.org" });
    return route.fulfill({ status: 202, json: { accepted: true } });
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await page.locator(".recovery-request").getByRole("textbox", { name: "Email", exact: true }).fill("zakk@example.org");
  await page.getByRole("button", { name: "Send reset email" }).click();
  await expect(page.getByText(/If the address matches your authorized account/)).toBeVisible();
  await page.getByRole("link", { name: "Enter an email code" }).click();
  await expect(page.getByRole("heading", { name: "Reset your password" })).toBeVisible();
  await expect(page.getByLabel("Email code")).toBeVisible();
});

test("reset page validates mismatches, displays expiry, and lets the user sign in again", async ({ page }) => {
  let attempts = 0;
  await page.route("**/api/live/recovery/reset", (route) => {
    attempts++;
    expect(route.request().postDataJSON()).toEqual({ method: "link", password: "new fixture password", confirmation: "new fixture password" });
    return attempts === 1
      ? route.fulfill({ status: 400, json: { error: "This reset link or code is invalid, expired, or already used. Request a new email." } })
      : route.fulfill({ json: { updated: true, sessionsRevoked: true } });
  });
  await page.goto("/reset-password?link=ready");
  await page.getByLabel("New password", { exact: true }).fill("new fixture password");
  await page.getByLabel("Confirm new password").fill("another fixture password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator(".auth-panel").getByRole("alert")).toHaveText("The two passwords don’t match.");
  expect(attempts).toBe(0);
  await page.getByLabel("Confirm new password").fill("new fixture password");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.locator(".auth-panel").getByRole("alert")).toContainText("expired");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByRole("heading", { name: "Password updated" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/sign-in");
});

test("reset form fits phone and tablet in portrait and landscape", async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/reset-password");
    await expect(page.getByLabel("Email code")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  }
});

import { expect, test } from "@playwright/test";

test("dashboard, briefing and weather details use provider data, not samples", async ({ page }) => {
  await page.route("**/api/weather", route => route.fulfill({json: {
    location:"Kent, WA", asOf:"2026-12-08T07:00", temperature:41,
    feelsLike:36, humidity:89, wind:8, conditions:"Rain",
    forecast:[{date:"2026-12-08", high:46, low:37, rain:90, conditions:"Rain"}]
  }}));
  await page.goto("/");
  await expect(page.getByRole("button", {name:/Weather 41°F · Rain/})).toHaveCount(2);
  await page.locator(".module-grid").getByRole("button", {name:/Weather 41°F · Rain/}).click();
  await expect(page.getByRole("dialog")).toContainText("Feels like 36°F");
  await expect(page.getByRole("dialog")).toContainText("Precipitation chance 90%");
  await expect(page.getByRole("dialog")).toContainText("Data as of 2026-12-08 07:00 PT");
  await page.getByRole("button",{name:"Close dialog"}).click();
  await page.getByRole("button",{name:"View full briefing"}).click();
  await expect(page.getByRole("dialog")).toContainText("41°F · Rain");
  await expect(page.getByRole("dialog")).not.toContainText("22°C");
});

test("weather outage shows unavailable instead of fake conditions", async ({ page }) => {
  await page.route("**/api/weather", route => route.fulfill({status:503,json:{error:"Unavailable"}}));
  await page.goto("/");
  await expect(page.locator(".module-grid").getByRole("button",{name:/Weather Weather unavailable/})).toBeVisible();
  await expect(page.locator(".module-grid")).not.toContainText("Clear skies");
});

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


test("GPS weather is opt-in, rounded, and persists across reloads", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 39.52963, longitude: -119.81380 });
  const gpsBodies: unknown[] = [];
  await page.route("**/api/weather", async route => {
    const gps = route.request().method() === "POST";
    if (gps) gpsBodies.push(route.request().postDataJSON());
    await route.fulfill({ json: {
      location: gps ? "Current location" : "Kent, WA",
      timezone: "America/Los_Angeles", asOf: "2026-12-08T07:00",
      temperature: gps ? 32 : 41, feelsLike: 30, humidity: 60, wind: 5,
      conditions: gps ? "Snow" : "Rain", forecast: [],
    }});
  });
  await page.goto("/");
  await expect(page.locator(".module-grid")).toContainText("41°F · Rain");
  expect(gpsBodies).toHaveLength(0);
  await page.locator(".module-grid").getByRole("button", { name: /Weather 41°F/ }).click();
  await page.getByRole("button", {name:"Use my location"}).click();
  await expect(page.getByRole("dialog")).toContainText("32°F · Snow");
  expect(gpsBodies[0]).toEqual({latitude:39.53, longitude:-119.81});
  await page.reload();
  await expect(page.locator(".module-grid")).toContainText("32°F · Snow");
  await page.locator(".module-grid").getByRole("button", {name:/Weather 32°F/}).click();
  await page.getByRole("button", {name:"Kent, WA",exact:true}).click();
  await expect(page.getByRole("dialog")).toContainText("41°F · Rain");
});

test("denied location falls back to Kent with a visible explanation", async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator,"geolocation",{value:{getCurrentPosition: (_success: unknown, failure: (error: unknown)=>void) => failure({code:1})}});
  });
  await page.route("**/api/weather", route => {
    expect(route.request().method()).toBe("GET");
    return route.fulfill({json:{location:"Kent, WA",asOf:"2026-12-08T07:00",temperature:41,feelsLike:36,humidity:89,wind:8,conditions:"Rain",forecast:[]}});
  });
  await page.goto("/");
  await page.locator(".module-grid").getByRole("button",{name:/Weather 41°F/}).click();
  await page.getByRole("button",{name:"Use my location"}).click();
  await expect(page.getByRole("dialog")).toContainText("Showing Kent, WA instead");
  await expect(page.getByRole("dialog")).toContainText("41°F · Rain");
});

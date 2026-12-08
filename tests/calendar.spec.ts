import { expect, test } from "@playwright/test";
import { liveDefaults } from "../lib/live";

test("private calendar shows provider events and disappears in Work Mode", async ({ page }) => {
  let requests = 0;
  await page.route("**/api/live/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/session")) return route.fulfill({ json: { configured: true, authenticated: true } });
    if (path.endsWith("/mode")) return route.fulfill({ json: { mode: null } });
    if (path.endsWith("/appearance")) return route.fulfill({ json: { appearance: null } });
    if (path.endsWith("/calendar")) {
      requests++;
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      const start = date.toISOString();
      date.setHours(13);
      const end = date.toISOString();
      date.setDate(date.getDate()+1);
      const tomorrowStart = date.toISOString();
      date.setHours(14);
      return route.fulfill({json: {connected:true,updatedAt:new Date().toISOString(),events:[{title:"Fixture family appointment",calendar:"Family",start,end,allDay:false},{title:"Tomorrow fixture",calendar:"Family",start:tomorrowStart,end:date.toISOString(),allDay:false}]}});
    }
    return route.fulfill({ json: {settings:liveDefaults,threads:[],memories:[],usage:{text:0,voice:0,estimated_micros:0,input_tokens:0,output_tokens:0}} });
  });
  await page.goto("/");
  await expect(page.locator(".module-grid")).toContainText("1 event today");
  await page.locator(".module-grid").getByRole("button", {name:/Calendar 1 event today/}).click();
  await expect(page.getByRole("dialog")).toContainText("Fixture family appointment");
  await expect(page.getByRole("dialog")).not.toContainText("Design review");
  await expect(page.getByRole("dialog")).not.toContainText("Tomorrow fixture");
  await expect(page.getByRole("list",{name:"Today\'s events"})).toBeVisible();
  await page.getByRole("button", {name:"Close dialog"}).click();
  await page.getByRole("button", {name:"Switch to Work Mode"}).click();
  await expect(page.getByRole("heading", {name:"Work Mode"})).toBeVisible();
  await expect(page.getByText("Fixture family appointment")).toHaveCount(0);
  const before = requests;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  expect(requests).toBe(before);
});

test("calendar does not fetch private events before sign-in", async ({page}) => {
  let requests=0;
  await page.route("**/api/live/calendar?**",route => {requests++;return route.fulfill({status:401,json:{error:"Sign in"}})});
  await page.goto("/");
  await expect(page.locator(".module-grid")).toContainText("Sign in to sync");
  expect(requests).toBe(0);
});

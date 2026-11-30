import { expect } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { app, test } from "./fixtures";
import { giveThroughGroup, makeDirectusUser } from "./visitors";

// Steps for features/offerings.feature and features/clubspot.feature, with a made-up camp (./camp.ts).

const { Given, When, Then } = createBdd(test);

Given("I'm a Catalog Reader who reads Clubspot", async ({ visitor }) => {
  await makeDirectusUser(visitor);
  await giveThroughGroup(visitor, "Catalog Reader", "CRM Reader");
});

Given(
  "a camp in Clubspot that takes {int} sailors in a program the catalog offers to {int}",
  async ({ camp }, cap: number, capacity: number) => {
    await camp.setUp({ cap, capacity });
  },
);

When("I open Offerings for {int}", async ({ page }, year: number) => {
  await page.goto(`${await app()}/catalog/offerings?year=${year}`);
  await expect(page.getByRole("table", { name: "Offerings" })).toBeVisible({ timeout: 30_000 });
});

When("I group them by program", async ({ page }) => {
  await page.getByRole("combobox", { name: "Group by" }).click();
  await page.getByRole("option", { name: "Program" }).click();
});

/** The offering's row, in the group headed `group`. */
const rowIn = (page: import("@playwright/test").Page, group: string, text: string) =>
  page
    .getByRole("table", { name: "Offerings" })
    .getByRole("rowgroup")
    .filter({ has: page.getByRole("rowheader", { name: group, exact: true }) })
    .getByRole("row")
    .filter({ hasText: text });

Then("the offering is under its camp", async ({ page, camp }) => {
  await expect(rowIn(page, camp.name, camp.program)).toContainText(camp.session);
});

Then(
  "its warning says the catalog takes {int} and Clubspot {int}",
  async ({ page, camp }, ours: number, theirs: number) => {
    await page.getByRole("button", { name: `Warnings for ${camp.program}, ${camp.session}` }).hover();
    const table = page.getByRole("table", { name: "Differences" });
    await expect(table).toContainText("Capacity");
    await expect(table.getByRole("row", { name: /^Catalog/ })).toContainText(String(ours));
    await expect(table.getByRole("row", { name: /^Clubspot/ })).toContainText(String(theirs));
  },
);

Then("the offering is under its program, with its camp beside it", async ({ page, camp }) => {
  await expect(page).toHaveURL(/group=program/);
  await expect(rowIn(page, camp.program, camp.session).getByRole("link", { name: camp.name })).toBeVisible();
});

Then("it has no warning about Clubspot", async ({ page, camp }) => {
  // A Catalog Reader doesn't read plans, so the only warnings it could get are Clubspot's.
  await expect(page.getByRole("button", { name: `Warnings for ${camp.program}, ${camp.session}` })).toHaveCount(0);
});

When("I open Clubspot", async ({ page }) => {
  await page.goto(`${await app()}/clubspot`);
  await expect(page.getByRole("table", { name: "Camps" })).toBeVisible({ timeout: 30_000 });
});

const campRow = (page: import("@playwright/test").Page, name: string) =>
  page.getByRole("table", { name: "Camps" }).getByRole("row").filter({ hasText: name });

Then("the camp is Open", async ({ page, camp }) => {
  await expect(campRow(page, camp.name).getByRole("cell").nth(4)).toHaveText("Open");
});

Then("its menu links to its entries in Clubspot", async ({ page, camp }) => {
  await campRow(page, camp.name)
    .getByRole("button", { name: `More for ${camp.name}` })
    .click();
  await expect(page.getByRole("menuitem", { name: "View entries" })).toHaveAttribute(
    "href",
    `https://theclubspot.com/dashboard/camp/${camp.campId}/entry-list/entries`,
  );
  await page.keyboard.press("Escape");
});

When("I open the camp", async ({ page, camp }) => {
  await page.getByRole("link", { name: camp.name }).click();
  await expect(page.getByRole("heading", { level: 1, name: camp.name })).toBeVisible();
});

Then("it shows the class in its session, with none signed up of {int}", async ({ page, camp }, cap: number) => {
  const row = page
    .getByRole("table", { name: `${camp.name} classes` })
    .getByRole("row")
    .filter({ hasText: camp.program });
  await expect(row.getByRole("cell").first()).toContainText(`0 / ${cap}`);
});

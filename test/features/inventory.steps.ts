import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { app, test } from "./fixtures";
import { giveThroughGroup, makeDirectusUser } from "./visitors";

// Steps for features/inventory.feature, with a made-up boat class (./fleet.ts).

const { Given, When, Then } = createBdd(test);

/** The asset list: a grid for someone who can change it, a table for someone who reads it. */
const assetList = (page: Page) =>
  page.getByRole("grid", { name: "Assets" }).or(page.getByRole("table", { name: "Assets" }));

/** The scenario's boat's row, found by its class. */
async function boatRow(page: Page, className: string) {
  await page.getByRole("searchbox", { name: "Find by name or number" }).fill(className);
  return assetList(page).getByRole("row").filter({ hasText: className });
}

/** Changes a cell of the scenario's boat, by its column, and holds the change with Enter. */
async function changeCell(page: Page, className: string, column: string, label: string, value: string) {
  const row = await boatRow(page, className);
  await row.locator(`[data-col="${column}"]`).click();
  const input = page.getByRole("textbox", { name: new RegExp(`^${label} of `) });
  await input.fill(value);
  await input.press("Enter");
}

/** What the page asked before leaving, by page. */
const asked = new WeakMap<Page, string>();

Given("I'm a Catalog Writer", async ({ visitor }) => {
  await makeDirectusUser(visitor);
  await giveThroughGroup(visitor, "Catalog Writer");
});

Given("I'm a Catalog Reader", async ({ visitor }) => {
  await makeDirectusUser(visitor);
  await giveThroughGroup(visitor, "Catalog Reader");
});

Given("a boat class with no boats yet", async ({ fleet }) => {
  await fleet.boatClass();
});

Given("a sailboat of a new boat class, with sail number {int}", async ({ fleet }, sailNumber: number) => {
  await fleet.boatClass();
  await fleet.sailboat(String(sailNumber));
});

When("I open Inventory", async ({ page }) => {
  await page.goto(`${await app()}/inventory`);
  await expect(page.getByRole("heading", { level: 1, name: "Inventory" })).toBeVisible({ timeout: 30_000 });
});

When("I add a sailboat of that class with sail number {int}", async ({ page, fleet }, sailNumber: number) => {
  await page.getByRole("button", { name: "Add asset" }).click();
  const dialog = page.getByRole("dialog", { name: "Add asset" });
  await dialog.getByRole("combobox", { name: "Boat class" }).click();
  await page.getByRole("option", { name: fleet.className }).click();
  await dialog.getByRole("textbox", { name: "Sail number" }).fill(String(sailNumber));
  await dialog.getByRole("button", { name: "Add asset" }).click();
  await expect(dialog).toBeHidden();
});

Then("the asset list shows it under its class", async ({ page, fleet }) => {
  await page.getByRole("searchbox", { name: "Find by name or number" }).fill(fleet.className);
  const table = assetList(page);
  await expect(table.getByRole("rowheader")).toHaveText([`${fleet.className} 1`]);
  await expect(table.getByRole("row").filter({ hasText: `${fleet.className} 77` })).toBeVisible();
});

Then("Boat classes counts {int} boat of that class", async ({ page, fleet }, boats: number) => {
  await page.getByRole("link", { name: "Boat classes" }).click();
  const row = page.getByRole("table", { name: "Boat classes" }).getByRole("row").filter({ hasText: fleet.className });
  await expect(row.getByRole("cell").nth(5)).toHaveText(String(boats));
});

Then("I see the asset list", async ({ page }) => {
  await expect(page.getByRole("searchbox", { name: "Find by name or number" })).toBeVisible();
});

Then("I can't add an asset", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Add asset" })).toHaveCount(0);
});

Then("I can't change the asset list", async ({ page }) => {
  await expect(page.getByRole("grid", { name: "Assets" })).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
});

When("I change its serial number to {string} in the asset list", async ({ page, fleet }, serial: string) => {
  await changeCell(page, fleet.className, "identifier", "Serial no.", serial);
});

When("I change its value to {int} in the asset list", async ({ page, fleet }, value: number) => {
  await changeCell(page, fleet.className, "value_cents", "Value", String(value));
});

Then("the asset list says {int} unsaved change", async ({ page }, count: number) => {
  await expect(page.getByRole("status").filter({ hasText: "unsaved" })).toHaveText(`${count} unsaved change`);
});

When("I save the changes", async ({ page }) => {
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status").filter({ hasText: "unsaved" })).toHaveCount(0, { timeout: 15_000 });
});

When("I open Inventory again", async ({ page }) => {
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Inventory" })).toBeVisible({ timeout: 30_000 });
});

Then("the asset list shows serial number {string}", async ({ page, fleet }, serial: string) => {
  const row = await boatRow(page, fleet.className);
  await expect(row.locator('[data-col="identifier"]')).toHaveText(serial);
});

When("I edit it", async ({ page, fleet }) => {
  await boatRow(page, fleet.className);
  await page.getByRole("button", { name: `More for ${fleet.className} 77` }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await expect(page.getByRole("dialog", { name: "Edit asset" })).toBeVisible();
});

Then("its model shows its class", async ({ page, fleet }) => {
  const model = page.getByRole("dialog", { name: "Edit asset" }).getByRole("textbox", { name: "Model" });
  await expect(model).toHaveValue("");
  await expect(model).toHaveAttribute("placeholder", fleet.className);
});

When("I set its model to {string} and save", async ({ page }, model: string) => {
  const dialog = page.getByRole("dialog", { name: "Edit asset" });
  await dialog.getByRole("textbox", { name: "Model" }).fill(model);
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
});

Then("its model says {string}", async ({ page }, model: string) => {
  const dialog = page.getByRole("dialog", { name: "Edit asset" });
  await expect(dialog.getByRole("textbox", { name: "Model" })).toHaveValue(model);
});

Then("its value says {string}", async ({ page, fleet }, message: string) => {
  const row = await boatRow(page, fleet.className);
  await expect(row.locator('[data-col="value_cents"]')).toContainText(message);
});

Then("I can't save the changes", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Save", exact: true })).toBeDisabled();
});

When("I try to open Boat classes", async ({ page }) => {
  page.once("dialog", async (dialog) => {
    asked.set(page, dialog.message());
    await dialog.dismiss();
  });
  await page.getByRole("link", { name: "Boat classes" }).click();
});

Then("I'm asked whether to leave without saving", async ({ page }) => {
  await expect.poll(() => asked.get(page)).toBe("Leave without saving your changes?");
});

Then("when I stay, the asset list still says {int} unsaved change", async ({ page }, count: number) => {
  await expect(page).toHaveURL(/\/inventory$/);
  await expect(page.getByRole("status").filter({ hasText: "unsaved" })).toHaveText(`${count} unsaved change`);
});

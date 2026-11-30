import { expect } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { app, test } from "./fixtures";

// Steps for features/catalog-sessions.feature, with a made-up program (./camp.ts). Who the visitor is comes from
// inventory.steps.ts.

const { Given, When, Then } = createBdd(test);

Given("a program to offer", async ({ camp }) => {
  await camp.setUp();
});

When("I open the catalog's Sessions", async ({ page }) => {
  await page.goto(`${await app()}/catalog/sessions`);
  await expect(page.getByRole("heading", { level: 1, name: "Catalog" })).toBeVisible({ timeout: 30_000 });
});

When("I add a registration form for the camp", async ({ page, camp }) => {
  await page.goto(`${await app()}/catalog/forms`);
  await page.getByRole("button", { name: "Add registration form" }).click({ timeout: 30_000 });
  const dialog = page.getByRole("dialog", { name: "Add registration form" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(camp.form);
  await dialog.getByRole("button", { name: "Add registration form" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("row").filter({ hasText: camp.form })).toBeVisible();
});

When("I add a session on it from Jun 21, 2027 to Jun 25, 2027", async ({ page, camp }) => {
  await page.getByRole("link", { name: "Sessions" }).click();
  await page.getByRole("button", { name: "Add session" }).click();
  const dialog = page.getByRole("dialog", { name: "Add session" });
  await dialog.getByRole("textbox", { name: "Name" }).fill(camp.session);
  await dialog.getByLabel("Starts on").fill("2027-06-21");
  await dialog.getByLabel("Ends on").fill("2027-06-25");
  await dialog.getByRole("combobox", { name: "Registration form" }).click();
  await page.getByRole("option", { name: camp.form }).click();
  await dialog.getByRole("button", { name: "Add session" }).click();
  await expect(dialog).toBeHidden();
});

When(
  "I offer the program in that session for ${int}, for {int} sailors",
  async ({ page, camp }, price: number, capacity: number) => {
    await page.getByRole("link", { name: camp.session }).click();
    await page.getByRole("button", { name: "Add offering" }).click();
    const dialog = page.getByRole("dialog", { name: "Add offering" });
    await expect(dialog.getByRole("combobox", { name: "Session" })).toHaveValue(
      `${camp.session}, Jun 21, 2027 to Jun 25, 2027`,
    );
    await dialog.getByRole("combobox", { name: "Program" }).click();
    await page.getByRole("option", { name: camp.program }).click();
    await dialog.getByRole("textbox", { name: "Price" }).fill(String(price));
    await dialog.getByRole("textbox", { name: "Capacity" }).fill(String(capacity));
    await dialog.getByRole("button", { name: "Add offering" }).click();
    await expect(dialog).toBeHidden();
  },
);

Then("Sessions lists the session under its form, with the program in it", async ({ page, camp }) => {
  await page.getByRole("link", { name: "Sessions" }).click();
  const table = page.getByRole("table", { name: "Sessions" });
  const group = table.getByRole("rowgroup").filter({ has: page.getByRole("rowheader", { name: `${camp.form} 1` }) });
  await expect(group.getByRole("row").filter({ hasText: camp.session })).toContainText(camp.program);
});

Then("the session's page shows the offering's price and capacity", async ({ page, camp }) => {
  await page.getByRole("link", { name: camp.session }).click();
  const row = page.getByRole("table", { name: "Offerings" }).getByRole("row").filter({ hasText: camp.program });
  await expect(row).toContainText("$675");
  await expect(row).toContainText("12");
});

Then("I see the sessions", async ({ page }) => {
  await expect(page.getByRole("switch", { name: "Show past" })).toBeVisible();
});

Then("I can't add a session", async ({ page }) => {
  await expect(page.getByRole("button", { name: "Add session" })).toHaveCount(0);
});

import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

test.setTimeout(180_000);

const PASS = "test-passphrase-ok";
const fixture = path.join(__dirname, "fixtures", "note.png");

async function createVault(page: Page) {
  await page.goto("/");
  await page.screenshot({ path: "docs/screenshots/lock.png", fullPage: true });
  await page.getByTestId("setup-name").fill("Rob");
  await page.getByTestId("passphrase").fill(PASS);
  await page.getByTestId("passphrase-confirm").fill(PASS);
  await page.getByTestId("unlock").click();
  await expect(page.getByRole("heading", { name: "Log" })).toBeVisible({ timeout: 30_000 });
}

test.describe("TrueStatement v1", () => {
  test("create, attach, seal, integrity, pdf, and backdated attestation", async ({ page }) => {
    await createVault(page);
    await page.screenshot({ path: "docs/screenshots/timeline-empty.png", fullPage: true });

    await page.getByTestId("new-entry").click();
    await page.getByTestId("entry-body").fill("Pickup from school, handed over backpack.");
    await page.getByTestId("entry-category").selectOption("pickup_dropoff");
    await page.getByTestId("entry-files").setInputFiles(fixture);
    await expect(page.getByTestId("attachment")).toBeVisible({ timeout: 30_000 });
    await page.screenshot({ path: "docs/screenshots/new-entry.png", fullPage: true });
    await page.getByTestId("seal-entry").click();
    await expect(page.getByRole("heading", { name: "Log" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Pickup from school")).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/timeline.png", fullPage: true });

    await page.getByTestId("tab-you").click();
    await expect(page.getByRole("heading", { name: "You" })).toBeVisible();
    await page.getByTestId("child-name").fill("Sam");
    await page.getByTestId("add-child").click();
    await expect(page.getByText("Sam")).toBeVisible();
    await page.getByTestId("integrity-check").click();
    await expect(page.getByTestId("integrity-result")).toContainText("Chain intact", { timeout: 30_000 });
    await page.screenshot({ path: "docs/screenshots/you.png", fullPage: true });

    await page.getByTestId("tab-record").click();
    await expect(page.getByRole("heading", { name: "Record" })).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByTestId("export-pdf").click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
    await page.screenshot({ path: "docs/screenshots/record.png", fullPage: true });

    await page.getByTestId("tab-log").click();
    await page.getByTestId("new-entry").click();
    await page.getByTestId("entry-body").fill("Earlier conversation at the gate.");
    await page.getByTestId("entry-when").fill("2024-01-15T09:30");
    await expect(page.getByTestId("attestation")).toBeVisible();
    await page.getByTestId("seal-entry").click();
    await expect(page.getByText("Confirm the attestation before sealing.")).toBeVisible();
    await page.getByTestId("attestation-check").check();
    await page.getByTestId("attestation-name").fill("Rob Speciale");
    await page.getByTestId("seal-entry").click();
    await expect(page.getByRole("heading", { name: "Log" })).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Recorded later")).toBeVisible();
    await page.screenshot({ path: "docs/screenshots/recorded-later.png", fullPage: true });
  });
});

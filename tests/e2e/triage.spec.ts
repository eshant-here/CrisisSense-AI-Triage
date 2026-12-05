import { expect, test } from "@playwright/test";

test.describe("CrisisSense Critical Operator Journeys", () => {
  test("redirects unauthenticated user to /login and displays prototype banner", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByText(/Decision-support simulation only/i)).toBeVisible();
  });

  test("operator signs in and views ranked priority queue", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Operator Email").fill("priya.operator@crisissense.local");
    await page.getByLabel("Password").fill("CrisisDemo!2026");
    await page.getByRole("button", { name: /Sign In to Command Queue/i }).click();

    await expect(page).toHaveURL("http://localhost:3000/");
    await expect(page.getByText("Live Triage Command Queue")).toBeVisible();
    await expect(page.getByText("CS-1001")).toBeVisible();
  });
});

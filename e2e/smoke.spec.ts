import { expect, PASSWORD, test } from "./support/fixtures";

test("health endpoint reports a connected database", async ({ anonymous }) => {
  const response = await anonymous.get("/api/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ status: "ok", database: "connected" });
});

test("a user can log in and reach the dashboard", async ({ page, user }) => {
  await page.context().clearCookies();
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveURL(/\/login/);

  await page.getByPlaceholder("Email").fill(user.email);
  await page.getByPlaceholder("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Log in" }).click();

  await expect(page.getByText("E2E User")).toBeVisible();
  await expect(page.getByText("$150.50")).toBeVisible();
});

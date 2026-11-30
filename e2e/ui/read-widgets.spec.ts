import { expect, test } from "../support/fixtures";
import { card, openDashboard, savedLayout } from "../support/dashboard";

test.beforeEach(async ({ user }) => {
  expect(user.id).toBeTruthy();
});

test("lists show their rows", async ({ page }) => {
  await openDashboard(page, ["top_products", "recent_orders"]);

  await expect(card(page, "Top products").getByRole("row")).toHaveText(["Ceramic mug6 sold", "Canvas tote3 sold"]);
  await expect(card(page, "Recent orders").getByRole("row")).toHaveCount(4);
});

test("settings reload the widget and persist", async ({ page }) => {
  await openDashboard(page, ["revenue_30d", "recent_orders"]);
  await page.getByRole("button", { name: "Configure revenue_30d" }).click();
  await page.getByRole("combobox").selectOption("7");

  await expect(card(page, "Revenue (7d)")).toContainText("$100.00");
  await page.getByRole("button", { name: "Configure revenue_30d" }).click();

  await page.getByRole("button", { name: "Configure recent_orders" }).click();
  await page.getByRole("combobox").selectOption("3");
  await expect(card(page, "Recent orders").getByRole("row")).toHaveCount(3);

  await expect.poll(async () => (await savedLayout(page)).configs).toEqual({
    revenue_30d: { days: 7 },
    recent_orders: { limit: 3 },
  });
  await page.reload();
  await expect(card(page, "Revenue (7d)")).toContainText("$100.00");
});

test("settings roll back when saving fails", async ({ page }) => {
  await openDashboard(page, ["revenue_30d"]);
  await page.route("**/api/layout", (route) =>
    route.request().method() === "PATCH" ? route.fulfill({ status: 500, json: { error: "Save refused" } }) : route.continue()
  );

  await page.getByRole("button", { name: "Configure revenue_30d" }).click();
  await page.getByRole("combobox").selectOption("90");

  await expect(page.getByText("Save refused")).toBeVisible();
  await expect(card(page, "Revenue (30d)")).toContainText("$150.50");
  await expect(page.getByRole("combobox")).toHaveValue("30");
});

test("a newly added widget can be configured immediately", async ({ page }) => {
  await openDashboard(page, []);
  await page.route("**/api/layout", async (route) => {
    if (route.request().method() === "POST") await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });

  await page.getByRole("button", { name: "+ Add widget" }).click();
  await page.getByRole("button", { name: "Recent orders" }).click();
  await page.getByRole("button", { name: "Configure recent_orders" }).click();
  await page.getByRole("combobox").selectOption("10");

  await expect.poll(async () => (await savedLayout(page)).configs).toEqual({ recent_orders: { limit: 10 } });
});

test("retryable errors are retried, then offer a manual retry", async ({ page, shopify }) => {
  await shopify.fail("OrdersCount", "throttled");
  await openDashboard(page, ["orders_count"]);

  await expect(page.getByText("Shopify is busy. Try again shortly.")).toBeVisible({ timeout: 10_000 });
  expect(await shopify.calls("OrdersCount")).toHaveLength(3);

  await shopify.recover();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(card(page, "Orders")).toContainText("4");
});

test("permanent errors are shown without retrying", async ({ page, shopify }) => {
  await shopify.fail("RecentOrders", "unauthorized");
  await openDashboard(page, ["recent_orders"]);

  await expect(page.getByText("Shopify connection needs to be reauthorized.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  expect(await shopify.calls("RecentOrders")).toHaveLength(1);
});

import { expect, test } from "../support/fixtures";
import { answerDialog, card, cardTitles, openDashboard, savedLayout } from "../support/dashboard";

test.beforeEach(async ({ user }) => {
  expect(user.id).toBeTruthy();
});

test("a first visit shows and saves the default widgets", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText("Store: e2e-store.myshopify.com")).toBeVisible();
  await expect.poll(() => cardTitles(page)).toEqual(["Revenue (30d)", "Orders", "Customers", "Top products", "Recent orders"]);
  await expect.poll(async () => (await savedLayout(page)).layout).toEqual([
    "revenue_30d",
    "orders_count",
    "customers_count",
    "top_products",
    "recent_orders",
  ]);
});

test("an emptied dashboard stays empty", async ({ page }) => {
  await openDashboard(page, []);
  await expect(page.getByText("No widgets yet")).toBeVisible();
});

test("widgets can be added and removed", async ({ page }) => {
  await openDashboard(page, ["orders_count"]);

  await page.getByRole("button", { name: "+ Add widget" }).click();
  await expect(page.getByRole("button", { name: "Orders", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Create customer" }).click();
  await expect(card(page, "Create customer")).toBeVisible();
  await expect.poll(async () => (await savedLayout(page)).layout).toEqual(["orders_count", "create_customer"]);

  await card(page, "Orders").hover();
  await card(page, "Orders").getByRole("button", { name: "Remove widget" }).click();
  await expect(card(page, "Orders")).toHaveCount(0);
  await expect.poll(async () => (await savedLayout(page)).layout).toEqual(["create_customer"]);
});

test("the picker reports when everything is added", async ({ page }) => {
  await openDashboard(page, [
    "revenue_30d", "orders_count", "customers_count", "top_products", "recent_orders", "create_product",
    "edit_product", "create_collection", "edit_collection", "create_customer", "create_order",
  ]);
  await page.getByRole("button", { name: "+ Add widget" }).click();

  await expect(page.getByText("All widgets added")).toBeVisible();
  await expect(page.locator(".group")).toHaveCount(11);
});

const DRAGS: [string, string[], string, string, string[]][] = [
  ["metrics", ["revenue_30d", "orders_count", "top_products"], "Revenue (30d)", "Orders", ["orders_count", "revenue_30d", "top_products"]],
  ["lists", ["orders_count", "top_products", "recent_orders"], "Top products", "Recent orders", ["orders_count", "recent_orders", "top_products"]],
  ["actions", ["create_product", "create_customer"], "Create product", "Create customer", ["create_customer", "create_product"]],
];

for (const [section, keys, from, to, expected] of DRAGS) {
  test(`${section} can be reordered by dragging`, async ({ page }) => {
    await openDashboard(page, keys);
    const handle = (title: string) =>
      page.locator("div.relative").filter({ has: card(page, title) }).getByRole("button", { name: "Drag to reorder" }).last();
    const start = (await handle(from).boundingBox())!;
    const end = (await handle(to).boundingBox())!;

    await page.mouse.move(start.x + 10, start.y + 10);
    await page.mouse.down();
    await page.mouse.move(end.x + 10, end.y + 10, { steps: 15 });
    await page.mouse.up();

    await expect.poll(async () => (await savedLayout(page)).layout).toEqual(expected);
    await page.reload();
    await expect(page.locator(".group").first()).toBeVisible();
    expect((await savedLayout(page)).layout).toEqual(expected);
  });
}

test("the theme can be toggled and survives a reload", async ({ page }) => {
  await openDashboard(page, []);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.getByRole("button", { name: "Switch to dark theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Switch to light theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the system theme applies when none is saved", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openDashboard(page, []);

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("reset asks first, then clears demo data and refreshes widgets", async ({ page, api, shopify }) => {
  await api.post("/api/widgets/create_customer/create", { data: { firstName: "A", lastName: "B", email: "a@b.c" } });
  await openDashboard(page, ["customers_count"]);
  await expect(card(page, "Customers")).toContainText("2");

  const cancelled = answerDialog(page, false);
  await page.getByRole("button", { name: "Reset demo data" }).click();
  expect(await cancelled).toContain("This deletes every demo product/order");
  expect((await shopify.state()).customers).toHaveLength(2);

  const accepted = answerDialog(page, true);
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await accepted;
  await expect(page.getByRole("button", { name: "Reset ✓" })).toBeVisible();
  await expect(card(page, "Customers")).toContainText("1");
  await expect(page.getByRole("button", { name: "Reset demo data" })).toBeVisible({ timeout: 8000 });
});

test("reset shows cleanup errors", async ({ page, db, shopify }) => {
  await db.demoActivityLog.create({ data: { action: "product_create", shopifyGid: "gid://shopify/Product/1" } });
  await shopify.fail("DeleteProduct", "user-error");
  await openDashboard(page, []);

  const accepted = answerDialog(page, true);
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await accepted;

  await expect(page.getByRole("button", { name: "Failed" })).toBeVisible();
  await expect(page.getByText("Failed to delete gid://shopify/Product/1")).toBeVisible();
});

import type { Locator } from "@playwright/test";
import { expect, test } from "../support/fixtures";
import { answerDialog, card, openDashboard } from "../support/dashboard";

const addSelect = (form: Locator) =>
  form.getByRole("combobox").filter({ has: form.page().getByRole("option", { name: "Select a product to add…" }) });

test.beforeEach(async ({ user }) => {
  expect(user.id).toBeTruthy();
});

test("create product adds it to the product dropdowns", async ({ page }) => {
  await openDashboard(page, ["create_product", "edit_product"]);
  const form = card(page, "Create product");
  await form.getByPlaceholder("Product title").fill("Scarf");
  await form.getByPlaceholder("Price").fill("30");
  await form.getByPlaceholder("Stock").fill("7");
  await form.getByRole("button", { name: "Create" }).click();

  await expect(form.getByRole("button", { name: "Created ✓" })).toBeVisible();
  await expect(form.getByPlaceholder("Product title")).toHaveValue("");
  await expect(card(page, "Edit product").getByRole("option", { name: "Scarf" })).toBeAttached();
  await expect(form.getByRole("button", { name: "Create", exact: true })).toBeVisible();
});

test("create product keeps its values and shows errors", async ({ page }) => {
  await openDashboard(page, ["create_product"]);
  const form = card(page, "Create product");
  await form.getByPlaceholder("Product title").fill("Scarf");
  await form.getByPlaceholder("Price").fill("30");
  await form.getByPlaceholder("Stock").fill("-1");
  await form.getByRole("button", { name: "Create" }).click();

  await expect(form.getByText("Stock must be a non-negative whole number")).toBeVisible();
  await expect(form.getByPlaceholder("Product title")).toHaveValue("Scarf");
});

test("create collection adds it to the collection dropdown", async ({ page }) => {
  await openDashboard(page, ["create_collection", "edit_collection"]);
  const form = card(page, "Create collection");
  await form.getByPlaceholder("Collection title").fill("Winter");
  await form.getByRole("button", { name: "Create" }).click();

  await expect(card(page, "Edit collection").getByRole("option", { name: "Winter" })).toBeAttached();
});

test("create customer updates the count and the order form", async ({ page }) => {
  await openDashboard(page, ["customers_count", "create_customer", "create_order"]);
  await expect(card(page, "Customers")).toContainText("1");
  const form = card(page, "Create customer");
  await form.getByPlaceholder("First name").fill("Alan");
  await form.getByPlaceholder("Last name").fill("Turing");
  await form.getByPlaceholder("Email").fill("alan@example.com");
  await form.getByRole("button", { name: "Create" }).click();

  await expect(card(page, "Customers")).toContainText("2");
  await expect(card(page, "Create order").getByRole("option", { name: "Alan Turing — alan@example.com" })).toBeAttached();
});

test("create order submits the selection", async ({ page, shopify }) => {
  await openDashboard(page, ["create_order"]);
  const form = card(page, "Create order");
  await expect(form.getByRole("option", { name: "Canvas tote — $20.00 (10 in stock)" })).toBeAttached();
  await form.getByRole("combobox").first().selectOption({ label: "Ada Lovelace — ada@example.com" });
  await form.getByRole("combobox").last().selectOption("gid://shopify/ProductVariant/2");
  await form.getByPlaceholder("Quantity").fill("3");
  await form.getByRole("button", { name: "Create" }).click();

  await expect(form.getByRole("button", { name: "Created ✓" })).toBeVisible();
  await expect(form.getByPlaceholder("Quantity")).toHaveValue("1");
  expect((await shopify.state()).draftOrders[0].input).toEqual({
    purchasingEntity: { customerId: "gid://shopify/Customer/1" },
    lineItems: [{ variantId: "gid://shopify/ProductVariant/2", quantity: 3 }],
  });
});

test("create order allows guest drafts when customers fail to load", async ({ page, shopify }) => {
  await shopify.fail("ListCustomers", "unauthorized");
  await openDashboard(page, ["create_order"]);

  await expect(card(page, "Create order")).toContainText(
    "Shopify connection needs to be reauthorized. Guest drafts are still available.",
    { timeout: 15_000 }
  );
});

test("edit product prefills, saves, and deletes", async ({ page, shopify }) => {
  await openDashboard(page, ["edit_product"]);
  const form = card(page, "Edit product");
  await form.getByRole("combobox").selectOption({ label: "Canvas tote" });
  await expect(form.getByPlaceholder("Price")).toHaveValue("20.00");
  await expect(form.getByPlaceholder("Stock")).toHaveValue("10");

  await form.getByPlaceholder("Title").fill("Big tote");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByRole("button", { name: "Saved ✓" })).toBeVisible();
  await expect(form.getByRole("option", { name: "Big tote" })).toBeAttached();

  const cancelled = answerDialog(page, false);
  await form.getByRole("button", { name: "Delete" }).click();
  expect(await cancelled).toBe('Delete "Big tote" permanently?');
  expect((await shopify.state()).products).toHaveLength(2);

  const accepted = answerDialog(page, true);
  await form.getByRole("button", { name: "Delete" }).click();
  await accepted;
  await expect(form.getByRole("option", { name: "Big tote" })).toHaveCount(0);
  await expect(form.getByPlaceholder("Title")).toHaveCount(0);
});

test("edit product shows save errors and clears them on reselect", async ({ page, shopify }) => {
  await shopify.fail("UpdateProduct", "user-error");
  await openDashboard(page, ["edit_product"]);
  const form = card(page, "Edit product");
  await form.getByRole("combobox").selectOption({ label: "Canvas tote" });
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form.getByText("Update product: First problem, Second problem")).toBeVisible();

  await form.getByRole("combobox").selectOption({ label: "Ceramic mug" });
  await expect(form.getByText("First problem")).toHaveCount(0);
});

test("edit collection renames and deletes", async ({ page }) => {
  await openDashboard(page, ["edit_collection"]);
  const form = card(page, "Edit collection");
  await form.getByRole("combobox").selectOption({ label: "Summer" });
  await form.getByPlaceholder("Collection title").fill(" ");
  await expect(form.getByRole("button", { name: "Save title" })).toBeDisabled();

  await form.getByPlaceholder("Collection title").fill("Spring");
  await form.getByRole("button", { name: "Save title" }).click();
  await expect(form.getByRole("button", { name: "Saved ✓" })).toBeVisible();
  await expect(form.getByRole("option", { name: "Spring" })).toBeAttached();

  const accepted = answerDialog(page, true);
  await form.getByRole("button", { name: "Delete" }).click();
  expect(await accepted).toBe('Delete "Spring" permanently?');
  await expect(form.getByText("No collections available.")).toBeVisible();
});

test("edit collection adds and removes members", async ({ page, shopify }) => {
  await openDashboard(page, ["edit_collection"]);
  const form = card(page, "Edit collection");
  await form.getByRole("combobox").first().selectOption({ label: "Summer" });
  await expect(form.locator("span", { hasText: "Canvas tote" })).toBeVisible();
  await expect(form.getByRole("button", { name: "Add" })).toBeDisabled();

  await addSelect(form).selectOption({ label: "Ceramic mug" });
  await form.getByRole("button", { name: "Add" }).click();
  await expect(form.locator("span", { hasText: "Ceramic mug" })).toBeVisible();
  await expect(form.getByText("All available products are already included.")).toBeVisible();
  await expect(form.getByText("Updated ✓")).toBeVisible();

  const reads = (await shopify.calls("CollectionProducts")).length;
  await form.getByRole("button", { name: "Remove", exact: true }).first().click();
  await expect(form.locator("span", { hasText: "Canvas tote" })).toHaveCount(0);
  await expect.poll(async () => (await shopify.calls("CollectionProducts")).length).toBe(reads + 1);
});

test("edit collection shows membership errors separately", async ({ page, shopify }) => {
  await shopify.fail("AddProductsToCollection", "user-error");
  await openDashboard(page, ["edit_collection"]);
  const form = card(page, "Edit collection");
  await form.getByRole("combobox").first().selectOption({ label: "Summer" });
  await addSelect(form).selectOption({ label: "Ceramic mug" });
  await form.getByRole("button", { name: "Add" }).click();

  await expect(form.getByText("First problem, Second problem")).toBeVisible();
  await expect(form.getByRole("button", { name: "Save title" })).toBeEnabled();
});

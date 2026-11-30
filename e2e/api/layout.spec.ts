import { expect, test } from "../support/fixtures";
import { expectJson } from "../support/expectations";

const URL = "/api/layout";

test("starts empty and uninitialized", async ({ api }) => {
  await expectJson(await api.get(URL), 200, { layout: [], configs: {}, initialized: false });
});

test("saves order, removes duplicates and missing widgets, and fills default configs", async ({ api }) => {
  await api.post(URL, { data: { widgetKeys: ["orders_count", "top_products", "create_order"] } });
  const response = await api.post(URL, { data: { widgetKeys: ["top_products", "revenue_30d", "top_products"] } });

  await expectJson(response, 200, { saved: true });
  await expectJson(await api.get(URL), 200, {
    layout: ["top_products", "revenue_30d"],
    configs: { top_products: { limit: 5 }, revenue_30d: { days: 30 } },
    initialized: true,
  });
});

test("an empty layout stays initialized", async ({ api }) => {
  await api.post(URL, { data: { widgetKeys: ["orders_count"] } });
  await api.post(URL, { data: { widgetKeys: [] } });

  await expectJson(await api.get(URL), 200, { layout: [], configs: {}, initialized: true });
});

test("rejects invalid layouts", async ({ api }) => {
  const notArray = { error: "widgetKeys must be an array" };
  const unknown = { error: "Layout contains an unknown widget key" };

  await expectJson(await api.post(URL, { data: {} }), 400, notArray);
  await expectJson(await api.post(URL), 400, notArray);
  await expectJson(await api.post(URL, { data: { widgetKeys: ["nope"] } }), 400, unknown);
  await expectJson(await api.post(URL, { data: { widgetKeys: [1] } }), 400, unknown);
  expect((await api.post(URL, { headers: { "Content-Type": "application/json" }, data: "null" })).status()).toBe(500);
});

test("saves and normalizes widget settings, and reordering keeps them", async ({ api }) => {
  await api.post(URL, { data: { widgetKeys: ["revenue_30d", "recent_orders"] } });

  await expectJson(await api.patch(URL, { data: { widgetKey: "revenue_30d", config: { days: "90", x: 1 } } }), 200, {
    saved: true,
    config: { days: 90 },
  });
  await expectJson(await api.patch(URL, { data: { widgetKey: "recent_orders", config: { limit: 999 } } }), 200, {
    saved: true,
    config: { limit: 5 },
  });

  await api.post(URL, { data: { widgetKeys: ["recent_orders", "revenue_30d"] } });
  expect((await (await api.get(URL)).json()).configs.revenue_30d).toEqual({ days: 90 });
});

test("rejects settings that cannot be saved", async ({ api }) => {
  const unsupported = { error: "Widget does not support configuration" };

  await expectJson(await api.patch(URL, { data: { widgetKey: "orders_count", config: {} } }), 400, unsupported);
  await expectJson(await api.patch(URL, { data: { widgetKey: 5 } }), 400, unsupported);
  await expectJson(await api.patch(URL), 400, unsupported);
  await expectJson(await api.patch(URL, { data: { widgetKey: "revenue_30d" } }), 404, {
    error: "Widget is not in this dashboard",
  });
});

test("layouts are private to each user", async ({ api, db, user }) => {
  await api.post(URL, { data: { widgetKeys: ["orders_count"] } });
  const rows = await db.userWidget.findMany({ where: { userId: user.id } });

  expect(rows.map((row) => row.widgetKey)).toEqual(["orders_count"]);
  expect(await db.userWidget.count({ where: { NOT: { userId: user.id }, createdAt: { gte: rows[0].createdAt } } })).toBe(0);
});

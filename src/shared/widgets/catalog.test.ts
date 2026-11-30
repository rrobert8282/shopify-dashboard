import { describe, expect, it } from "vitest";
import { getActionFields } from "./action-fields";
import { WIDGET_CATALOG, getWidgetDefinition } from "./catalog";

describe("widget catalog", () => {
  it("has unique keys", () => {
    const keys = WIDGET_CATALOG.map((widget) => widget.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("finds widgets by key", () => {
    expect(getWidgetDefinition("orders_count")?.title).toBe("Orders");
    expect(getWidgetDefinition("nope")).toBeUndefined();
  });

  it("describes fields for every create action and nothing else", () => {
    const withFields = WIDGET_CATALOG.filter((widget) => getActionFields(widget.key)).map((widget) => widget.key);

    expect(withFields).toEqual(["create_product", "create_collection", "create_customer", "create_order"]);
    expect(getActionFields("constructor")).toBeUndefined();
  });
});

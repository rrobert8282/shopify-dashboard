import { describe, it, expect } from "vitest";
import { transformTopProducts } from "./top-products";

interface FakeLineItem {
  quantity: number;
  product: {
    id: string;
    title: string;
  } | null;
}

function makeRawResponse(orders: FakeLineItem[][]) {
  return {
    orders: {
      nodes: orders.map((lineItems) => ({
        lineItems: {
          nodes: lineItems,
          pageInfo: {
            hasNextPage: false,
          },
        },
      })),
      pageInfo: {
        hasNextPage: false,
      },
    },
  };
}

describe("transformTopProducts", () => {
  it("maps a product line item to a list row", () => {
    const raw = makeRawResponse([
      [
        {
          quantity: 3,
          product: {
            id: "gid://shopify/Product/1",
            title: "Canvas tote bag",
          },
        },
      ],
    ]);

    const result = transformTopProducts(raw);

    expect(result).toEqual({
      type: "list",
      rows: [
        {
          label: "Canvas tote bag",
          value: "3 sold",
        },
      ],
    });
  });

  it("returns an empty rows array when there are no products", () => {
    const raw = makeRawResponse([[]]);
    const result = transformTopProducts(raw);

    expect(result).toEqual({
      type: "list",
      rows: [],
    });
  });

  it("aggregates quantities for the same product across multiple orders", () => {
    const raw = makeRawResponse([
      [
        {
          quantity: 2,
          product: {
            id: "gid://shopify/Product/1",
            title: "Canvas tote bag",
          },
        },
        {
          quantity: 4,
          product: {
            id: "gid://shopify/Product/2",
            title: "Ceramic mug",
          },
        },
      ],
      [
        {
          quantity: 3,
          product: {
            id: "gid://shopify/Product/1",
            title: "Canvas tote bag",
          },
        },
      ],
    ]);

    const result = transformTopProducts(raw);

    expect(result).toEqual({
      type: "list",
      rows: [
        {
          label: "Canvas tote bag",
          value: "5 sold",
        },
        {
          label: "Ceramic mug",
          value: "4 sold",
        },
      ],
    });
  });

  it("skips line items whose product no longer exists", () => {
    const raw = makeRawResponse([
      [
        {
          quantity: 8,
          product: null,
        },
        {
          quantity: 2,
          product: {
            id: "gid://shopify/Product/1",
            title: "Linen apron",
          },
        },
      ],
    ]);

    const result = transformTopProducts(raw);

    expect(result).toEqual({
      type: "list",
      rows: [
        {
          label: "Linen apron",
          value: "2 sold",
        },
      ],
    });
  });

  it("sorts by quantity, breaks ties by title, and respects the configured limit", () => {
    const raw = makeRawResponse([
      [
        {
          quantity: 4,
          product: {
            id: "gid://shopify/Product/1",
            title: "Zebra mug",
          },
        },
        {
          quantity: 4,
          product: {
            id: "gid://shopify/Product/2",
            title: "Apron",
          },
        },
        {
          quantity: 3,
          product: {
            id: "gid://shopify/Product/3",
            title: "Canvas bag",
          },
        },
        {
          quantity: 2,
          product: {
            id: "gid://shopify/Product/4",
            title: "Notebook",
          },
        },
      ],
    ]);

    const result = transformTopProducts(raw, { limit: 3 });

    expect(result).toEqual({
      type: "list",
      rows: [
        {
          label: "Apron",
          value: "4 sold",
        },
        {
          label: "Zebra mug",
          value: "4 sold",
        },
        {
          label: "Canvas bag",
          value: "3 sold",
        },
      ],
    });
  });
});
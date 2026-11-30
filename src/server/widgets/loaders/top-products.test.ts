import { beforeEach, describe, expect, it, vi } from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { ShopifyUnknownError } from "@/server/shopify/errors";
import {
    loadTopProductsWidget,
    MAX_LINE_ITEM_PAGES_PER_ORDER,
    MAX_TOP_PRODUCT_ORDER_PAGES,
} from "./top-products";

vi.mock("@/server/shopify/client", () => ({
    shopifyGraphQL: vi.fn(),
}));

const mockedShopifyGraphQL = vi.mocked(shopifyGraphQL);

interface FakeLineItem {
    quantity: number;
    product: {
        id: string;
        title: string;
    } | null;
}

function makeOrder(
    id: string,
    lineItems: FakeLineItem[],
    hasNextPage = false,
    endCursor: string | null = null
) {
    return {
        id,
        lineItems: {
            nodes: lineItems,
            pageInfo: {
                hasNextPage,
                endCursor,
            },
        },
    };
}

function makeOrdersPage(
    orders: ReturnType<typeof makeOrder>[],
    hasNextPage = false,
    endCursor: string | null = null
) {
    return {
        orders: {
            nodes: orders,
            pageInfo: {
                hasNextPage,
                endCursor,
            },
        },
    };
}

function makeLineItemsPage(
    orderId: string,
    lineItems: FakeLineItem[],
    hasNextPage = false,
    endCursor: string | null = null
) {
    return {
        order: {
            id: orderId,
            lineItems: {
                nodes: lineItems,
                pageInfo: {
                    hasNextPage,
                    endCursor,
                },
            },
        },
    };
}

function product(
    id: string,
    title: string,
    quantity: number
): FakeLineItem {
    return {
        quantity,
        product: {
            id,
            title,
        },
    };
}

beforeEach(() => {
    mockedShopifyGraphQL.mockReset();
});

describe("loadTopProductsWidget", () => {
    it("returns ranked products from one orders page", async () => {
        mockedShopifyGraphQL.mockResolvedValue(
            makeOrdersPage([
                makeOrder("order-1", [
                    product("product-1", "Canvas bag", 2),
                    product("product-2", "Mug", 5),
                ]),
            ])
        );

        await expect(
            loadTopProductsWidget({ limit: 5 })
        ).resolves.toEqual({
            type: "list",
            rows: [
                { label: "Mug", value: "5 sold" },
                { label: "Canvas bag", value: "2 sold" },
            ],
        });
    });

    it("returns an empty list when there are no orders", async () => {
        mockedShopifyGraphQL.mockResolvedValue(
            makeOrdersPage([])
        );

        await expect(
            loadTopProductsWidget({ limit: 5 })
        ).resolves.toEqual({
            type: "list",
            rows: [],
        });
    });

    it("aggregates products across multiple orders pages", async () => {
        mockedShopifyGraphQL
            .mockResolvedValueOnce(
                makeOrdersPage(
                    [
                        makeOrder("order-1", [
                            product("product-1", "Canvas bag", 2),
                        ]),
                    ],
                    true,
                    "orders-cursor-1"
                )
            )
            .mockResolvedValueOnce(
                makeOrdersPage([
                    makeOrder("order-2", [
                        product("product-1", "Canvas bag", 3),
                        product("product-2", "Mug", 4),
                    ]),
                ])
            );

        await expect(
            loadTopProductsWidget({ limit: 5 })
        ).resolves.toEqual({
            type: "list",
            rows: [
                { label: "Canvas bag", value: "5 sold" },
                { label: "Mug", value: "4 sold" },
            ],
        });

        expect(mockedShopifyGraphQL).toHaveBeenNthCalledWith(
            2,
            expect.any(String),
            { after: "orders-cursor-1" }
        );
    });

    it("aggregates additional line-item pages for an order", async () => {
        mockedShopifyGraphQL
            .mockResolvedValueOnce(
                makeOrdersPage([
                    makeOrder(
                        "order-1",
                        [product("product-1", "Canvas bag", 2)],
                        true,
                        "items-cursor-1"
                    ),
                ])
            )
            .mockResolvedValueOnce(
                makeLineItemsPage("order-1", [
                    product("product-1", "Canvas bag", 3),
                    product("product-2", "Mug", 4),
                ])
            );

        await expect(
            loadTopProductsWidget({ limit: 5 })
        ).resolves.toEqual({
            type: "list",
            rows: [
                { label: "Canvas bag", value: "5 sold" },
                { label: "Mug", value: "4 sold" },
            ],
        });

        expect(mockedShopifyGraphQL).toHaveBeenNthCalledWith(
            2,
            expect.any(String),
            {
                orderId: "order-1",
                after: "items-cursor-1",
            }
        );
    });

    it("skips deleted products and applies the configured limit", async () => {
        mockedShopifyGraphQL.mockResolvedValue(
            makeOrdersPage([
                makeOrder("order-1", [
                    { quantity: 20, product: null },
                    product("product-1", "Zebra mug", 4),
                    product("product-2", "Apron", 4),
                    product("product-3", "Canvas bag", 3),
                    product("product-4", "Notebook", 2),
                ]),
            ])
        );

        await expect(
            loadTopProductsWidget({ limit: 3 })
        ).resolves.toEqual({
            type: "list",
            rows: [
                { label: "Apron", value: "4 sold" },
                { label: "Zebra mug", value: "4 sold" },
                { label: "Canvas bag", value: "3 sold" },
            ],
        });
    });
    
    it("rejects an orders page without its next cursor", async () => {
        mockedShopifyGraphQL.mockResolvedValue(
            makeOrdersPage([], true, null)
        );

        await expect(
            loadTopProductsWidget({ limit: 5 })
        ).rejects.toBeInstanceOf(ShopifyUnknownError);
    });

    it("rejects a line-items page without its next cursor", async () => {
        mockedShopifyGraphQL.mockResolvedValue(
            makeOrdersPage([
                makeOrder("order-1", [], true, null),
            ])
        );

        await expect(
            loadTopProductsWidget({ limit: 5 })
        ).rejects.toBeInstanceOf(ShopifyUnknownError);
    });

    it("enforces the orders-page safety limit", async () => {
        mockedShopifyGraphQL.mockResolvedValue(
            makeOrdersPage([], true, "same-cursor")
        );

        await expect(
            loadTopProductsWidget(
                { limit: 5 },
                { maxOrderPages: 2 }
            )
        ).rejects.toBeInstanceOf(ShopifyUnknownError);

        expect(mockedShopifyGraphQL).toHaveBeenCalledTimes(2);
    });

    it("enforces the per-order line-items safety limit", async () => {
        mockedShopifyGraphQL
            .mockResolvedValueOnce(
                makeOrdersPage([
                    makeOrder(
                        "order-1",
                        [],
                        true,
                        "items-cursor-1"
                    ),
                ])
            )
            .mockResolvedValueOnce(
                makeLineItemsPage(
                    "order-1",
                    [],
                    true,
                    "items-cursor-2"
                )
            );

        await expect(
            loadTopProductsWidget(
                { limit: 5 },
                { maxLineItemPagesPerOrder: 2 }
            )
        ).rejects.toBeInstanceOf(ShopifyUnknownError);

        expect(mockedShopifyGraphQL).toHaveBeenCalledTimes(2);
    });

    it("exports the production safety limits", () => {
        expect(MAX_TOP_PRODUCT_ORDER_PAGES).toBe(100);
        expect(MAX_LINE_ITEM_PAGES_PER_ORDER).toBe(100);
    });
});
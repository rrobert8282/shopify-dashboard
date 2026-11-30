import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { shopifyGraphQL } from "@/server/shopify/client";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { CREATE_COLLECTION_MUTATION } from "@/server/shopify/mutations/create-collection";
import { createCollectionFull } from "./collections";

vi.mock("@/server/shopify/client", () => ({
  shopifyGraphQL: vi.fn(),
}));

vi.mock("@/server/shopify/publish", () => ({
  publishToOnlineStore: vi.fn(),
}));

const mockedShopifyGraphQL =
  shopifyGraphQL as unknown as ReturnType<typeof vi.fn>;

const mockedPublishToOnlineStore =
  publishToOnlineStore as unknown as ReturnType<typeof vi.fn>;

const COLLECTION_ID = "gid://shopify/Collection/1";

function makeCreateResponse(
  overrides: {
    collection?: {
      id: string;
      title: string;
    } | null;
    userErrors?: {
      field: string[];
      message: string;
    }[];
  } = {}
) {
  return {
    collectionCreate: {
      collection:
        overrides.collection === undefined
          ? {
              id: COLLECTION_ID,
              title: "Test collection",
            }
          : overrides.collection,
      userErrors: overrides.userErrors ?? [],
    },
  };
}

beforeEach(() => {
  mockedShopifyGraphQL.mockReset();
  mockedPublishToOnlineStore.mockReset();
});

describe("createCollectionFull", () => {
  it("creates, publishes, and returns the collection id", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makeCreateResponse()
    );
    mockedPublishToOnlineStore.mockResolvedValue(undefined);

    const result = await createCollectionFull({
      title: "Test collection",
    });

    expect(result).toBe(COLLECTION_ID);

    expect(mockedShopifyGraphQL).toHaveBeenCalledWith(
      CREATE_COLLECTION_MUTATION,
      {
        input: {
          title: "Test collection",
        },
      }
    );

    expect(
      mockedPublishToOnlineStore
    ).toHaveBeenCalledWith(COLLECTION_ID);
  });

  it("does not publish when collection creation returns user errors", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makeCreateResponse({
        collection: null,
        userErrors: [
          {
            field: ["title"],
            message: "Title is invalid",
          },
        ],
      })
    );

    await expect(
      createCollectionFull({
        title: "Invalid collection",
      })
    ).rejects.toThrow(
      "Create collection: Title is invalid"
    );

    expect(
      mockedPublishToOnlineStore
    ).not.toHaveBeenCalled();
  });

  it("does not publish when Shopify returns no collection", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makeCreateResponse({
        collection: null,
      })
    );

    await expect(
      createCollectionFull({
        title: "Missing collection",
      })
    ).rejects.toThrow(
      "Shopify returned no collection"
    );

    expect(
      mockedPublishToOnlineStore
    ).not.toHaveBeenCalled();
  });

  it("propagates a storefront publishing failure", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makeCreateResponse()
    );
    mockedPublishToOnlineStore.mockRejectedValue(
      new Error("Publish to storefront failed")
    );

    await expect(
      createCollectionFull({
        title: "Test collection",
      })
    ).rejects.toThrow(
      "Publish to storefront failed"
    );
  });
});
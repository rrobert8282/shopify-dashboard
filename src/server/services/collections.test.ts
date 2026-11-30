import {
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { prisma } from "@/server/db";
import { shopifyGraphQL } from "@/server/shopify/client";
import { publishToOnlineStore } from "@/server/shopify/publish";
import { CREATE_COLLECTION_MUTATION } from "@/server/shopify/graphql/collections";
import {
  addProductToCollection,
  createCollection,
  deleteCollection,
  removeProductFromCollection,
  renameCollection,
} from "./collections";

vi.mock("@/server/db", () => ({ prisma: { demoActivityLog: { deleteMany: vi.fn() } } }));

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

describe("createCollection", () => {
  it("creates, publishes, and returns the collection id", async () => {
    mockedShopifyGraphQL.mockResolvedValue(
      makeCreateResponse()
    );
    mockedPublishToOnlineStore.mockResolvedValue(undefined);

    const result = await createCollection({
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
      createCollection({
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
      createCollection({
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
      createCollection({
        title: "Test collection",
      })
    ).rejects.toThrow(
      "Publish to storefront failed"
    );
  });
});

describe("editing collections", () => {
  const respond = (data: object) => vi.mocked(shopifyGraphQL).mockResolvedValue(data);
  const deleteLogs = vi.mocked(prisma.demoActivityLog.deleteMany);
  const userErrors = [{ message: "One" }, { message: "Two" }];

  beforeEach(() => vi.resetAllMocks());

  it("renames without publishing", async () => {
    respond({ collectionUpdate: { collection: { id: "k1" }, userErrors: [] } });

    expect(await renameCollection("k1", "Spring")).toBe("k1");
    expect(vi.mocked(shopifyGraphQL).mock.calls[0][1]).toEqual({ collection: { id: "k1", title: "Spring" } });
    expect(publishToOnlineStore).not.toHaveBeenCalled();
  });

  it("deletes the collection and its demo log", async () => {
    respond({ collectionDelete: { deletedCollectionId: "k1", userErrors: [] } });
    await deleteCollection("k1");

    expect(deleteLogs).toHaveBeenCalledWith({ where: { shopifyGid: "k1" } });
  });

  it("adds and removes one product", async () => {
    respond({ collectionAddProducts: { collection: { id: "k1" }, userErrors: [] } });
    await addProductToCollection("k1", "p1");

    respond({ collectionRemoveProducts: { job: { id: "j1", done: true }, userErrors: [] } });
    expect(await removeProductFromCollection("k1", "p1")).toEqual({ id: "j1", done: true });

    const variables = vi.mocked(shopifyGraphQL).mock.calls.map((call) => call[1]);
    expect(variables).toEqual(Array(2).fill({ id: "k1", productIds: ["p1"] }));
  });

  it.each([
    ["collectionUpdate", () => renameCollection("k1", "X"), "Shopify returned no collection"],
    ["collectionDelete", () => deleteCollection("k1"), "Shopify returned no deleted collection"],
    ["collectionAddProducts", () => addProductToCollection("k1", "p1"), "Shopify returned no collection"],
    ["collectionRemoveProducts", () => removeProductFromCollection("k1", "p1"), "Shopify returned no removal job"],
  ])("%s reports user errors and empty results", async (field, run, emptyMessage) => {
    respond({ [field]: { userErrors } });
    await expect(run()).rejects.toThrow(/^One, Two$/);

    respond({ [field]: { userErrors: [] } });
    await expect(run()).rejects.toThrow(emptyMessage);
    expect(deleteLogs).not.toHaveBeenCalled();
  });
});

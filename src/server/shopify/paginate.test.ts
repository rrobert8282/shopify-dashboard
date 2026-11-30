import { describe, expect, it, vi } from "vitest";
import { ShopifyUnknownError } from "./errors";
import { paginate, type Page } from "./paginate";

function page(nodes: number[], endCursor: string | null = null, hasNextPage = endCursor !== null): Page<number> {
  return { nodes, pageInfo: { hasNextPage, endCursor } };
}

async function collect(nodes: AsyncGenerator<number>) {
  const result: number[] = [];
  for await (const node of nodes) result.push(node);
  return result;
}

describe("paginate", () => {
  it("follows cursors until the last page", async () => {
    const fetchPage = vi.fn().mockResolvedValueOnce(page([1, 2], "a")).mockResolvedValueOnce(page([3]));

    expect(await collect(paginate("Test", 5, fetchPage))).toEqual([1, 2, 3]);
    expect(fetchPage.mock.calls).toEqual([[null], ["a"]]);
  });

  it("rejects a next page without a cursor", async () => {
    const nodes = paginate("Test", 5, async () => page([1], null, true));
    await expect(collect(nodes)).rejects.toBeInstanceOf(ShopifyUnknownError);
  });

  it("stops at the page limit", async () => {
    const fetchPage = vi.fn(async () => page([1], "again"));

    await expect(collect(paginate("Test", 2, fetchPage))).rejects.toBeInstanceOf(ShopifyUnknownError);
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });
});

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "@/server/auth";
import { HttpError } from "@/server/http/http-error";
import { ShopifyRateLimitError } from "@/server/shopify/errors";
import { loadFromShopify, route, userRoute } from "./routes";

vi.mock("@/server/auth", () => ({ auth: vi.fn() }));

const req = new NextRequest("http://localhost/api/test");

function logInAs(id?: string) {
  vi.mocked(auth as () => Promise<unknown>).mockResolvedValue(id ? { user: { id } } : null);
}

async function result(response: Response) {
  return [response.status, await response.json()];
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("route", () => {
  it("sends results and HttpErrors as JSON", async () => {
    const teapot = { error: "Teapot", code: "T" };

    expect(await result(await route(async () => ({ ok: 1 }))(req, {}))).toEqual([200, { ok: 1 }]);
    expect(await result(await route(async () => { throw new HttpError(404, "Gone"); })(req, {}))).toEqual([404, { error: "Gone" }]);
    expect(await result(await route(async () => { throw new HttpError(418, teapot); })(req, {}))).toEqual([418, teapot]);
  });

  it("leaves unexpected errors to the framework", async () => {
    await expect(route(async () => { throw new TypeError("bug"); })(req, {})).rejects.toThrow("bug");
  });
});

describe("userRoute", () => {
  it("rejects requests without a user before running the handler", async () => {
    logInAs();
    const handler = vi.fn();

    expect(await result(await userRoute(handler)(req, {}))).toEqual([401, { error: "Unauthorized" }]);
    expect(handler).not.toHaveBeenCalled();
  });

  it("passes the user id and context", async () => {
    logInAs("u1");
    const handler = userRoute<{ id: number }>(async ({ userId, context }) => ({ userId, id: context.id }));

    expect(await result(await handler(req, { id: 7 }))).toEqual([200, { userId: "u1", id: 7 }]);
  });
});

describe("loadFromShopify", () => {
  it("returns loaded data", async () => {
    expect(await loadFromShopify("Failed", async () => 1)).toBe(1);
  });

  it("maps Shopify failures", async () => {
    const load = loadFromShopify("Failed", async () => { throw new ShopifyRateLimitError(); });
    await expect(load).rejects.toMatchObject({ status: 429, body: { code: "SHOPIFY_RATE_LIMITED", retryable: true } });
  });

  it("uses the failure message for anything else", async () => {
    const load = loadFromShopify("Failed to load", async () => { throw new Error("secret"); });
    await expect(load).rejects.toMatchObject({ status: 502, body: { error: "Failed to load", code: "SHOPIFY_UNKNOWN" } });
  });
});

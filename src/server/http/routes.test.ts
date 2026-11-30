import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ActionValidationError } from "@/server/action-errors";
import { auth } from "@/server/auth";
import { HttpError } from "@/server/http/http-error";
import { checkRateLimit } from "@/server/rate-limit";
import { ShopifyRateLimitError } from "@/server/shopify/errors";
import { actionRoute, loadFromShopify, route, userRoute } from "./routes";

vi.mock("@/server/auth", () => ({ auth: vi.fn() }));
vi.mock("@/server/rate-limit", () => ({ checkRateLimit: vi.fn() }));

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

describe("actionRoute", () => {
  const post = (body?: string) => new NextRequest("http://localhost/api/test", { method: "POST", body });
  const failWith = (error: unknown) => actionRoute(() => null, async () => { throw error; })(post(), {});

  beforeEach(() => {
    logInAs("u1");
    vi.mocked(checkRateLimit).mockResolvedValue(true);
  });

  it("parses the body and runs with the user", async () => {
    const handler = actionRoute(({ n }) => n + 1, async (n: number, userId) => ({ n, userId }));

    expect(await result(await handler(post('{"n":1}'), {}))).toEqual([200, { n: 2, userId: "u1" }]);
    expect(checkRateLimit).toHaveBeenCalledWith("u1", "action");
  });

  it("treats a malformed body as empty", async () => {
    const handler = actionRoute((body) => body, async (body: object) => ({ body }));
    expect(await result(await handler(post("{"), {}))).toEqual([200, { body: {} }]);
  });

  it("checks the rate limit before parsing", async () => {
    vi.mocked(checkRateLimit).mockResolvedValue(false);
    const parse = vi.fn();
    const response = await actionRoute(parse, async () => ({}))(post(), {});

    expect(response.status).toBe(429);
    expect(parse).not.toHaveBeenCalled();
  });

  it("reports parse rejections but not parse bugs", async () => {
    const rejecting = actionRoute(() => { throw new HttpError(400, "Missing"); }, async () => ({}));
    const broken = actionRoute(() => { throw new TypeError("bug"); }, async () => ({}));

    expect(await result(await rejecting(post(), {}))).toEqual([400, { error: "Missing" }]);
    await expect(broken(post(), {})).rejects.toThrow("bug");
  });

  it.each([
    [new HttpError(404, "Gone"), 404, { error: "Gone" }],
    [new ActionValidationError("Bad"), 400, { error: "Bad", code: "ACTION_VALIDATION", retryable: false }],
    [new ShopifyRateLimitError(), 429, { error: "Shopify is busy. Try again shortly.", code: "SHOPIFY_RATE_LIMITED", retryable: true }],
    [new Error("Boom"), 502, { error: "Boom", code: "ACTION_FAILED", retryable: false }],
    ["text", 502, { error: "Failed to complete action", code: "ACTION_FAILED", retryable: false }],
  ])("reports a run failure: %s", async (error, status, body) => {
    expect(await result(await failWith(error))).toEqual([status, body]);
  });
});

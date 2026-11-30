import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "./request";

const mockedFetch = vi.fn<typeof fetch>();
const failureMessage = "Failed to load";

beforeEach(() => {
  mockedFetch.mockReset();
  vi.stubGlobal("fetch", mockedFetch);
});

afterEach(() => vi.unstubAllGlobals());

describe("apiRequest", () => {
  it("returns JSON from a plain GET", async () => {
    mockedFetch.mockResolvedValue(Response.json({ ok: true }));

    expect(await apiRequest("/api/x", { failureMessage })).toEqual({ ok: true });
    expect(mockedFetch).toHaveBeenCalledWith("/api/x", { method: "GET" });
  });

  it("sends a JSON body", async () => {
    mockedFetch.mockResolvedValue(Response.json({}));
    await apiRequest("/api/x", { method: "PATCH", body: { a: 1 }, failureMessage });

    expect(mockedFetch).toHaveBeenCalledWith("/api/x", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: '{"a":1}',
    });
  });

  it("throws the server's error", async () => {
    const body = { error: "Busy", code: "SHOPIFY_RATE_LIMITED", retryable: true };
    mockedFetch.mockResolvedValue(Response.json(body, { status: 429 }));

    await expect(apiRequest("/api/x", { failureMessage })).rejects.toMatchObject({
      message: "Busy",
      status: 429,
      code: "SHOPIFY_RATE_LIMITED",
      retryable: true,
    });
  });

  it("falls back when the failure is not JSON", async () => {
    mockedFetch.mockResolvedValue(new Response("<html>", { status: 500 }));

    await expect(apiRequest("/api/x", { failureMessage })).rejects.toMatchObject({
      message: failureMessage,
      status: 500,
      code: "SHOPIFY_UNKNOWN",
      retryable: false,
    });
  });
});

import { describe, it, expect } from "vitest";
import { transformOrdersCount } from "./orders-count";

function makeRawResponse(count: number) {
  return {
    ordersCount: {
      count,
    },
  };
}

describe("transformOrdersCount", () => {
  it("maps the order count to metric widget data", () => {
    const raw = makeRawResponse(312);
    const result = transformOrdersCount(raw);

    expect(result).toEqual({
      type: "metric",
      value: "312",
    });
  });

  it("returns a zero-valued metric when there are no orders", () => {
    const raw = makeRawResponse(0);
    const result = transformOrdersCount(raw);

    expect(result).toEqual({
      type: "metric",
      value: "0",
    });
  });

  it("converts the numeric count to a string", () => {
    const raw = makeRawResponse(1250);
    const result = transformOrdersCount(raw);

    expect(result.type).toBe("metric");
    if (result.type === "metric") {
      expect(result.value).toBe("1250");
      expect(typeof result.value).toBe("string");
    }
  });
});
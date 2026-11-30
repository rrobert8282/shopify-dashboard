import { describe, it, expect } from "vitest";
import { transformCustomersCount } from "./customers-count";

function makeRawResponse(count: number) {
  return {
    customersCount: {
      count,
    },
  };
}

describe("transformCustomersCount", () => {
  it("maps the customer count to metric widget data", () => {
    const raw = makeRawResponse(204);
    const result = transformCustomersCount(raw);

    expect(result).toEqual({
      type: "metric",
      value: "204",
    });
  });

  it("returns a zero-valued metric when there are no customers", () => {
    const raw = makeRawResponse(0);
    const result = transformCustomersCount(raw);

    expect(result).toEqual({
      type: "metric",
      value: "0",
    });
  });

  it("converts the numeric count to a string", () => {
    const raw = makeRawResponse(1500);
    const result = transformCustomersCount(raw);

    expect(result.type).toBe("metric");
    if (result.type === "metric") {
      expect(result.value).toBe("1500");
      expect(typeof result.value).toBe("string");
    }
  });
});
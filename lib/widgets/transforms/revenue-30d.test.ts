import { describe, it, expect } from "vitest";
import { transformRevenue30d } from "./revenue-30d";

function makeRawResponse(amounts: string[]) {
  return {
    orders: {
      nodes: amounts.map((amount) => ({
        totalPriceSet: {
          shopMoney: {
            amount,
          },
        },
      })),
      pageInfo: {
        hasNextPage: false,
      },
    },
  };
}

describe("transformRevenue30d", () => {
  it("maps a single order amount to a currency metric", () => {
    const raw = makeRawResponse(["84.85"]);
    const result = transformRevenue30d(raw);

    expect(result).toEqual({
      type: "metric",
      value: "$84.85",
    });
  });

  it("returns zero revenue when there are no orders", () => {
    const raw = makeRawResponse([]);
    const result = transformRevenue30d(raw);

    expect(result).toEqual({
      type: "metric",
      value: "$0.00",
    });
  });

  it("sums revenue across multiple orders", () => {
    const raw = makeRawResponse(["10.25", "20.50", "4.25"]);
    const result = transformRevenue30d(raw);

    expect(result).toEqual({
      type: "metric",
      value: "$35.00",
    });
  });

  it("formats the total to exactly two decimal places", () => {
    expect(transformRevenue30d(makeRawResponse(["9.5"]))).toEqual({
      type: "metric",
      value: "$9.50",
    });

    expect(transformRevenue30d(makeRawResponse(["12.999"]))).toEqual({
      type: "metric",
      value: "$13.00",
    });
  });
});
import { expect, it } from "vitest";
import { assertNoUserErrors } from "./user-errors";

const ERRORS = [{ message: "One" }, { message: "Two" }];

it("accepts an empty list", () => {
  expect(() => assertNoUserErrors([])).not.toThrow();
});

it("joins messages", () => {
  expect(() => assertNoUserErrors(ERRORS)).toThrow(/^One, Two$/);
});

it("prefixes the failed step", () => {
  expect(() => assertNoUserErrors(ERRORS, "Set price")).toThrow(/^Set price: One, Two$/);
});

import { describe, expect, it } from "vite-plus/test";
import {
  addDecimals,
  compareDecimals,
  decimalToString,
  floorToStep,
  multiplyDecimal,
  parseDecimal,
} from "./decimal";

function decimal(text: string) {
  return parseDecimal(text)!;
}

describe("decimal", () => {
  it.each([
    ["1234.5", "1234.5"],
    ["-0.50", "-0.5"],
    ["007", "7"],
    [".5", "0.5"],
    ["5.", "5"],
    ["-0", "0"],
    ["1e3", "1000"],
    ["1.5e-7", "0.00000015"],
    ["12345678901234567890.12", "12345678901234567890.12"],
  ])("reads %s as %s", (text, expected) => {
    expect(decimalToString(decimal(text))).toBe(expected);
  });

  it.each(["", " ", ".", "-", "abc", "1,5", "1.2.3", "Infinity", "1e999"])("rejects %j", (text) => {
    expect(parseDecimal(text)).toBeUndefined();
  });

  it("adds and multiplies without binary rounding", () => {
    expect(decimalToString(addDecimals(decimal("0.1"), decimal("0.2")))).toBe("0.3");
    expect(decimalToString(multiplyDecimal(decimal("0.1"), 3))).toBe("0.3");
  });

  it("compares decimals of different scales", () => {
    expect(compareDecimals(decimal("1.50"), decimal("1.5"))).toBe(0);
    expect(compareDecimals(decimal("-2"), decimal("1.5"))).toBe(-1);
    expect(compareDecimals(decimal("10"), decimal("9.99"))).toBe(1);
  });

  it("floors to a step counted from a base", () => {
    const floor = (value: string, step: string, base: string) =>
      decimalToString(floorToStep(decimal(value), decimal(step), decimal(base)));
    expect(floor("0.3", "0.1", "0")).toBe("0.3");
    expect(floor("7", "5", "1")).toBe("6");
    expect(floor("-1.5", "1", "0")).toBe("-2");
  });
});

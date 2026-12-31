import { describe, expect, it } from "vite-plus/test";
import { parseDecimal } from "./decimal";
import { formatEditableNumber } from "./format-editable-number";

function format(locale: string, value: string) {
  return formatEditableNumber(locale, parseDecimal(value)!);
}

describe("formatEditableNumber", () => {
  it("formats in the locale", () => {
    expect(format("en", "-1234.5")).toBe("-1,234.5");
    expect(format("de", "1234.5")).toBe("1.234,5");
  });

  it("shows every digit instead of rounding", () => {
    expect(format("en", "1.23456")).toBe("1.23456");
    expect(format("en", "12345678901234567890.12")).toBe("12,345,678,901,234,567,890.12");
  });
});

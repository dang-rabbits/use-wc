import { describe, expect, it } from "vite-plus/test";
import { parseDecimal } from "./decimal";
import { formatEditableNumber } from "./format-editable-number";
import { createNumberParser } from "./parse-number";

const LOCALES = "en de de-CH de-AT fr sv hi ar-EG fa es pl he da ja pt-PT en-IN bn my".split(" ");
const VALUES = "0 1 2 5 0.25 12.5 1234 1234.5 1234567.89 -1 -1234.5 -1234567.89".split(" ");

describe("createNumberParser", () => {
  it.each(LOCALES)("reads back what it formats in %s", (locale) => {
    const parser = createNumberParser(locale);
    for (const value of VALUES) {
      const text = formatEditableNumber(locale, parseDecimal(value)!);
      expect(parser.parse(text), text).toBe(value);
    }
  });

  it.each([
    ["en", "1,234.5", "1234.5"],
    ["en", "1234.5", "1234.5"],
    ["en", ".5", "0.5"],
    ["en", "5.", "5"],
    ["en", "\u22125", "-5"],
    ["en", "+5", "5"],
    ["en", " 5 ", "5"],
    ["de", "1.234", "1234"],
    ["de", "1.234,5", "1234.5"],
    ["es", "1.234", "1234"],
    ["fr", "1 234,5", "1234.5"],
    ["de-CH", "1'234.5", "1234.5"],
    ["de-CH", "1\u2019234.5", "1234.5"],
    ["hi", "12,34,567", "1234567"],
    ["ar-EG", "1,234.5", "1234.5"],
    ["ar-EG", "\u0661\u0662\u066b\u0665", "12.5"],
    ["ja", "\uff11\uff0c\uff12\uff13\uff14\uff0e\uff15", "1234.5"],
  ])("reads %s text %j as %s", (locale, text, expected) => {
    expect(createNumberParser(locale).parse(text)).toBe(expected);
  });

  it.each([
    ["en", "1,5"],
    ["en", "1,2345"],
    ["en", "12,34,567"],
    ["en", ",123"],
    ["en", "1.2.3"],
    ["en", "1.234,5"],
    ["en", "--5"],
    ["en", "-"],
    ["en", "."],
    ["en", "abc"],
    ["en", "5 apples"],
    ["en", "1e3"],
    ["en", "$5"],
    ["en", "5%"],
    ["de", "1.5"],
    ["de", "1,234.5"],
    ["hi", "1,234,567"],
  ])("rejects %s text %j", (locale, text) => {
    expect(createNumberParser(locale).parse(text)).toBeUndefined();
  });

  it("reads blank text as empty", () => {
    const parser = createNumberParser("en");
    expect(parser.parse("")).toBe("");
    expect(parser.parse("  ")).toBe("");
  });

  it("keeps digits a number can't hold", () => {
    expect(createNumberParser("en").parse("12,345,678,901,234,567,890.12")).toBe(
      "12345678901234567890.12",
    );
  });

  it("ignores where group separators sit when asked to", () => {
    const parser = createNumberParser("en");
    expect(parser.parse("1,2345", { ignoreGrouping: true })).toBe("12345");
    expect(parser.parse("1,23", { ignoreGrouping: true })).toBe("123");
    expect(parser.parse("1.2,3", { ignoreGrouping: true })).toBeUndefined();
  });

  it("tells whether text has a separator", () => {
    const parser = createNumberParser("de");
    expect(parser.hasSeparator("1.5")).toBe(true);
    expect(parser.hasSeparator("15")).toBe(false);
    expect(parser.decimalSeparator).toBe(",");
  });
});

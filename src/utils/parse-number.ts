import { decimalToString, parseDecimal } from "./decimal";
import { numberFormat } from "./intl-formatters";
import { normalizeDigits, resolveLocaleDigits } from "./locale-digits";

const GROUPED_SAMPLE = 1234567890123;
const FRACTION_SAMPLE = 1.5;
const ZERO_CHARACTER_CODE = 48;

const EQUIVALENT_CHARACTERS: Array<[RegExp, string]> = [
  [/\p{Cf}/gu, ""],
  [/\s/gu, " "],
  [/[\u2010-\u2013\u2212\ufe63\uff0d]/gu, "-"],
  [/\uff0b/gu, "+"],
  [/[\u2018\u2019\uff07]/gu, "'"],
  [/\uff0e/gu, "."],
  [/\uff0c/gu, ","],
];

export interface ParseNumberOptions {
  /**
   * Accept group separators anywhere before the decimal separator. For text that was formatted and
   * then edited, whose separators no longer line up with its digits.
   */
  ignoreGrouping?: boolean;
}

export interface NumberParser {
  /** The locale's decimal separator. */
  readonly decimalSeparator: string;
  /** Whether the text contains a group or decimal separator. */
  hasSeparator(text: string): boolean;
  /**
   * Reads localized text as a locale-free decimal string: `""` when it's blank, and `undefined`
   * when it isn't a valid number.
   */
  parse(text: string, options?: ParseNumberOptions): string | undefined;
}

interface Separators {
  decimals: string[];
  groups: string[];
  primaryGroupSize: number;
  secondaryGroupSize: number;
}

function normalizeCharacters(text: string) {
  return EQUIVALENT_CHARACTERS.reduce(
    (normalized, [pattern, replacement]) => normalized.replace(pattern, replacement),
    text,
  );
}

function resolveSeparators(locale: string): Separators {
  const formatter = numberFormat(locale);
  const groupedParts = formatter.formatToParts(GROUPED_SAMPLE);
  const groupSizes = groupedParts
    .filter((part) => part.type === "integer")
    .map((part) => Array.from(part.value).length);
  const group = groupedParts.find((part) => part.type === "group")?.value;
  const decimal = formatter
    .formatToParts(FRACTION_SAMPLE)
    .find((part) => part.type === "decimal")?.value;

  const decimals = [normalizeCharacters(decimal ?? ".")];
  const groups = group === undefined ? [] : [normalizeCharacters(group)];
  const usesOwnSeparators = [...decimals, ...groups].every(
    (separator) => separator !== "." && separator !== ",",
  );
  if (usesOwnSeparators) {
    decimals.push(".");
    groups.push(",");
  }

  const primaryGroupSize = groupSizes.at(-1) ?? 3;
  return {
    decimals,
    groups,
    primaryGroupSize,
    secondaryGroupSize: groupSizes.length > 2 ? groupSizes.at(-2)! : primaryGroupSize,
  };
}

function hasValidGrouping(integer: string, separators: Separators) {
  const usedGroups = separators.groups.filter((group) => integer.includes(group));
  if (usedGroups.length === 0) return true;
  if (usedGroups.length > 1) return false;

  const sizes = integer.split(usedGroups[0]).map((digits) => digits.length);
  const leadingSize = sizes[0];
  const primarySize = sizes[sizes.length - 1];
  return (
    leadingSize >= 1 &&
    leadingSize <= separators.secondaryGroupSize &&
    primarySize === separators.primaryGroupSize &&
    sizes.slice(1, -1).every((size) => size === separators.secondaryGroupSize)
  );
}

function hasOnlyLatinDigits(text: string) {
  return Array.from(text).every((character) => {
    const digit = character.charCodeAt(0) - ZERO_CHARACTER_CODE;
    return digit >= 0 && digit <= 9;
  });
}

/**
 * Creates a parser for the numbers `Intl.NumberFormat` writes in this locale, and for what people
 * type in their place. `Intl` has no parser, so the separators and digits are read back from
 * formatted samples.
 */
export function createNumberParser(locale: string): NumberParser {
  const digits = resolveLocaleDigits(locale);
  const separators = resolveSeparators(locale);
  const allSeparators = [...separators.decimals, ...separators.groups];

  return {
    decimalSeparator: separators.decimals[0],
    hasSeparator(text) {
      const normalized = normalizeCharacters(text);
      return allSeparators.some((separator) => normalized.includes(separator));
    },
    parse(text, { ignoreGrouping = false } = {}) {
      const normalized = normalizeCharacters(text).trim();
      if (normalized === "") return "";

      const sign = normalized.startsWith("-") ? "-" : "";
      const number = normalizeDigits(digits, normalized.replace(/^[-+]/, "").trim());
      const usedDecimals = separators.decimals.filter((decimal) => number.includes(decimal));
      if (usedDecimals.length > 1) return undefined;

      const [integer, fraction = "", ...rest] =
        usedDecimals.length === 0 ? [number] : number.split(usedDecimals[0]);
      if (rest.length > 0) return undefined;
      if (!ignoreGrouping && !hasValidGrouping(integer, separators)) return undefined;

      const integerDigits = separators.groups.reduce(
        (remaining, group) => remaining.replaceAll(group, ""),
        integer,
      );
      if (!hasOnlyLatinDigits(integerDigits) || !hasOnlyLatinDigits(fraction)) return undefined;

      const decimal = parseDecimal(`${sign}${integerDigits}.${fraction}`);
      return decimal && decimalToString(decimal);
    },
  };
}

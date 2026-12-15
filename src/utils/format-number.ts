import { numberFormat } from "./intl-formatters";
import { resolveDocumentLocale } from "./locale";

type NumberStyle = "decimal" | "percent" | "currency" | "unit";
type CurrencyDisplay = "symbol" | "narrowSymbol" | "code" | "name";
type CurrencySign = "standard" | "accounting";
type SignDisplay = "auto" | "always" | "exceptZero" | "never";
type UnitDisplay = "short" | "narrow" | "long";

const NUMBER_STYLES: NumberStyle[] = ["decimal", "percent", "currency", "unit"];
const CURRENCY_DISPLAYS: CurrencyDisplay[] = ["symbol", "narrowSymbol", "code", "name"];
const CURRENCY_SIGNS: CurrencySign[] = ["standard", "accounting"];
const SIGN_DISPLAYS: SignDisplay[] = ["auto", "always", "exceptZero", "never"];
const UNIT_DISPLAYS: UnitDisplay[] = ["short", "narrow", "long"];

export interface FormatNumberOptions {
  /** Format style: `decimal` (default) | `percent` | `currency` | `unit`. */
  numberstyle?: string;
  /** ISO 4217 currency code, such as `USD`. Required when `numberstyle` is `currency`. */
  currency?: string;
  /** How the currency is denoted: `symbol` (default) | `narrowSymbol` | `code` | `name`. */
  currencydisplay?: string;
  /** Sign convention: `standard` (default) | `accounting`. */
  currencysign?: string;
  /** Unit identifier, such as `kilometer-per-hour`. Required when `numberstyle` is `unit`. */
  unit?: string;
  /** How the unit is denoted: `short` (default) | `narrow` | `long`. */
  unitdisplay?: string;
  /** When to show the sign: `auto` (default) | `always` | `exceptZero` | `never`. */
  signdisplay?: string;
  /** BCP 47 locale tag. Defaults to `<html lang>`, then the browser's language. */
  lang?: string;
}

export interface FormattedNumber {
  value: string;
  text: string;
}

function pick<Value extends string>(allowed: Value[], value: string | undefined, fallback: Value) {
  return allowed.includes(value as Value) ? (value as Value) : fallback;
}

function resolveOptions(options: FormatNumberOptions): Intl.NumberFormatOptions | null {
  const style = pick(NUMBER_STYLES, options.numberstyle, "decimal");
  const signDisplay = pick(SIGN_DISPLAYS, options.signdisplay, "auto");

  if (style === "currency") {
    if (!options.currency) return null;
    return {
      style,
      currency: options.currency,
      currencyDisplay: pick(CURRENCY_DISPLAYS, options.currencydisplay, "symbol"),
      currencySign: pick(CURRENCY_SIGNS, options.currencysign, "standard"),
      signDisplay,
    };
  }

  if (style === "unit") {
    if (!options.unit) return null;
    return {
      style,
      unit: options.unit,
      unitDisplay: pick(UNIT_DISPLAYS, options.unitdisplay, "short"),
      signDisplay,
    };
  }

  return { style, signDisplay };
}

export function formatNumberParts(
  value: string | undefined,
  options: FormatNumberOptions = {},
): FormattedNumber | null {
  if (!value || value.trim() === "") return null;

  const amount = Number(value);
  if (isNaN(amount)) return null;

  const formatOptions = resolveOptions(options);
  if (!formatOptions) return null;

  try {
    return {
      value: String(amount),
      text: numberFormat(options.lang || resolveDocumentLocale(), formatOptions).format(amount),
    };
  } catch {
    return null;
  }
}

/**
 * Formats a number the way `use-intl-number` does. `value` is the numeric amount as a string.
 * Returns an empty string when there's nothing to show, such as a `currency` style with no
 * `currency`.
 */
export function formatNumber(value: string | undefined, options?: FormatNumberOptions): string {
  return formatNumberParts(value, options)?.text ?? "";
}

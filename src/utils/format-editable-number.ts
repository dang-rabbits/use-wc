import { decimalToString, type Decimal } from "./decimal";
import { numberFormat } from "./intl-formatters";

const MAXIMUM_FRACTION_DIGITS = 20;

/** Formats a number for editing. Unlike display text, it isn't rounded to three decimals. */
export function formatEditableNumber(locale: string, value: Decimal): string {
  const exactValue = decimalToString(value) as unknown as number;
  return numberFormat(locale, { maximumFractionDigits: MAXIMUM_FRACTION_DIGITS }).format(
    exactValue,
  );
}

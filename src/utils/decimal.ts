const DECIMAL_PATTERN = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;
const MAXIMUM_EXPONENT = 308;

/** An exact decimal: `digits` divided by ten to the power of `scale`. */
export interface Decimal {
  digits: bigint;
  scale: number;
}

function powerOfTen(exponent: number) {
  return 10n ** BigInt(exponent);
}

function digitsAtScale(decimal: Decimal, scale: number) {
  return decimal.digits * powerOfTen(scale - decimal.scale);
}

/** Reads a locale-free number such as `-1234.5` or `1e3`, or `undefined` when it isn't one. */
export function parseDecimal(text: string | null | undefined): Decimal | undefined {
  const match = DECIMAL_PATTERN.exec(text?.trim() ?? "");
  if (!match) return undefined;

  const [, sign, integer, fraction = "", exponentText = "0"] = match;
  if (integer === "" && fraction === "") return undefined;

  const exponent = Number(exponentText);
  if (Math.abs(exponent) > MAXIMUM_EXPONENT) return undefined;

  const digits = BigInt(`${sign}${integer}${fraction}`);
  const scale = fraction.length - exponent;
  return scale < 0 ? { digits: digits * powerOfTen(-scale), scale: 0 } : { digits, scale };
}

/** Writes a decimal without an exponent, leading zeros, or trailing fraction zeros. */
export function decimalToString({ digits, scale }: Decimal): string {
  const sign = digits < 0n ? "-" : "";
  const text = String(digits < 0n ? -digits : digits).padStart(scale + 1, "0");
  const integer = text.slice(0, text.length - scale);
  const fraction = text.slice(text.length - scale).replace(/0+$/, "");
  return `${sign}${integer}${fraction === "" ? "" : `.${fraction}`}`;
}

export function addDecimals(first: Decimal, second: Decimal): Decimal {
  const scale = Math.max(first.scale, second.scale);
  return { digits: digitsAtScale(first, scale) + digitsAtScale(second, scale), scale };
}

export function multiplyDecimal(decimal: Decimal, count: number): Decimal {
  return { digits: decimal.digits * BigInt(Math.trunc(count)), scale: decimal.scale };
}

/** Negative when `first` is smaller, positive when it's larger, and `0` when they're equal. */
export function compareDecimals(first: Decimal, second: Decimal): number {
  const { digits } = addDecimals(first, multiplyDecimal(second, -1));
  return digits < 0n ? -1 : digits > 0n ? 1 : 0;
}

/** The largest value a whole number of `step`s from `base` that isn't larger than `value`. */
export function floorToStep(value: Decimal, step: Decimal, base: Decimal): Decimal {
  const scale = Math.max(value.scale, step.scale, base.scale);
  const stepDigits = digitsAtScale(step, scale);
  const baseDigits = digitsAtScale(base, scale);
  const offset = digitsAtScale(value, scale) - baseDigits;
  const remainder = ((offset % stepDigits) + stepDigits) % stepDigits;
  return { digits: baseDigits + offset - remainder, scale };
}

type FormatterConstructor<Options, Formatter> = new (locale: string, options: Options) => Formatter;

export type DurationUnit =
  | "years"
  | "months"
  | "weeks"
  | "days"
  | "hours"
  | "minutes"
  | "seconds"
  | "milliseconds"
  | "microseconds"
  | "nanoseconds";

type DurationUnitStyle = "long" | "short" | "narrow";

/** Options for `Intl.DurationFormat`, as listed on MDN. */
export interface DurationFormatOptions extends Partial<
  Record<`${DurationUnit}Display`, "auto" | "always">
> {
  localeMatcher?: "lookup" | "best fit";
  numberingSystem?: string;
  style?: DurationUnitStyle | "digital";
  years?: DurationUnitStyle;
  months?: DurationUnitStyle;
  weeks?: DurationUnitStyle;
  days?: DurationUnitStyle;
  hours?: DurationUnitStyle | "numeric" | "2-digit";
  minutes?: DurationUnitStyle | "numeric" | "2-digit";
  seconds?: DurationUnitStyle | "numeric" | "2-digit";
  milliseconds?: DurationUnitStyle | "numeric";
  microseconds?: DurationUnitStyle | "numeric";
  nanoseconds?: DurationUnitStyle | "numeric";
  fractionalDigits?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
}

export interface DurationFormatPart {
  type: string;
  value: string;
  unit?: string;
}

export interface DurationFormat {
  format(duration: Partial<Record<DurationUnit, number>>): string;
  formatToParts(duration: Partial<Record<DurationUnit, number>>): DurationFormatPart[];
  resolvedOptions(): DurationFormatOptions & { locale: string };
}

type FormatterCache = Map<unknown, Map<string, unknown>>;

const FORMATTER_CACHE = Symbol.for("use-wc.intl-formatters");
const formattersByConstructor: FormatterCache = ((
  globalThis as { [FORMATTER_CACHE]?: FormatterCache }
)[FORMATTER_CACHE] ??= new Map());

function optionsKey(options: object | undefined) {
  if (!options) return "{}";
  const sortedEntries = Object.entries(options)
    .filter(([, value]) => value !== undefined)
    .sort(([firstKey], [secondKey]) => (firstKey < secondKey ? -1 : 1));
  return JSON.stringify(sortedEntries);
}

function cachedFormatter<Options extends object | undefined, Formatter>(
  Constructor: FormatterConstructor<Options, Formatter>,
  locale: string,
  options: Options,
): Formatter {
  let formatters = formattersByConstructor.get(Constructor) as Map<string, Formatter> | undefined;
  if (!formatters) {
    formatters = new Map();
    formattersByConstructor.set(Constructor, formatters);
  }
  const cacheKey = `${locale} ${optionsKey(options)}`;
  let formatter = formatters.get(cacheKey);
  if (!formatter) {
    formatter = new Constructor(locale, options);
    formatters.set(cacheKey, formatter);
  }
  return formatter;
}

/** A shared `Intl.DateTimeFormat` for this locale and options, created once. */
export function dateTimeFormat(locale: string, options?: Intl.DateTimeFormatOptions) {
  return cachedFormatter(Intl.DateTimeFormat, locale, options);
}

/** A shared `Intl.NumberFormat` for this locale and options, created once. */
export function numberFormat(locale: string, options?: Intl.NumberFormatOptions) {
  return cachedFormatter(Intl.NumberFormat, locale, options);
}

/** A shared `Intl.PluralRules` for this locale and options, created once. */
export function pluralRules(locale: string, options?: Intl.PluralRulesOptions) {
  return cachedFormatter(Intl.PluralRules, locale, options);
}

/** A shared `Intl.RelativeTimeFormat` for this locale and options, created once. */
export function relativeTimeFormat(locale: string, options?: Intl.RelativeTimeFormatOptions) {
  return cachedFormatter(Intl.RelativeTimeFormat, locale, options);
}

/** A shared `Intl.DisplayNames` for this locale and options, created once. */
export function displayNames(locale: string, options: Intl.DisplayNamesOptions) {
  return cachedFormatter(Intl.DisplayNames, locale, options);
}

/**
 * A shared `Intl.DurationFormat` for this locale and options, created once. Throws a `TypeError` in
 * browsers without `Intl.DurationFormat`; check `"DurationFormat" in Intl` first to fall back.
 */
export function durationFormat(locale: string, options?: DurationFormatOptions) {
  const DurationFormatConstructor = (
    Intl as unknown as {
      DurationFormat?: FormatterConstructor<DurationFormatOptions | undefined, DurationFormat>;
    }
  ).DurationFormat;
  if (!DurationFormatConstructor) {
    throw new TypeError(
      'use-wc: Intl.DurationFormat isn\'t supported in this browser. Check `"DurationFormat" in Intl` before calling durationFormat.',
    );
  }
  return cachedFormatter(DurationFormatConstructor, locale, options);
}

/** A shared `Intl.Locale` for this tag, created once. */
export function localeInfo(locale: string) {
  return cachedFormatter(Intl.Locale, locale, undefined);
}

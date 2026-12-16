import { parseDate } from "./format-datetime";
import { dateTimeFormat, relativeTimeFormat } from "./intl-formatters";
import { resolveDocumentLocale } from "./locale";

type RelativeTimeStyle = NonNullable<Intl.RelativeTimeFormatOptions["style"]>;
type RelativeTimeNumeric = NonNullable<Intl.RelativeTimeFormatOptions["numeric"]>;

const RELATIVE_TIME_STYLES: RelativeTimeStyle[] = ["long", "short", "narrow"];
const RELATIVE_TIME_NUMERICS: RelativeTimeNumeric[] = ["auto", "always"];

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const RELATIVE_LIMIT = 30 * DAY;

interface RelativeUnit {
  unit: Intl.RelativeTimeFormatUnit;
  size: number;
  below: number;
}

const RELATIVE_UNITS: RelativeUnit[] = [
  { unit: "second", size: SECOND, below: MINUTE },
  { unit: "minute", size: MINUTE, below: HOUR },
  { unit: "hour", size: HOUR, below: DAY },
  { unit: "day", size: DAY, below: WEEK },
  { unit: "week", size: WEEK, below: RELATIVE_LIMIT },
];

export interface FormatRelativeTimeOptions {
  /** Format style: `long` (default) | `short` | `narrow`. */
  relativestyle?: string;
  /** `auto` (default) writes "yesterday" and "now"; `always` writes "1 day ago" and "0 seconds ago". */
  numeric?: string;
  /** BCP 47 locale tag. Defaults to `<html lang>`, then the browser's language. */
  lang?: string;
  /** The time to measure from, in milliseconds since the epoch. Defaults to the current time. */
  now?: number;
}

export interface FormattedRelativeTime {
  datetime: string;
  title: string;
  text: string;
}

function resolveStyle(style: string | undefined): RelativeTimeStyle {
  return RELATIVE_TIME_STYLES.includes(style as RelativeTimeStyle)
    ? (style as RelativeTimeStyle)
    : "long";
}

function resolveNumeric(numeric: string | undefined): RelativeTimeNumeric {
  return RELATIVE_TIME_NUMERICS.includes(numeric as RelativeTimeNumeric)
    ? (numeric as RelativeTimeNumeric)
    : "auto";
}

function relativeText(date: Date, locale: string, options: FormatRelativeTimeOptions): string {
  const offset = date.getTime() - (options.now ?? Date.now());
  const distance = Math.abs(offset);

  if (distance >= RELATIVE_LIMIT) {
    return dateTimeFormat(locale, { dateStyle: "medium" }).format(date);
  }

  const numeric = resolveNumeric(options.numeric);
  const formatter = relativeTimeFormat(locale, {
    style: resolveStyle(options.relativestyle),
    numeric,
  });
  const { unit, size } = RELATIVE_UNITS.find((candidate) => distance < candidate.below)!;

  if (unit === "second" && numeric === "auto") return formatter.format(0, "second");

  const amount = Math.floor(distance / size);
  return formatter.format(offset <= 0 ? -amount : amount, unit);
}

export function formatRelativeTimeParts(
  value: string | undefined,
  options: FormatRelativeTimeOptions = {},
): FormattedRelativeTime | null {
  const date = parseDate(value?.trim() ?? "");
  if (!date) return null;

  const locale = options.lang || resolveDocumentLocale();

  try {
    return {
      datetime: date.toISOString(),
      title: dateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }).format(date),
      text: relativeText(date, locale, options),
    };
  } catch {
    return null;
  }
}

/**
 * Formats how long ago or how far off a time is, such as "3 days ago" or "in 2 hours", the way
 * `use-intl-relative-time` does. `value` is an ISO date/time string or a Unix timestamp in
 * milliseconds. Picks the largest unit that fits, from seconds to weeks, and shows a date for times
 * 30 days or more away. Returns an empty string when there's nothing to show.
 */
export function formatRelativeTime(
  value: string | undefined,
  options?: FormatRelativeTimeOptions,
): string {
  return formatRelativeTimeParts(value, options)?.text ?? "";
}

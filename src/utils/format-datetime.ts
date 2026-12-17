import { dateTimeFormat } from "./intl-formatters";
import { resolveDocumentLocale } from "./locale";

type DateTimeStyle = "short" | "medium" | "long" | "full";

const DATE_TIME_STYLES: DateTimeStyle[] = ["short", "medium", "long", "full"];

const TIME_PATTERN = /^(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

export interface FormatDatetimeOptions {
  /** Date format style: `short` | `medium` | `long` | `full`. Formats the date when set. */
  datestyle?: string;
  /** Time format style: `short` | `medium` | `long` | `full`. Formats the time when set. */
  timestyle?: string;
  /** BCP 47 locale tag. Defaults to `<html lang>`, then the browser's language. */
  lang?: string;
}

export interface FormattedDatetime {
  datetime: string;
  text: string;
}

export function parseDate(value: string): Date | null {
  if (!value) return null;
  const asNumber = Number(value);
  if (!isNaN(asNumber) && value.trim() !== "") return new Date(asNumber);
  const parsedDate = new Date(value);
  return isNaN(parsedDate.getTime()) ? null : parsedDate;
}

function resolveStyle(style: string | undefined): DateTimeStyle {
  return DATE_TIME_STYLES.includes(style as DateTimeStyle) ? (style as DateTimeStyle) : "medium";
}

function parseTime(value: string): { date: Date; datetime: string } | null {
  const timeMatch = TIME_PATTERN.exec(value);
  if (timeMatch) {
    const hours = timeMatch[1];
    const minutes = timeMatch[2];
    const seconds = timeMatch[3] ?? "00";
    const date = new Date();
    date.setHours(parseInt(hours, 10), parseInt(minutes, 10), parseInt(seconds, 10), 0);
    return { date, datetime: `${hours}:${minutes}:${seconds}` };
  }
  const date = parseDate(value);
  if (!date) return null;
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");
  return { date, datetime: `${hours}:${minutes}:${seconds}` };
}

export function formatDatetimeParts(
  value: string | undefined,
  options: FormatDatetimeOptions = {},
): FormattedDatetime | null {
  const { datestyle, timestyle } = options;
  const locale = options.lang || resolveDocumentLocale();
  const hasDateStyle = datestyle !== undefined;
  const hasTimeStyle = timestyle !== undefined;

  if (!value || (!hasDateStyle && !hasTimeStyle)) return null;

  try {
    if (hasDateStyle && !hasTimeStyle) {
      const date = parseDate(value);
      if (!date) return null;
      return {
        datetime: date.toISOString().split("T")[0],
        text: dateTimeFormat(locale, { dateStyle: resolveStyle(datestyle) }).format(date),
      };
    }

    if (hasTimeStyle && !hasDateStyle) {
      const time = parseTime(value);
      if (!time) return null;
      return {
        datetime: time.datetime,
        text: dateTimeFormat(locale, { timeStyle: resolveStyle(timestyle) }).format(time.date),
      };
    }

    const date = parseDate(value);
    if (!date) return null;
    return {
      datetime: date.toISOString(),
      text: dateTimeFormat(locale, {
        dateStyle: resolveStyle(datestyle),
        timeStyle: resolveStyle(timestyle),
      }).format(date),
    };
  } catch {
    return null;
  }
}

/**
 * Formats a date, time, or datetime the way `use-intl-datetime` does. `value` is an ISO date/time
 * string or a Unix timestamp in milliseconds. Set `datestyle`, `timestyle`, or both to choose what
 * is formatted. Returns an empty string when there's nothing to show.
 */
export function formatDatetime(value: string | undefined, options?: FormatDatetimeOptions): string {
  return formatDatetimeParts(value, options)?.text ?? "";
}

import * as duration from "duration-fns";
import { durationFormat, type DurationFormatOptions, type DurationUnit } from "./intl-formatters";
import { resolveDocumentLocale } from "./locale";

type DurationStyle = NonNullable<DurationFormatOptions["style"]>;
type SecondsDisplay = NonNullable<DurationFormatOptions["secondsDisplay"]>;

const DURATION_STYLES: DurationStyle[] = ["long", "short", "narrow", "digital"];
const SECONDS_DISPLAYS: SecondsDisplay[] = ["auto", "always"];

const DATE_UNITS: Record<string, DurationUnit> = {
  Y: "years",
  M: "months",
  W: "weeks",
  D: "days",
};

const TIME_UNITS: Record<string, DurationUnit> = {
  H: "hours",
  M: "minutes",
  S: "seconds",
};

export interface FormatDurationOptions {
  /** Format style: `long` | `short` (default) | `narrow` | `digital`. */
  durationstyle?: string;
  /** When to show seconds: `auto` | `always`. Each style has its own default. */
  secondsdisplay?: string;
  /** BCP 47 locale tag. Defaults to `<html lang>`, then the browser's language. */
  lang?: string;
}

export interface FormattedDuration {
  datetime: string;
  text: string;
}

function smallestUnit(value: string): DurationUnit {
  const [dateSegment, timeSegment] = value.split("T");
  return timeSegment
    ? (TIME_UNITS[timeSegment.slice(-1)] ?? "seconds")
    : (DATE_UNITS[dateSegment.slice(-1)] ?? "seconds");
}

function resolveFormatOptions(
  value: string,
  parsedDuration: duration.Duration,
  options: FormatDurationOptions,
): DurationFormatOptions {
  const style = DURATION_STYLES.includes(options.durationstyle as DurationStyle)
    ? (options.durationstyle as DurationStyle)
    : "short";
  const secondsDisplay = SECONDS_DISPLAYS.includes(options.secondsdisplay as SecondsDisplay)
    ? (options.secondsdisplay as SecondsDisplay)
    : undefined;
  const isZero = Object.values(parsedDuration).every((amount) => amount === 0);
  if (!isZero || style === "digital" || secondsDisplay === "always") {
    return { style, secondsDisplay };
  }
  return { style, secondsDisplay, [`${smallestUnit(value)}Display`]: "always" };
}

export function formatDurationParts(
  value: string | undefined,
  options: FormatDurationOptions = {},
): FormattedDuration | null {
  const trimmedValue = value?.trim() ?? "";
  if (!trimmedValue) return null;

  let parsedDuration: duration.Duration;
  try {
    parsedDuration = duration.parse(trimmedValue);
  } catch {
    return null;
  }

  if (!("DurationFormat" in Intl)) return { datetime: trimmedValue, text: trimmedValue };

  try {
    return {
      datetime: trimmedValue,
      text: durationFormat(
        options.lang || resolveDocumentLocale(),
        resolveFormatOptions(trimmedValue, parsedDuration, options),
      ).format(parsedDuration),
    };
  } catch {
    return { datetime: trimmedValue, text: trimmedValue };
  }
}

/**
 * Formats an ISO 8601 duration, such as `PT1H5M`, the way `use-intl-duration` does. Units are shown
 * as given rather than balanced. Where `Intl.DurationFormat` isn't supported, returns the ISO value
 * as is. Returns an empty string when there's nothing to show.
 */
export function formatDuration(value: string | undefined, options?: FormatDurationOptions): string {
  return formatDurationParts(value, options)?.text ?? "";
}

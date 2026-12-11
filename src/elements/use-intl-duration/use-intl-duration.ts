import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import * as duration from "duration-fns";
import { UseLocaleElement } from "../use-locale-element/use-locale-element";
import {
  durationFormat,
  type DurationFormatOptions,
  type DurationUnit,
} from "../../utils/intl-formatters";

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

function smallestUnit(value: string): DurationUnit {
  const [dateSegment, timeSegment] = value.split("T");
  return timeSegment
    ? (TIME_UNITS[timeSegment.slice(-1)] ?? "seconds")
    : (DATE_UNITS[dateSegment.slice(-1)] ?? "seconds");
}

/**
 * Displays a localized, human-readable length of time using
 * [`Intl.DurationFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DurationFormat).
 * Renders a semantic `<time>` element in its shadow root with the ISO 8601 duration in its
 * `datetime` attribute and formatted inner text.
 *
 * Set `durationstyle` to control how the units are written (see
 * [`style`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DurationFormat/DurationFormat#style)):
 * - `long` → `42 hours, 30 minutes`
 * - `short` (default) → `42 hr, 30 min`
 * - `narrow` → `42h 30m`
 * - `digital` → `42:30:00`
 *
 * Set `secondsdisplay` to control whether zero seconds are shown (see
 * [`secondsDisplay`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DurationFormat/DurationFormat#secondsdisplay)):
 * - `auto` hides seconds when they're zero, so `PT1H5M` in the `digital` style reads `1:05`
 * - `always` shows them, so the same value reads `1:05:00`
 *
 * When it isn't set, `digital` always shows seconds and the other styles hide them at zero.
 *
 * Units are shown as given rather than balanced, so `PT25H` stays `25 hr` instead of becoming a
 * day and an hour. A zero duration shows the smallest unit given, so `PT0H0M` is `0 min`. Where
 * `Intl.DurationFormat` isn't supported, the ISO 8601 value is shown as is.
 *
 * Formats in the element's own `lang`, then `<html lang>`, then the browser's language. The
 * resolved locale is available as the read-only `locale` property.
 *
 * Uses the [`duration-fns`](https://www.npmjs.com/package/duration-fns) library for parsing ISO 8601 values.
 *
 * <baseline-status featureId="intl-duration-format"></baseline-status>
 *
 * @attr {string} value - ISO 8601 duration, e.g. `PT42H30M`
 * @attr {string} durationstyle - Format style: `long` | `short` | `narrow` | `digital`
 * @attr {string} secondsdisplay - When to show seconds: `auto` | `always`. Each style has its own default.
 * @attr {string} lang - BCP 47 locale tag. Falls back to `<html lang>` if not set.
 */
@customElement("use-intl-duration")
export class UseIntlDuration extends UseLocaleElement {
  static styles = css`
    :host {
      display: contents;
    }
  `;

  @property({ type: String }) value?: string;
  @property({ type: String }) durationstyle?: string;
  @property({ type: String }) secondsdisplay?: string;

  #resolveDurationStyle(): DurationStyle {
    return DURATION_STYLES.includes(this.durationstyle as DurationStyle)
      ? (this.durationstyle as DurationStyle)
      : "short";
  }

  #resolveSecondsDisplay(): SecondsDisplay | undefined {
    return SECONDS_DISPLAYS.includes(this.secondsdisplay as SecondsDisplay)
      ? (this.secondsdisplay as SecondsDisplay)
      : undefined;
  }

  #formatOptions(value: string, parsedDuration: duration.Duration): DurationFormatOptions {
    const style = this.#resolveDurationStyle();
    const secondsDisplay = this.#resolveSecondsDisplay();
    const isZero = Object.values(parsedDuration).every((amount) => amount === 0);
    if (!isZero || style === "digital" || secondsDisplay === "always") {
      return { style, secondsDisplay };
    }
    return { style, secondsDisplay, [`${smallestUnit(value)}Display`]: "always" };
  }

  #computeFormatted(): { datetimeAttr: string; text: string } | null {
    const value = this.value?.trim() ?? "";
    if (!value) return null;

    let parsedDuration: duration.Duration;
    try {
      parsedDuration = duration.parse(value);
    } catch {
      return null;
    }

    if (!("DurationFormat" in Intl)) return { datetimeAttr: value, text: value };

    try {
      return {
        datetimeAttr: value,
        text: durationFormat(this.locale, this.#formatOptions(value, parsedDuration)).format(
          parsedDuration,
        ),
      };
    } catch {
      return { datetimeAttr: value, text: value };
    }
  }

  render() {
    const result = this.#computeFormatted();
    if (!result) return html`<time></time>`;
    return html`<time datetime=${result.datetimeAttr}>${result.text}</time>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-intl-duration": UseIntlDuration;
  }
}

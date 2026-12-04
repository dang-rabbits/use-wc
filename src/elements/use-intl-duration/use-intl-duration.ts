import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import * as duration from "duration-fns";
import { UseLocaleElement } from "../use-locale-element/use-locale-element";
import { durationFormat, type DurationFormatOptions } from "../../utils/intl-formatters";

type DurationStyle = NonNullable<DurationFormatOptions["style"]>;

const DURATION_STYLES: DurationStyle[] = ["long", "short", "narrow", "digital"];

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
 * Units are shown as given rather than balanced, so `PT25H` stays `25 hr` instead of becoming a
 * day and an hour. Where `Intl.DurationFormat` isn't supported, the ISO 8601 value is shown as is.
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

  #resolveDurationStyle(): DurationStyle {
    return DURATION_STYLES.includes(this.durationstyle as DurationStyle)
      ? (this.durationstyle as DurationStyle)
      : "short";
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
        text: durationFormat(this.locale, { style: this.#resolveDurationStyle() }).format(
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

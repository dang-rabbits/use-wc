import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { UseLocaleElement } from "../use-locale-element/use-locale-element";
import { formatRelativeTimeParts } from "../../utils/format-relative-time";

/**
 * Displays how long ago or how far off a time is, such as "3 days ago" or "in 2 hours", using
 * [`Intl.RelativeTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat).
 * Renders a semantic `<time>` element in its shadow root with the ISO 8601 time in its `datetime`
 * attribute, the full localized date and time as its `title`, and the relative time as its text.
 *
 * Set `relativestyle` to control how the units are written (see
 * [`style`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat/RelativeTimeFormat#style)):
 * - `long` (default) → `3 months ago`
 * - `short` → `3 mo. ago`
 * - `narrow` → `3mo ago`
 *
 * Set `numeric` to control whether words replace numbers (see
 * [`numeric`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/RelativeTimeFormat/RelativeTimeFormat#numeric)):
 * - `auto` (default) → `yesterday`, and `now` for anything under a minute
 * - `always` → `1 day ago`, `30 seconds ago`
 *
 * Picks the largest unit that fits by elapsed time: seconds, minutes, hours, days, then weeks, so
 * `yesterday` means 24 to 48 hours ago. Times 30 days or more away show a medium date instead.
 *
 * The text is worked out when the element renders, such as when `value` or `lang` changes, and
 * doesn't update on its own as time passes. An empty or invalid `value` shows nothing.
 *
 * Formats in the element's own `lang`, then `<html lang>`, then the browser's language. The
 * resolved locale is available as the read-only `locale` property.
 *
 * <baseline-status featureId="intl-relative-time-format"></baseline-status>
 *
 * @attr {string} value - ISO date/time string or Unix timestamp (ms)
 * @attr {string} relativestyle - Format style: `long` | `short` | `narrow`
 * @attr {string} numeric - `auto` | `always`
 * @attr {string} lang - BCP 47 locale tag. Falls back to `<html lang>` if not set.
 */
@customElement("use-intl-relative-time")
export class UseIntlRelativeTime extends UseLocaleElement {
  static styles = css`
    :host {
      display: contents;
    }
  `;

  @property({ type: String }) value?: string;
  @property({ type: String }) relativestyle?: string;
  @property({ type: String }) numeric?: string;

  render() {
    const result = formatRelativeTimeParts(this.value, {
      relativestyle: this.relativestyle,
      numeric: this.numeric,
      lang: this.locale,
    });
    if (!result) return html`<time></time>`;
    return html`<time datetime=${result.datetime} title=${result.title}>${result.text}</time>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-intl-relative-time": UseIntlRelativeTime;
  }
}

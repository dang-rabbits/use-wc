import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { UseLocaleElement } from "../use-locale-element/use-locale-element";
import { formatDatetimeParts } from "../../utils/format-datetime";

/**
 * Displays a localized, human-readable representation of a date, time, or datetime.
 * Renders a semantic `<time>` element in its shadow root with a machine-readable
 * `datetime` attribute and formatted inner text.
 *
 * Set `datestyle`, `timestyle`, or both to control what is formatted and how.
 * The presence of each attribute determines the format mode:
 * - `datestyle` only → date formatting
 * - `timestyle` only → time formatting
 * - both → date and time formatting
 *
 * Formats in the element's own `lang`, then `<html lang>`, then the browser's language. The
 * resolved locale is available as the read-only `locale` property.
 *
 * @attr {string} value - ISO date/time string or Unix timestamp (ms)
 * @attr {string} datestyle - Date format style: `short` | `medium` | `long` | `full`
 * @attr {string} timestyle - Time format style: `short` | `medium` | `long` | `full`
 * @attr {string} lang - BCP 47 locale tag. Falls back to `<html lang>` if not set.
 */
@customElement("use-intl-datetime")
export class UseIntlDatetime extends UseLocaleElement {
  static styles = css`
    :host {
      display: contents;
    }
  `;

  @property({ type: String }) value?: string;
  @property({ type: String }) datestyle?: string;
  @property({ type: String }) timestyle?: string;

  render() {
    const result = formatDatetimeParts(this.value, {
      datestyle: this.datestyle,
      timestyle: this.timestyle,
      lang: this.locale,
    });
    if (!result) return html`<time></time>`;
    return html`<time datetime=${result.datetime}>${result.text}</time>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-intl-datetime": UseIntlDatetime;
  }
}

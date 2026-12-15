import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { UseLocaleElement } from "../use-locale-element/use-locale-element";
import { formatNumberParts } from "../../utils/format-number";

/**
 * Displays a localized, human-readable representation of a number using
 * [`Intl.NumberFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat).
 * Renders a semantic `<data>` element in its shadow root with a machine-readable
 * `value` attribute and formatted inner text.
 *
 * Set `numberstyle` to control what kind of number is formatted (see
 * [`style`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#style)):
 * - `decimal` (default) → plain number, e.g. `1,234.5`
 * - `percent` → percentage, e.g. `42%` (value is the fraction, so `0.42` renders `42%`)
 * - `currency` → currency amount, requires `currency`
 * - `unit` → measurement, requires `unit`
 *
 * Formats in the element's own `lang`, then `<html lang>`, then the browser's language. The
 * resolved locale is available as the read-only `locale` property.
 *
 * @attr {string} value - Numeric amount to format
 * @attr {string} numberstyle - Format style: `decimal` | `percent` | `currency` | `unit`
 * @attr {string} currency - [ISO 4217 currency code](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#currency), e.g. `USD`, `EUR`, `JPY`. Required when numberstyle is `currency`
 * @attr {string} currencydisplay - [How the currency is denoted](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#currencydisplay): `symbol` | `narrowSymbol` | `code` | `name`
 * @attr {string} currencysign - [Sign convention](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#currencysign): `standard` (minus sign) | `accounting` (parenthesized negatives)
 * @attr {string} unit - [Unit identifier](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#unit), e.g. `kilometer-per-hour`, `liter`. Required when numberstyle is `unit`
 * @attr {string} unitdisplay - [How the unit is denoted](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#unitdisplay): `short` | `narrow` | `long`
 * @attr {string} signdisplay - [When to show the sign](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat/NumberFormat#signdisplay): `auto` | `always` | `exceptZero` | `never`
 * @attr {string} lang - BCP 47 locale tag. Falls back to `<html lang>` if not set.
 */
@customElement("use-intl-number")
export class UseIntlNumber extends UseLocaleElement {
  static styles = css`
    :host {
      display: contents;
    }
  `;

  @property({ type: String }) value?: string;
  @property({ type: String }) numberstyle?: string;
  @property({ type: String }) currency?: string;
  @property({ type: String }) currencydisplay?: string;
  @property({ type: String }) currencysign?: string;
  @property({ type: String }) unit?: string;
  @property({ type: String }) unitdisplay?: string;
  @property({ type: String }) signdisplay?: string;

  render() {
    const result = formatNumberParts(this.value, {
      numberstyle: this.numberstyle,
      currency: this.currency,
      currencydisplay: this.currencydisplay,
      currencysign: this.currencysign,
      unit: this.unit,
      unitdisplay: this.unitdisplay,
      signdisplay: this.signdisplay,
      lang: this.locale,
    });
    if (!result) return html`<data></data>`;
    return html`<data value=${result.value}>${result.text}</data>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "use-intl-number": UseIntlNumber;
  }
}

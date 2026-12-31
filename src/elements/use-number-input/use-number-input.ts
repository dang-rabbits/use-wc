import { css, html, nothing } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property, query } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import strings from "./use-number-input.strings.json";
import {
  addDecimals,
  compareDecimals,
  decimalToString,
  floorToStep,
  multiplyDecimal,
  parseDecimal,
  type Decimal,
} from "../../utils/decimal";
import { formatEditableNumber } from "../../utils/format-editable-number";
import { numberFormat } from "../../utils/intl-formatters";
import { createNumberParser, type NumberParser } from "../../utils/parse-number";

const ZERO: Decimal = { digits: 0n, scale: 0 };
const ONE: Decimal = { digits: 1n, scale: 0 };

interface NumberFormatting {
  locale: string;
  parser: NumberParser;
}

/**
 * A number field that reads and writes numbers the way the page's locale does. Type `1234,5` in a
 * German page and it becomes `1.234,5` when you leave the field, while the form submits `1234.5`.
 *
 * `value` is always a plain number with a `.` for decimals and no grouping, whatever the locale, so
 * the server never has to know how it was typed. It only handles the number: put a currency symbol
 * or a unit next to the field.
 *
 * The text is only reformatted on blur, on <kbd>Enter</kbd>, and when stepping with
 * <kbd>Arrow Up</kbd> and <kbd>Arrow Down</kbd>, never while typing. Text that isn't a number in the
 * locale stays as typed and makes the field invalid.
 *
 * Name it the way you'd name a native input: with a `<label for>` pointing at its `id`, a `<label>`
 * wrapped around it, or `aria-label`. Set `min="0"` when negative numbers make no sense, which also
 * lets phones show a number keypad.
 *
 * ```html
 * <label for="price">Price</label>
 * <use-number-input id="price" name="price" min="0"></use-number-input>
 * ```
 *
 * Its user-facing strings are listed under "strings" in the API table; override them with the
 * `strings` property or the localization add-on.
 *
 * @attr {string} value - The initial value, and the one a form reset goes back to
 * @csspart input The text field
 * @cssstate disabled The field is disabled, directly or by a disabled `fieldset`
 * @cssstate readonly The field can't be edited but still submits its value
 * @cssstate user-invalid The number is invalid and the user has edited it or tried to submit it. Use it in place of `:user-invalid`, which Chromium doesn't match on custom elements
 * @fires input - Fired when the user edits or steps the number; read `value` from the element.
 * @fires change - Fired when the user commits a different number by leaving the field, pressing <kbd>Enter</kbd>, or stepping.
 */
@customElement("use-number-input")
export class UseNumberInput extends LocalizedElement(UseLocaleElement, strings) {
  static formAssociated = true;

  static shadowRootOptions = {
    ...UseLocaleElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static get observedAttributes() {
    return [...super.observedAttributes, "aria-label", "aria-labelledby", "aria-describedby"];
  }

  #internals: ElementInternals;
  #value = "";
  #text = "";
  #badInput = false;
  #editing = false;
  #typedSeparator = false;
  #sawBeforeInput = false;
  #committedValue = "";
  #committedBadInput = false;
  #interacted = false;
  #disabledByForm = false;
  #formatting: NumberFormatting | undefined;

  @property()
  name?: string;

  /** Smallest allowed value, as a plain number. */
  @property()
  min?: string;

  /** Largest allowed value, as a plain number. */
  @property()
  max?: string;

  /**
   * The size of a step, counted from `min` or 0. The value has to land on one. Without it, any
   * number is allowed and the arrow keys step by 1.
   */
  @property()
  step?: string;

  @property()
  placeholder?: string;

  @property({ type: Boolean, reflect: true })
  required = false;

  @property({ type: Boolean, reflect: true })
  disabled = false;

  @property({ type: Boolean, attribute: "readonly", reflect: true })
  readOnly = false;

  /** The text field's `<input>`, or `null` before the first render. */
  @query('[part="input"]', true)
  readonly input!: HTMLInputElement | null;

  constructor() {
    super();
    this.#internals = this.attachInternals();
    this.addEventListener("invalid", this.#handleInvalid);
  }

  /**
   * The number as plain text, such as `1234.5`, whatever the locale. It's `""` when the field is
   * empty or its text isn't a number.
   * @default ""
   */
  @property()
  get value(): string {
    return this.#value;
  }

  set value(value: string | null) {
    const text = String(value ?? "").trim();
    const nextValue = parseDecimal(text) ? text : "";

    if (nextValue === this.#value && (!this.#badInput || this.#editing)) {
      return;
    }

    this.#value = nextValue;
    this.#badInput = false;
    this.#committedValue = nextValue;
    this.#committedBadInput = false;
    this.#resetText();
    this.#syncForm();
    this.requestUpdate();
  }

  /** The value as a number, or `NaN` when there isn't one. */
  get valueAsNumber(): number {
    return this.#value === "" ? NaN : Number(this.#value);
  }

  set valueAsNumber(number: number) {
    this.value = Number.isFinite(number) ? String(number) : "";
  }

  get form() {
    return this.#internals.form;
  }

  get labels() {
    return this.#internals.labels;
  }

  get validity() {
    return this.#internals.validity;
  }

  get validationMessage() {
    return this.#internals.validationMessage;
  }

  get willValidate() {
    return this.#internals.willValidate;
  }

  checkValidity() {
    return this.#internals.checkValidity();
  }

  reportValidity() {
    return this.#internals.reportValidity();
  }

  /** Selects the field's text. */
  select() {
    this.input?.select();
  }

  /** Adds `count` steps to the value, staying within `min` and `max`. Fires no events. */
  stepUp(count = 1) {
    this.#step(count);
  }

  /** Subtracts `count` steps from the value, staying within `min` and `max`. Fires no events. */
  stepDown(count = 1) {
    this.#step(-count);
  }

  get #isDisabled() {
    return this.disabled || this.#disabledByForm;
  }

  get #format(): NumberFormatting {
    this.#formatting ??= this.#createFormatting();
    return this.#formatting;
  }

  #createFormatting(): NumberFormatting {
    try {
      return { locale: this.locale, parser: createNumberParser(this.locale) };
    } catch {
      return { locale: "en", parser: createNumberParser("en") };
    }
  }

  #formatDecimal(value: Decimal) {
    return formatEditableNumber(this.#format.locale, value);
  }

  #resetText() {
    this.#editing = false;
    this.#typedSeparator = false;
    this.#sawBeforeInput = false;

    if (this.hasUpdated) {
      this.#text = this.#formattedValue();
    }
  }

  #showText() {
    if (this.input && this.input.value !== this.#text) {
      this.input.value = this.#text;
    }
  }

  #formattedValue() {
    const value = parseDecimal(this.#value);
    return value ? this.#formatDecimal(value) : "";
  }

  get #stepSize(): Decimal | undefined {
    const step = parseDecimal(this.step);
    return step && step.digits > 0n ? step : undefined;
  }

  get #stepBase(): Decimal {
    return parseDecimal(this.min) ?? ZERO;
  }

  #step(count: number) {
    const steps = Math.trunc(count);
    if (steps === 0) {
      return;
    }

    const stepSize = this.#stepSize;
    const current = parseDecimal(this.#value) ?? ZERO;
    const next = this.#clamp(
      stepSize
        ? this.#nextStep(current, stepSize, steps)
        : addDecimals(current, multiplyDecimal(ONE, steps)),
      stepSize,
    );
    const direction = compareDecimals(next, current);

    if (this.#value !== "" && direction !== Math.sign(steps)) {
      return;
    }

    this.value = decimalToString(next);
  }

  #nextStep(current: Decimal, step: Decimal, steps: number) {
    const lower = floorToStep(current, step, this.#stepBase);
    const isOnStep = compareDecimals(lower, current) === 0;
    return addDecimals(lower, multiplyDecimal(step, !isOnStep && steps < 0 ? steps + 1 : steps));
  }

  #clamp(value: Decimal, step: Decimal | undefined) {
    const minimum = parseDecimal(this.min);
    const maximum = parseDecimal(this.max);
    let clamped = value;

    if (maximum && compareDecimals(clamped, maximum) > 0) {
      clamped = step ? floorToStep(maximum, step, this.#stepBase) : maximum;
    }
    if (minimum && compareDecimals(clamped, minimum) < 0) {
      clamped = minimum;
    }
    return clamped;
  }

  get #inputMode() {
    const minimum = parseDecimal(this.min);
    if (!minimum || minimum.digits < 0n) {
      return "text";
    }

    const step = this.#stepSize;
    const isWhole = (decimal: Decimal) => !decimalToString(decimal).includes(".");
    if (step && isWhole(step) && isWhole(minimum)) {
      return "numeric";
    }

    const keypadSeparator = numberFormat(navigator.language)
      .formatToParts(1.5)
      .find((part) => part.type === "decimal")?.value;
    return keypadSeparator === this.#format.parser.decimalSeparator ? "decimal" : "text";
  }

  #readText() {
    const parsed = this.#format.parser.parse(this.#text, {
      ignoreGrouping: this.#editing && !this.#typedSeparator,
    });
    this.#badInput = parsed === undefined;
    this.#value = parsed ?? "";
    this.#syncForm();
    this.requestUpdate();
  }

  #commit() {
    this.#interacted ||= this.#editing;
    if (this.#editing && !this.#badInput) {
      this.#resetText();
    }
    this.#editing = false;
    this.requestUpdate();

    if (this.#value !== this.#committedValue || this.#badInput !== this.#committedBadInput) {
      this.#committedValue = this.#value;
      this.#committedBadInput = this.#badInput;
      this.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  #handleBeforeInput(event: InputEvent) {
    this.#sawBeforeInput = true;
    const insertedText = event.data ?? event.dataTransfer?.getData("text/plain") ?? "";
    if (this.#format.parser.hasSeparator(insertedText)) {
      this.#typedSeparator = true;
    }
  }

  #handleInput(event: InputEvent) {
    this.#text = (event.target as HTMLInputElement).value;
    this.#editing = true;
    if (!this.#sawBeforeInput) {
      this.#typedSeparator = true;
    }
    this.#sawBeforeInput = false;

    if (!event.isComposing) {
      this.#readText();
    }
  }

  #handleCompositionEnd(event: CompositionEvent) {
    this.#text = (event.target as HTMLInputElement).value;
    this.#readText();
  }

  #handleKeyDown(event: KeyboardEvent) {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      this.#stepFromUser(event.key === "ArrowUp" ? 1 : -1);
    } else if (event.key === "Enter" && !event.repeat) {
      this.#commit();
      setTimeout(() => {
        if (!event.defaultPrevented) {
          this.#submitImplicitly();
        }
      });
    }
  }

  #stepFromUser(count: number) {
    if (this.readOnly || this.#isDisabled) {
      return;
    }

    const previousValue = this.#value;
    const previousCommittedValue = this.#committedValue;
    this.#step(count);
    if (this.#value === previousValue) {
      return;
    }

    this.#showText();
    this.#interacted = true;
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    if (this.#value !== previousCommittedValue) {
      this.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  /** Clicks the form's submit button, as Enter in a native text field does. */
  #submitImplicitly() {
    const submitButton = Array.from(this.form?.elements ?? []).find(
      (control) =>
        (control instanceof HTMLButtonElement || control instanceof HTMLInputElement) &&
        control.type === "submit",
    ) as HTMLElement | undefined;
    submitButton?.click();
  }

  #handleFocus() {
    this.#syncNames();
  }

  #handleInvalid = () => {
    this.#interacted = true;
    this.requestUpdate();
  };

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    super.attributeChangedCallback(name, oldValue, newValue);
    if (name.startsWith("aria-")) {
      this.requestUpdate();
    }
  }

  formDisabledCallback(disabled: boolean) {
    this.#disabledByForm = disabled;
    this.requestUpdate();
  }

  formResetCallback() {
    this.#editing = false;
    this.#interacted = false;
    this.value = this.getAttribute("value") ?? "";
    this.#resetText();
    this.requestUpdate();
  }

  formStateRestoreCallback(
    state: string | File | FormData | null,
    reason: "restore" | "autocomplete",
  ) {
    if (typeof state !== "string") {
      return;
    }
    if (reason === "restore" && state !== "" && !parseDecimal(state)) {
      this.#value = "";
      this.#text = state;
      this.#badInput = true;
      this.#committedValue = "";
      this.#committedBadInput = true;
      this.#syncForm();
      this.requestUpdate();
      return;
    }
    this.value = state;
  }

  willUpdate(changed: PropertyValues) {
    super.willUpdate(changed);
    if (!this.hasUpdated || changed.has("locale")) {
      this.#formatting = undefined;
      if (!this.#badInput) {
        this.#editing = false;
        this.#typedSeparator = false;
        this.#text = this.#formattedValue();
      }
    }
  }

  updated(changed: PropertyValues) {
    super.updated(changed);
    this.#showText();
    this.#internals.ariaDisabled = String(this.#isDisabled);
    this.#setState("disabled", this.#isDisabled);
    this.#setState("readonly", this.readOnly);
    this.#syncForm();
    this.#syncNames();

    const isInvalid = this.#interacted && !this.#internals.validity.valid;
    this.#setState("user-invalid", isInvalid);
    this.input?.setAttribute("aria-invalid", String(isInvalid));
  }

  #syncForm() {
    this.#internals.setFormValue(this.#value, this.#badInput ? this.#text : this.#value);
    if (this.hasUpdated) {
      this.#syncValidity();
    }
  }

  #syncValidity() {
    const [flag, message] = this.#validationError() ?? [];
    if (flag && !this.readOnly) {
      this.#internals.setValidity({ [flag]: true }, message, this.input ?? undefined);
    } else {
      this.#internals.setValidity({});
    }
  }

  #validationError(): [keyof ValidityStateFlags, string] | undefined {
    if (this.#badInput) {
      return ["badInput", this.string("badInput")];
    }

    const value = parseDecimal(this.#value);
    if (!value) {
      return this.required ? ["valueMissing", this.string("valueMissing")] : undefined;
    }

    const minimum = parseDecimal(this.min);
    if (minimum && compareDecimals(value, minimum) < 0) {
      const parameters = { minimum: this.#formatDecimal(minimum) };
      return ["rangeUnderflow", this.string("rangeUnderflow", parameters)];
    }

    const maximum = parseDecimal(this.max);
    if (maximum && compareDecimals(value, maximum) > 0) {
      const parameters = { maximum: this.#formatDecimal(maximum) };
      return ["rangeOverflow", this.string("rangeOverflow", parameters)];
    }

    const step = this.#stepSize;
    if (step && compareDecimals(floorToStep(value, step, this.#stepBase), value) !== 0) {
      const parameters = { step: this.#formatDecimal(step) };
      return ["stepMismatch", this.string("stepMismatch", parameters)];
    }
    return undefined;
  }

  #syncNames() {
    if (!this.input) {
      return;
    }
    const labels = Array.from(this.#internals.labels ?? []) as Element[];
    const names = this.ariaLabelledByElements ?? (this.ariaLabel ? [] : labels);
    this.input.ariaLabelledByElements = names.length > 0 ? Array.from(names) : null;
    this.input.ariaDescribedByElements = this.ariaDescribedByElements ?? null;
  }

  #setState(state: string, enabled: boolean) {
    if (enabled) {
      this.#internals.states.add(state);
    } else {
      this.#internals.states.delete(state);
    }
  }

  render() {
    const value = parseDecimal(this.#value);
    const minimum = parseDecimal(this.min);
    const maximum = parseDecimal(this.max);

    return html`
      <input
        part="input"
        type="text"
        role="spinbutton"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
        inputmode=${this.#inputMode}
        placeholder=${this.placeholder ?? nothing}
        ?disabled=${this.#isDisabled}
        ?readonly=${this.readOnly}
        aria-label=${this.ariaLabel ?? nothing}
        aria-required=${String(this.required)}
        aria-valuenow=${value ? decimalToString(value) : nothing}
        aria-valuetext=${value ? this.#formatDecimal(value) : nothing}
        aria-valuemin=${minimum ? decimalToString(minimum) : nothing}
        aria-valuemax=${maximum ? decimalToString(maximum) : nothing}
        @beforeinput=${this.#handleBeforeInput}
        @input=${this.#handleInput}
        @compositionend=${this.#handleCompositionEnd}
        @keydown=${this.#handleKeyDown}
        @focus=${this.#handleFocus}
        @blur=${this.#commit}
      />
    `;
  }

  static styles = css`
    :host {
      display: inline-block;
    }

    input {
      box-sizing: border-box;
      inline-size: 100%;
      font: inherit;
      font-variant-numeric: tabular-nums;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-number-input": UseNumberInput;
  }
}

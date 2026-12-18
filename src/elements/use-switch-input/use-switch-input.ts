import { css, html } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import strings from "./use-switch-input.strings.json";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";

/**
 * An on/off switch form control. Unlike a native checkbox, which submits nothing when it's
 * unchecked, it always submits a value: `checkedvalue` when it's on and `uncheckedvalue` when it's
 * off. Its `value` is always the one it would submit right now.
 *
 * The element itself is the switch: it has the `switch` role and takes focus. Name it the way
 * you'd name a native input: with a `<label for>` pointing at its `id`, a `<label>` wrapped around
 * it, or `aria-label`. Clicking the label toggles it, as do a click, <kbd>Space</kbd>, or
 * <kbd>Enter</kbd> on the switch.
 *
 * ```html
 * <label for="wifi">Wi-Fi</label>
 * <use-switch-input id="wifi" name="wifi"></use-switch-input>
 * ```
 *
 * @csspart track The switch's track
 * @csspart thumb The thumb that slides along the track
 * @cssstate checked The switch is on
 * @cssstate disabled The switch is disabled, directly or by a disabled `fieldset`
 * @cssstate readonly The switch can't be toggled but still submits its value
 * @fires input - Fired when the user toggles the switch; read `checked` or `value` from the element.
 * @fires change - Fired after `input` when the user toggles the switch.
 */
@customElement("use-switch-input")
export class UseSwitchInput extends LocalizedElement(UseLocaleElement, strings) {
  static formAssociated = true;

  #internals: ElementInternals;
  #defaultChecked = false;
  #disabledByForm = false;
  #spacePressed = false;
  #attributes = new LightDomAttributesController(this);
  #authorTabIndex: string | null = null;

  @property()
  name?: string;

  /** The value submitted while the switch is on. */
  @property({ attribute: "checkedvalue" })
  checkedValue = "on";

  /** The value submitted while the switch is off. */
  @property({ attribute: "uncheckedvalue" })
  uncheckedValue = "off";

  @property({ type: Boolean })
  checked = false;

  @property({ type: Boolean, reflect: true })
  disabled = false;

  @property({ type: Boolean, attribute: "readonly", reflect: true })
  readOnly = false;

  @property({ type: Boolean, reflect: true })
  required = false;

  constructor() {
    super();
    this.#internals = this.attachInternals();
    this.#internals.role = "switch";
  }

  /**
   * The value the switch submits right now: `checkedvalue` when on, `uncheckedvalue` when off.
   * @readonly
   */
  get value(): string {
    return this.checked ? this.checkedValue : this.uncheckedValue;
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

  get #isDisabled() {
    return this.disabled || this.#disabledByForm;
  }

  connectedCallback() {
    super.connectedCallback();
    this.#defaultChecked = this.hasAttribute("checked");
    this.addEventListener("click", this.#handleClick);
    this.addEventListener("keydown", this.#handleKeyDown);
    this.addEventListener("keyup", this.#handleKeyUp);
    this.addEventListener("focusout", this.#handleFocusOut);

    if (this.hasUpdated) {
      this.#syncDisabled();
    }
  }

  disconnectedCallback() {
    this.removeEventListener("click", this.#handleClick);
    this.removeEventListener("keydown", this.#handleKeyDown);
    this.removeEventListener("keyup", this.#handleKeyUp);
    this.removeEventListener("focusout", this.#handleFocusOut);
    super.disconnectedCallback();
  }

  toggle(force?: boolean) {
    this.checked = force ?? !this.checked;
  }

  #toggleFromUser() {
    if (this.#isDisabled || this.readOnly) {
      return;
    }

    this.toggle();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #handleClick = () => {
    this.#toggleFromUser();
  };

  #handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === " ") {
      event.preventDefault();
      this.#spacePressed = true;
    } else if (event.key === "Enter") {
      event.preventDefault();

      if (!event.repeat) {
        this.#toggleFromUser();
      }
    }
  };

  #handleKeyUp = (event: KeyboardEvent) => {
    if (event.key === " ") {
      event.preventDefault();

      if (this.#spacePressed) {
        this.#spacePressed = false;
        this.#toggleFromUser();
      }
    }
  };

  #handleFocusOut = () => {
    this.#spacePressed = false;
  };

  formDisabledCallback(disabled: boolean) {
    this.#disabledByForm = disabled;
    this.#syncDisabled();
  }

  formResetCallback() {
    this.checked = this.#defaultChecked;
  }

  formStateRestoreCallback(state: string | null) {
    this.checked = state === this.checkedValue;
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has("checked")) {
      this.#internals.ariaChecked = String(this.checked);
      this.#setState("checked", this.checked);
    }

    if (changed.has("disabled")) {
      this.#syncDisabled();
    }

    if (changed.has("readOnly")) {
      this.#internals.ariaReadOnly = String(this.readOnly);
      this.#setState("readonly", this.readOnly);
    }

    if (changed.has("required")) {
      this.#internals.ariaRequired = String(this.required);
    }

    this.#internals.setFormValue(this.value, this.value);
    this.#syncValidity();
  }

  #syncDisabled() {
    const disabled = this.#isDisabled;
    this.#internals.ariaDisabled = String(disabled);
    this.#setState("disabled", disabled);

    if (!this.#attributes.has(this, "tabindex") && this.hasAttribute("tabindex")) {
      this.#authorTabIndex = this.getAttribute("tabindex");
    }

    if (disabled) {
      this.#attributes.release(this);
      this.removeAttribute("tabindex");
    } else {
      this.#attributes.set(this, { tabindex: this.#authorTabIndex ?? "0" });
    }
  }

  #syncValidity() {
    if (this.required && !this.checked) {
      this.#internals.setValidity({ valueMissing: true }, this.string("valueMissing"));
    } else {
      this.#internals.setValidity({});
    }
  }

  #setState(state: string, enabled: boolean) {
    if (enabled) {
      this.#internals.states.add(state);
    } else {
      this.#internals.states.delete(state);
    }
  }

  render() {
    return html` <span part="track"><span part="thumb"></span></span> `;
  }

  static styles = css`
    :host {
      display: inline-flex;
      align-items: center;
      vertical-align: middle;
      min-block-size: 24px;
      user-select: none;
    }

    [part="track"] {
      display: inline-flex;
      flex: none;
      padding: 1px;
      border: 1px solid ButtonBorder;
      background-color: Field;
    }

    [part="thumb"] {
      inline-size: 0.75em;
      block-size: 0.75em;
      margin-inline: 0 0.75em;
      background-color: FieldText;
    }

    :host(:state(checked)) [part="thumb"] {
      margin-inline: 0.75em 0;
    }

    :host(:state(disabled)) {
      opacity: 0.5;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-switch-input": UseSwitchInput;
  }
}

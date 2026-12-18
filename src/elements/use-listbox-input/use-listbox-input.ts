import { LitElement, css, html } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property, query, queryAssignedElements } from "lit/decorators.js";
import { UseOption } from "../use-option/use-option";
import createId from "../../utils/create-id";
import { ActiveDescendantController } from "../../controllers/active-descendant-controller";

// TODO disabled https://dev.to/stuffbreaker/custom-forms-with-web-components-and-elementinternals-4jaj
// TODO valid / invalid https://dev.to/stuffbreaker/custom-forms-with-web-components-and-elementinternals-4jaj
// TODO readonly https://dev.to/stuffbreaker/custom-forms-with-web-components-and-elementinternals-4jaj
// TODO mutation
// TODO required
// TODO typeahead
// TODO groups

const FORM_DATA_KEY = "__value";
const SELECTION_CONTROL_ATTRIBUTE = "data-usewc-selection-control";
const SELECTION_INPUT_ATTRIBUTE = "data-usewc-selection-input";

/**
 * A listbox form control of `use-option` elements, single or `multiple` select.
 *
 * `selectwith="control"` shows a native checkbox in each option, or a radio when `multiple` isn't
 * set, in place of the checkmark, the way `use-grid` shows its selection column. The controls are
 * only the indicator: they're `inert`, so clicks land on the option and focus stays on the
 * listbox, and the option's own `aria-selected` is what assistive technology reads.
 *
 * Name it with a `<label for>` pointing at its `id`, with `aria-labelledby`, or with `aria-label`;
 * each names the listbox inside it, and `multiple` sets that listbox's `aria-multiselectable`.
 *
 * @slot default NodeList of `use-option` elements
 * @attr selectwith `"indicator" | "control"`: How each option shows it's selected. `indicator`,
 * the default, shows the option's checkmark; `control` shows a native checkbox or radio.
 * @fires input - Fired when the user changes the selection; read the new `value` from the element.
 * @fires change - Fired after `input` when the user changes the selection.
 */
@customElement("use-listbox-input")
export class UseListboxInput extends LitElement {
  static formAssociated = true;

  static shadowRootOptions = {
    ...LitElement.shadowRootOptions,
    delegatesFocus: true,
  };

  static override get observedAttributes() {
    return [...super.observedAttributes, "aria-label", "aria-labelledby"];
  }

  #id: string;
  #internals: ElementInternals;
  #value = new FormData();

  @property()
  name?: string;

  @property()
  placeholder: string = "";

  @property({ type: Boolean, reflect: true })
  multiple = false;

  @property({ reflect: true })
  selectwith: "indicator" | "control" = "indicator";

  @property({ type: Boolean })
  set disabled(flag) {
    this.#initializeDisabled(flag);
  }

  get disabled() {
    return this.#internals.states.has("disabled");
  }

  /**
   * UseOption[]
   * @readonly
   */
  get selected() {
    return this.options.filter((option) => option.selected);
  }

  get firstSelected() {
    return this.options.find((option) => option.selected);
  }

  @queryAssignedElements({ selector: "use-option" })
  options!: Array<UseOption>;

  @query('[part="listbox"]', true)
  listbox!: HTMLDivElement;

  constructor() {
    super();
    this.#id = createId();
    this.#internals = this.attachInternals();

    if (this.hasAttribute("disabled")) {
      this.#internals.states.add("disabled");
    }
  }

  getId() {
    return this.id ? this.id : this.#id;
  }

  #handleClick(event: Event) {
    const selectOption = (event.target as HTMLElement)?.closest("use-option") as UseOption;

    if (selectOption?.value != null) {
      event.preventDefault();
      this.#toggleOptionValue(selectOption);
      this.activeOption = selectOption;
    }
  }

  #toggleOptionValue(target: UseOption) {
    if (target.value == null || target.disabled) {
      return;
    }

    if (this.multiple) {
      target.toggleSelected();
      this.#value.delete(this.#dataKey);
      this.options?.forEach((option) => {
        if (option.selected && option.value) {
          this.#value.append(this.#dataKey, option.value);
        }
      });
    } else {
      this.options?.forEach((option) => {
        option.selected = option === target;
      });
      this.#value.set(this.#dataKey, target.value);
    }

    this.#internals.setFormValue(this.value);
    this.#syncSelectionControls();

    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #initializeValue() {
    const selectedValues = this.selected.map(
      (option) => option.getAttribute("value") ?? option.textContent,
    );

    this.#value.delete(this.#dataKey);

    if (this.multiple) {
      selectedValues.forEach((value) => {
        if (value) {
          this.#value.append(this.#dataKey, value);
        }
      });
    } else {
      if (selectedValues[0]) {
        this.#value.set(this.#dataKey, selectedValues[0]);
      }
    }

    this.#internals.setFormValue(this.value);
  }

  #navigation?: ActiveDescendantController;

  get activeOption() {
    return (this.#navigation?.activeOption as UseOption | null | undefined) ?? null;
  }

  set activeOption(option: UseOption | null) {
    if (this.#navigation) {
      this.#navigation.activeOption = option;
    }
  }

  async #initializeDisabled(disabled: boolean) {
    await this.updateComplete;
    if (disabled) {
      this.#internals.states.add("disabled");
      this.listbox.removeAttribute("tabindex");
    } else {
      this.#internals.states.delete("disabled");
      this.listbox.setAttribute("tabindex", "0");
    }
  }

  connectedCallback() {
    super.connectedCallback();
    this.#navigation?.connect();
  }

  disconnectedCallback() {
    this.#navigation?.disconnect();
    super.disconnectedCallback();
  }

  firstUpdated() {
    this.#navigation = new ActiveDescendantController(null, {
      focusOwner: this.listbox,
      container: this.listbox,
      getOptions: () => this.options,
    });
    this.#navigation.connect();
    this.#initializeValue();

    this.activeOption = this.firstSelected ?? this.options.at(0) ?? null;
  }

  get #dataKey() {
    return this.name ?? FORM_DATA_KEY;
  }

  get value(): FormData {
    return this.#value;
  }

  attributeChangedCallback(name: string, oldValue: string | null, newValue: string | null) {
    super.attributeChangedCallback(name, oldValue, newValue);

    if (name === "aria-label" || name === "aria-labelledby") {
      this.requestUpdate();
    }
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has("selectwith") || changed.has("multiple")) {
      this.#syncSelectionControls();
    }

    this.#syncName();
  }

  #syncName() {
    const labelledBy = [
      ...(this.ariaLabelledByElements ?? []),
      ...Array.from(this.#internals.labels ?? []),
    ] as Element[];
    this.listbox.ariaLabelledByElements = labelledBy.length > 0 ? labelledBy : null;
    this.listbox.ariaLabel = this.getAttribute("aria-label");
  }

  #syncSelectionControls() {
    const usesControls = this.selectwith === "control";
    const type = this.multiple ? "checkbox" : "radio";

    for (const option of this.options ?? []) {
      let control = option.querySelector<HTMLInputElement>(
        `:scope > input[${SELECTION_INPUT_ATTRIBUTE}]`,
      );

      if (!usesControls) {
        control?.remove();
        option.removeAttribute(SELECTION_CONTROL_ATTRIBUTE);
        continue;
      }

      if (control && control.type !== type) {
        control.remove();
        control = null;
      }

      if (!control) {
        control = document.createElement("input");
        control.type = type;
        control.inert = true;
        control.setAttribute(SELECTION_INPUT_ATTRIBUTE, "");
        option.prepend(control);
      }

      option.setAttribute(SELECTION_CONTROL_ATTRIBUTE, "");
      control.checked = option.selected;
      control.disabled = option.disabled;
    }
  }

  #handleSlotChange() {
    this.#navigation?.sync();
    this.#syncSelectionControls();
  }

  #handleFocus() {
    if (!this.activeOption) {
      this.activeOption = this.firstSelected ?? this.options.at(0) ?? null;
    }
  }

  #handleKeyDown(event: KeyboardEvent) {
    if (this.disabled) {
      return;
    }

    if (["Enter", " "].includes(event.key) && this.activeOption) {
      event.preventDefault();
      this.#toggleOptionValue(this.activeOption);
    }
  }

  render() {
    return html`
      <div
        role="listbox"
        part="listbox"
        tabindex=${0}
        aria-multiselectable=${String(this.multiple)}
        @click=${this.#handleClick}
        @keydown=${this.#handleKeyDown}
        @focus=${this.#handleFocus}
      >
        <slot @slotchange=${this.#handleSlotChange}></slot>
      </div>
    `;
  }

  /**
   * Consumers will need to override the `::after` pseudo-element if they want
   * to customize it until `:has-slotted` pseudo-class is available
   *
   * @link https://github.com/w3c/csswg-drafts/issues/6867
   */
  static styles = css`
    :host {
      display: block;
    }

    [part="listbox"] {
      border: 1px solid light-dark(rgba(0, 0, 0, 0.1), rgba(255, 255, 255, 0.1));
    }

    :host(:state(disabled)) {
      pointer-events: none;
      opacity: 0.5;
    }
  `;
}

declare global {
  interface HTMLElementTagNameMap {
    "use-listbox-input": UseListboxInput;
  }
}

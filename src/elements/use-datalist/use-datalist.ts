import { LitElement, css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import createId from "../../utils/create-id";
import { AnchoredPopoverElement } from "../../utils/anchored-popover-element";
import { ActiveDescendantController } from "../../utils/active-descendant-controller";
import type { UseOption } from "../use-option/use-option";

/**
 * A styleable `<datalist>`: a listbox of `use-option` elements attached to an `<input>`, which
 * keeps focus the whole time while `aria-activedescendant` on it names the option the user is on.
 * Together they make an editable combobox.
 *
 * Point the input's `list` attribute at the datalist's id, the same way an input names a native
 * `<datalist>`, or place the datalist directly after the input. Browsers only show their own
 * suggestions for a native `<datalist>`, so `list` pointing at a `use-datalist` shows nothing
 * extra. The input
 * gets `role="combobox"`, `aria-autocomplete="list"`, `aria-controls`, `aria-expanded` and
 * `autocomplete="off"`, keeping any of those it already sets.
 *
 * The datalist gets `tabindex="-1"` unless the page sets its own, so a list that scrolls doesn't
 * become a tab stop of its own: Tab from the input moves on to the next control.
 *
 * The input is found once, when the datalist connects, so it must already be in the document by
 * then, the same as `use-menu`'s `[popovertarget]` buttons.
 *
 * ```html
 * <label for="fruit">Fruit</label>
 * <input id="fruit" list="fruits" />
 * <use-datalist id="fruits" aria-label="Fruits">
 *   <use-option>Apple</use-option>
 *   <use-option>Banana</use-option>
 * </use-datalist>
 * ```
 *
 * The datalist doesn't filter. Listen for the input's own `input` event and add, remove or hide
 * options; the datalist notices and keeps its active option in step, dropping it when it's gone.
 * It doesn't activate an option on its own either, so Enter does nothing until the user arrows
 * or points to one. To have Enter pick the top match, set `activeOption` after filtering.
 *
 * - Typing, ArrowDown and ArrowUp open a popover list; ArrowDown and ArrowUp then move through it,
 *   wrapping at the ends. Alt+ArrowDown opens it without moving, and Alt+ArrowUp closes it.
 * - Moving the pointer over an option makes it the active option, so the pointer and the
 *   keyboard never highlight two different options.
 * - Enter or a click picks the option: it fires `use-change`, and unless that's canceled, marks
 *   the option selected and closes the list.
 * - In a popover, Escape closes the list, and so does focus leaving the input.
 *
 * Picking hands over the option's value, such as a record's id, never its visible text. The
 * datalist is a form control of its own: give it a `name` and the picked option's value is
 * submitted with the form, under that name, alongside whatever the input itself submits. An
 * option's value is its `value` attribute, or its text when it has none.
 *
 * `fill` sets what the input holds after a pick:
 *
 * - `value`, the default, puts the picked option's value in the input, the way a native
 *   `<datalist>` does, for an input that's the form field itself. An option without a `value`
 *   attribute fills in its text.
 * - `label` puts the picked option's text in the input, for a field that shows its choice.
 * - `none` leaves the text as the user typed it, for a search box that picks a record.
 * - `clear` empties the input, for a search box that's ready for the next search.
 *
 * After `label` or `value`, typing again clears the pick, since the text no longer matches it.
 * Whenever a pick changes the input's text, the datalist fires a bubbling `input` event on the
 * input, so a page that filters the options on `input` resets its filter to match.
 *
 * ```html
 * <input aria-label="Search tasks" list="tasks" />
 * <use-datalist id="tasks" name="task_id" aria-label="Tasks">
 *   <use-option value="42">JPC-7 Sand the walnut top</use-option>
 * </use-datalist>
 * ```
 *
 * By default the list sits in the page flow and is always expanded, for a search box with its
 * results underneath, such as a picker inside a dialog. Set the native `popover` attribute to
 * make it a popup instead, anchored below the input the same way `use-menu` anchors to its
 * invoker. It opens as the user types or presses ArrowDown or ArrowUp, and closes after a pick
 * or when focus leaves the input.
 *
 * - `popover` (or `popover="auto"`) gets the browser's own closing: Escape and a click outside
 *   close it, and Escape closes only the list, not a dialog it sits in. The input is passed as
 *   the popover's source, so clicking the input doesn't close it.
 * - `popover="manual"` gets neither, so the datalist closes it on Escape itself and keeps that
 *   Escape from reaching anything around it.
 *
 * @slot default `use-option` elements, optionally grouped in `[role="group"]` elements.
 * @fires use-change - An option was picked. `detail.value` is its value and `detail.option` the
 * option. Cancel it to keep the option unselected, the form value and input text unchanged and the
 * list open.
 * @state expanded `use-datalist:state(expanded)`: The list is showing.
 * @attr name - The name the picked option's value is submitted under in a form.
 * @attr fill `"value" | "label" | "none" | "clear"`: What the input holds after a pick. `value`,
 * the default, shows the option's value, or its text when it has no `value`; `label` shows its
 * text; `none` keeps the typed text; `clear` empties it.
 * @attr popover - The native attribute. Makes the list a popup anchored to the input instead of
 * always showing it in the page flow.
 * @attr anchortarget - Id of the element to anchor to instead of the input.
 * @attr anchoralign `"<block> <inline>"`, each `"start" | "end"`: Aligns the list relative to its
 * anchor. Defaults to `"end start"`, below the anchor with inline-start edges aligned.
 */
@customElement("use-datalist")
export class UseDatalist extends AnchoredPopoverElement(LitElement, "--usewc-datalist") {
  static formAssociated = true;

  @property({ reflect: true })
  name?: string;

  @property({ reflect: true })
  fill: "value" | "label" | "none" | "clear" = "value";

  /** The input this datalist is attached to. */
  input: HTMLInputElement | null = null;

  #id: string;
  #navigation: ActiveDescendantController | null = null;
  #mutationObserver: MutationObserver;
  #wantsOpen = false;
  #reopenAfterClick: UseOption | null | false = false;
  #settingInputText = false;

  constructor() {
    super();
    this.#id = createId();
    this.#mutationObserver = new MutationObserver(() => this.#handleOptionsChange());
  }

  /** Every `use-option` in the list, in order, including hidden and disabled ones. */
  get options(): UseOption[] {
    return Array.from(this.querySelectorAll<UseOption>("use-option")).filter(
      (option) => option.closest("use-datalist") === this,
    );
  }

  /** The option the user is on, or `null`. */
  get activeOption(): UseOption | null {
    return (this.#navigation?.activeOption as UseOption | null | undefined) ?? null;
  }

  set activeOption(option: UseOption | null) {
    if (this.#navigation) {
      this.#navigation.activeOption = option;
    }
  }

  /**
   * The picked option's value, or `null` when nothing has been picked. Setting it picks the option
   * with that value without firing `use-change`, or clears the pick when none matches.
   */
  get value(): string | null {
    return this.options.find((option) => option.selected)?.value ?? null;
  }

  set value(value: string | null) {
    const option = this.options.find((candidate) => candidate.value === value) ?? null;
    this.#select(option);

    const text = option ? this.#filledText(option) : null;

    if (text !== null && this.fill !== "clear") {
      this.#setInputText(text);
    }
  }

  /** The form the datalist belongs to, if any. */
  get form() {
    return this.internals.form;
  }

  /** Whether the list is showing. */
  get expanded() {
    return this.internals.states.has("expanded");
  }

  connectedCallback() {
    super.connectedCallback();

    if (!this.id) {
      this.id = this.#id;
    }

    if (!this.hasAttribute("role")) {
      this.setAttribute("role", "listbox");
    }

    if (!this.hasAttribute("tabindex")) {
      this.setAttribute("tabindex", "-1");
    }

    this.addEventListener("mousedown", this.#handleMouseDown);
    this.addEventListener("click", this.#handleClick);
    this.addEventListener("toggle", this.#handleToggle as EventListener);
    this.#mutationObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "disabled", "aria-disabled", "inert", "popover"],
    });
    this.#attachInput();
  }

  disconnectedCallback() {
    this.removeEventListener("mousedown", this.#handleMouseDown);
    this.removeEventListener("click", this.#handleClick);
    this.removeEventListener("toggle", this.#handleToggle as EventListener);
    this.#mutationObserver.disconnect();
    this.#detachInput();
    super.disconnectedCallback();
  }

  firstUpdated() {
    this.internals.setFormValue(this.value);

    if (!this.input) {
      this.#detachInput();
      this.#attachInput();
    }
  }

  /** Opens the list. It only shows while there's an option to show. */
  show() {
    this.#wantsOpen = true;
    this.#syncExpanded();
  }

  /** Closes the list and clears the active option. */
  hide() {
    this.#wantsOpen = false;
    this.#syncExpanded();
  }

  #resolveInput(): HTMLInputElement | null {
    const root = this.getRootNode() as Document | ShadowRoot;
    const listed = root.querySelector<HTMLInputElement>(`input[list="${CSS.escape(this.id)}"]`);

    if (listed) {
      return listed;
    }

    const previous = this.previousElementSibling;
    return previous instanceof HTMLInputElement ? previous : null;
  }

  protected defaultAnchorElement(): Element | null {
    return this.input;
  }

  #setDefaultAttribute(element: HTMLElement, name: string, value: string) {
    if (!element.hasAttribute(name)) {
      element.setAttribute(name, value);
    }
  }

  #attachInput() {
    const input = this.#resolveInput();
    this.input = input;

    if (!input) {
      return;
    }

    this.#setDefaultAttribute(input, "role", "combobox");
    this.#setDefaultAttribute(input, "aria-autocomplete", "list");
    this.#setDefaultAttribute(input, "autocomplete", "off");
    input.setAttribute("aria-controls", this.id);

    input.addEventListener("keydown", this.#handleInputKeyDown);
    input.addEventListener("input", this.#handleInput);
    input.addEventListener("focusout", this.#handleInputFocusOut);
    input.addEventListener("pointerdown", this.#handleInputPointerDown);
    input.addEventListener("click", this.#handleInputClick);

    this.#navigation = new ActiveDescendantController(null, {
      focusOwner: input,
      container: this,
      getOptions: () => this.options,
      homeAndEnd: false,
    });
    this.#navigation.connect();

    this.updateAnchor();
    this.#syncExpanded();
  }

  #detachInput() {
    this.#navigation?.disconnect();
    this.#navigation = null;

    if (!this.input) {
      return;
    }

    this.input.removeEventListener("keydown", this.#handleInputKeyDown);
    this.input.removeEventListener("input", this.#handleInput);
    this.input.removeEventListener("focusout", this.#handleInputFocusOut);
    this.input.removeEventListener("pointerdown", this.#handleInputPointerDown);
    this.input.removeEventListener("click", this.#handleInputClick);
    this.input.removeAttribute("aria-activedescendant");
    this.input = null;
  }

  #syncExpanded() {
    const hasOptions = (this.#navigation?.availableOptions.length ?? 0) > 0;
    const expanded = !this.#isPopover || (this.#wantsOpen && hasOptions);

    if (expanded) {
      this.internals.states.add("expanded");
    } else {
      this.internals.states.delete("expanded");

      if (this.#navigation) {
        this.#navigation.activeOption = null;
      }
    }

    this.input?.setAttribute("aria-expanded", String(expanded));

    if (!this.#isPopover || !this.isConnected) {
      return;
    }

    const open = this.matches(":popover-open");

    if (expanded && !open) {
      this.showPopover({ source: this.input ?? undefined });
    } else if (!expanded && open) {
      this.hidePopover();
    }
  }

  get #isPopover() {
    return this.hasAttribute("popover");
  }

  get #isManualPopover() {
    return this.getAttribute("popover") === "manual";
  }

  #handleOptionsChange() {
    this.#navigation?.sync();
    this.#syncExpanded();
  }

  #pick(option: UseOption) {
    const proceed = this.dispatchEvent(
      new CustomEvent("use-change", {
        detail: { value: option.value, option },
        bubbles: true,
        composed: true,
        cancelable: true,
      }),
    );

    if (!proceed) {
      return;
    }

    this.#select(option);

    const text = this.#filledText(option);

    if (text !== null) {
      this.#setInputText(text);
    }

    this.hide();
  }

  #select(option: UseOption | null) {
    this.options.forEach((candidate) => {
      candidate.selected = candidate === option;
    });
    this.internals.setFormValue(option?.value ?? null);
  }

  #filledText(option: UseOption): string | null {
    switch (this.fill) {
      case "label":
        return option.textContent?.trim() ?? "";
      case "value":
        return option.getAttribute("value") ?? option.textContent?.trim() ?? "";
      case "clear":
        return "";
      default:
        return null;
    }
  }

  #setInputText(text: string) {
    if (!this.input || this.input.value === text) {
      return;
    }

    this.input.value = text;
    this.#settingInputText = true;
    this.input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.#settingInputText = false;
  }

  formResetCallback() {
    this.#select(this.options.find((option) => option.hasAttribute("selected")) ?? null);
  }

  formStateRestoreCallback(state: string | null) {
    this.#select(this.options.find((option) => option.value === state) ?? null);
  }

  #handleInputKeyDown = (event: KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        if (!this.expanded) {
          this.show();

          if (event.altKey) {
            event.preventDefault();
          }
        }
        break;
      case "ArrowUp":
        if (event.altKey) {
          event.preventDefault();
          this.hide();
        } else if (!this.expanded) {
          this.show();
        }
        break;
      case "Enter":
        if (this.expanded && this.activeOption) {
          event.preventDefault();
          this.#pick(this.activeOption);
        }
        break;
      case "Escape":
        if (this.expanded && this.#isManualPopover) {
          event.preventDefault();
          event.stopPropagation();
          this.hide();
        }
        break;
    }
  };

  #handleInput = () => {
    if (this.#settingInputText) {
      return;
    }

    if ((this.fill === "label" || this.fill === "value") && this.value !== null) {
      this.#select(null);
    }

    this.show();
  };

  #handleInputFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;

    if (!next || !this.contains(next)) {
      this.hide();
    }
  };

  #handleInputPointerDown = () => {
    this.#reopenAfterClick = this.#isPopover && this.expanded ? this.activeOption : false;
  };

  #handleInputClick = () => {
    const activeOption = this.#reopenAfterClick;
    this.#reopenAfterClick = false;

    if (activeOption === false || this.matches(":popover-open")) {
      return;
    }

    this.show();
    this.activeOption = activeOption;
  };

  #handleMouseDown = (event: MouseEvent) => {
    event.preventDefault();
  };

  #handleClick = (event: MouseEvent) => {
    const target = event.target as Node;
    const option = this.#navigation?.availableOptions.find(
      (candidate) => candidate === target || candidate.contains(target),
    );

    if (option) {
      this.#pick(option as UseOption);
    }
  };

  #handleToggle = (event: ToggleEvent) => {
    if (event.newState === "closed" && this.#wantsOpen && !this.matches(":popover-open")) {
      this.hide();
    }
  };

  render() {
    return html`<slot></slot>`;
  }

  static styles = [
    super.styles,
    css`
      :host(:popover-open) {
        min-inline-size: anchor-size(inline);
      }

      :host(:is(:popover-open, :not([popover]))) {
        display: flex;
        flex-direction: column;
        align-items: stretch;
      }

      ::slotted([role="group"]) {
        display: contents;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "use-datalist": UseDatalist;
  }
}

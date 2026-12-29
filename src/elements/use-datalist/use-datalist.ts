import { css, html } from "lit";
import { customElement } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { AnchoredPopoverElement } from "../../utils/anchored-popover-element";
import { ActiveDescendantController } from "../../controllers/active-descendant-controller";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { ResultsAnnouncementController } from "../../controllers/results-announcement-controller";
import { defaultedProperty } from "../../utils/defaulted-property";
import type { UseOption } from "../use-option/use-option";
import strings from "./use-datalist.strings.json";

/**
 * A styleable `<datalist>`: a listbox of `use-option` elements attached to an `<input>`, which
 * keeps focus the whole time while its `ariaActiveDescendantElement` names the option the user is
 * on.
 * Together they make an editable combobox.
 *
 * Point the input's `list` attribute at the datalist's id, the same way an input names a native
 * `<datalist>`, or place the datalist directly after the input. Browsers only show their own
 * suggestions for a native `<datalist>`, so `list` pointing at a `use-datalist` shows nothing
 * extra. The input
 * gets `role="combobox"`, `aria-autocomplete="list"`, `aria-controls` (through
 * `ariaControlsElements`, so the datalist needs no id), `aria-expanded` and `autocomplete="off"`,
 * keeping any of those it already sets, and writing them again if a morph or re-render strips
 * them.
 *
 * The datalist is a `listbox` through `ElementInternals`, and gets `tabindex="-1"` unless the page
 * sets its own, so a list that scrolls doesn't become a tab stop of its own: Tab from the input
 * moves on to the next control.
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
 * When the options change after the user types, the number of options is announced to screen reader
 * users, such as "12 results" or "No results". Hidden and disabled options aren't counted. Set the
 * `results` and `noResults` strings to `""` to announce something else yourself.
 *
 * - Typing, ArrowDown and ArrowUp open a popover list; ArrowDown and ArrowUp then move through it,
 *   wrapping at the ends. Alt+ArrowDown opens it without moving, and Alt+ArrowUp closes it.
 * - Moving the pointer over an option makes it the active option, so the pointer and the
 *   keyboard never highlight two different options.
 * - Enter or a click picks the option: it fires `use-pick` on the option, and unless that's
 *   canceled, fills the input and closes the list.
 * - In a popover, Escape closes the list, and so does focus leaving the input.
 *
 * Like a native `<datalist>`, it holds no value of its own: the input owns the value, and the
 * datalist only offers choices for it. A pick fires `use-pick` on the picked option, bubbling, so
 * `event.target` is the option and `event.target.value` its value, such as a record's id. An
 * option's value is its `value` attribute, or its text when it has none. To submit an id the input
 * doesn't show, keep it yourself, for example in a hidden input set on `use-pick`.
 *
 * The datalist never marks an option selected either. Setting an option's `selected`, which sets
 * its `aria-selected`, is the page's to do, for a field that marks its current choice. The theme
 * hides the options' checkmarks, and the room for them, since a pick leaves nothing selected.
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
 * Whenever a pick changes the input's text, the datalist fires the input's own `input` event, an
 * `InputEvent` with `inputType` `"insertReplacementText"`, and then its `change` event, the same as
 * a native `<datalist>` pick, so a page that filters the options on `input` resets its filter to
 * match.
 *
 * ```html
 * <input aria-label="Search tasks" list="tasks" />
 * <input type="hidden" name="task_id" />
 * <use-datalist id="tasks" fill="none" aria-label="Tasks">
 *   <use-option value="42">JPC-7 Sand the walnut top</use-option>
 * </use-datalist>
 * <script>
 *   document.getElementById("tasks").addEventListener("use-pick", (event) => {
 *     document.querySelector("[name=task_id]").value = event.target.value;
 *   });
 * </script>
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
 * @fires use-pick - Fired on the picked `use-option` and bubbles, so `event.target.value` is its
 * value. Cancel it to leave the input's text unchanged and the list open.
 * @state expanded `use-datalist:state(expanded)`: The list is showing.
 * @attr fill `"value" | "label" | "none" | "clear"`: What the input holds after a pick. `value`,
 * the default, shows the option's value, or its text when it has no `value`; `label` shows its
 * text; `none` keeps the typed text; `clear` empties it.
 * @attr popover - The native attribute. Makes the list a popup anchored to the input instead of
 * always showing it in the page flow.
 * @attr anchortarget - Id of the element to anchor to instead of the input.
 * @attr anchoralign `"<block> <inline>"`, `"start" | "end"` for the block side and `"start" |
 * "center" | "end"` for the inline alignment: Aligns the list relative to its anchor. Defaults to
 * `"end start"`, below the anchor with inline-start edges aligned.
 */
@customElement("use-datalist")
export class UseDatalist extends AnchoredPopoverElement(
  LocalizedElement(UseLocaleElement, strings),
  "--usewc-datalist",
) {
  @defaultedProperty("value")
  declare fill: "value" | "label" | "none" | "clear";

  /** The input this datalist is attached to. */
  input: HTMLInputElement | null = null;

  #attributes = new LightDomAttributesController(this);
  #navigation: ActiveDescendantController | null = null;
  #resultsAnnouncement = new ResultsAnnouncementController(this, () => this.#resultsMessage());
  #mutationObserver: MutationObserver;
  #wantsOpen = false;
  #reopenAfterClick: UseOption | null | false = false;
  #settingInputText = false;

  constructor() {
    super();
    this.internals.role = "listbox";
    this.#mutationObserver = new MutationObserver((records) => this.#handleMutations(records));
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

  /** Whether the list is showing. */
  get expanded() {
    return this.internals.states.has("expanded");
  }

  connectedCallback() {
    super.connectedCallback();
    this.#setDefaultAttributes(this, { tabindex: "-1" });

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
    const listed = this.id
      ? root.querySelector<HTMLInputElement>(`input[list="${CSS.escape(this.id)}"]`)
      : null;

    if (listed) {
      return listed;
    }

    const previous = this.previousElementSibling;
    return previous instanceof HTMLInputElement ? previous : null;
  }

  protected defaultAnchorElement(): Element | null {
    return this.input;
  }

  #setDefaultAttributes(element: HTMLElement, defaults: Record<string, string>) {
    const missing = Object.entries(defaults).filter(
      ([name]) => this.#attributes.has(element, name) || !element.hasAttribute(name),
    );

    if (missing.length > 0) {
      this.#attributes.set(element, Object.fromEntries(missing));
    }
  }

  #attachInput() {
    const input = this.#resolveInput();
    this.input = input;

    if (!input) {
      return;
    }

    this.#setDefaultAttributes(input, {
      role: "combobox",
      "aria-autocomplete": "list",
      autocomplete: "off",
    });
    this.#attributes.setReferences(input, { ariaControlsElements: [this] });

    input.addEventListener("keydown", this.#handleInputKeyDown);
    input.addEventListener("input", this.#handleInputCapture, { capture: true });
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
    this.input.removeEventListener("input", this.#handleInputCapture, { capture: true });
    this.input.removeEventListener("input", this.#handleInput);
    this.input.removeEventListener("focusout", this.#handleInputFocusOut);
    this.input.removeEventListener("pointerdown", this.#handleInputPointerDown);
    this.input.removeEventListener("click", this.#handleInputClick);
    this.#attributes.release(this.input);
    this.input = null;
  }

  #syncExpanded() {
    const hasOptions = this.#availableCount > 0;
    const expanded = !this.#isPopover || (this.#wantsOpen && hasOptions);

    if (expanded) {
      this.internals.states.add("expanded");
    } else {
      this.internals.states.delete("expanded");

      if (this.#navigation) {
        this.#navigation.activeOption = null;
      }
    }

    if (this.input) {
      this.#attributes.set(this.input, { "aria-expanded": String(expanded) });
    }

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

  #handleMutations(records: MutationRecord[]) {
    this.#navigation?.sync();
    this.#syncExpanded();

    if (records.some((record) => record.target !== this || record.type === "childList")) {
      this.#resultsAnnouncement.resultsChanged();
    }
  }

  get #availableCount() {
    return this.#navigation?.availableOptions.length ?? 0;
  }

  #resultsMessage() {
    const count = this.#availableCount;
    return count === 0 ? this.string("noResults") : this.string("results", { count });
  }

  #pick(option: UseOption) {
    this.#resultsAnnouncement.stop();
    const proceed = option.dispatchEvent(
      new Event("use-pick", { bubbles: true, composed: true, cancelable: true }),
    );

    if (!proceed) {
      return;
    }

    const text = this.#filledText(option);

    if (text !== null) {
      this.#setInputText(text);
    }

    this.hide();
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
    this.input.dispatchEvent(
      new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: "insertReplacementText",
      }),
    );
    this.#settingInputText = false;
    this.input.dispatchEvent(new Event("change", { bubbles: true }));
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
          this.#resultsAnnouncement.stop();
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
          this.#resultsAnnouncement.stop();
          this.hide();
        }
        break;
    }
  };

  #handleInputCapture = () => {
    if (!this.#settingInputText) {
      this.#resultsAnnouncement.start();
    }
  };

  #handleInput = () => {
    if (this.#settingInputText) {
      return;
    }

    this.show();
  };

  #handleInputFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;

    if (!next || !this.contains(next)) {
      this.#resultsAnnouncement.stop();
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
      if (this.#availableCount > 0) {
        this.#resultsAnnouncement.stop();
      }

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

  interface HTMLElementEventMap {
    "use-pick": Event;
  }
}

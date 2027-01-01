import { css, html, nothing } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { EmptyMessageController } from "../../controllers/empty-message-controller";
import { ListboxController } from "../../controllers/listbox-controller";
import { PanelController } from "../../controllers/panel-controller";
import { ResultsAnnouncementController } from "../../controllers/results-announcement-controller";
import { LightDomAttributesController } from "../../controllers/light-dom-attributes-controller";
import { UsePickEvent, followOptionLink } from "../../utils/use-pick-event";
import { anchorPositioningStyles } from "../../utils/anchor-positioning-styles";
import type { UseOption } from "../use-option/use-option";
import "../use-caret/use-caret";
import "../use-selectedcontent/use-selectedcontent";
import strings from "./use-select-panel-input.strings.json";

const OWN_SLOTS = new Set(["trigger", "selectedcontent", "tabs", "empty", "clear"]);

const OWN_SELECTED_CONTENT_SELECTOR =
  ':scope > use-selectedcontent:not([for]):is(:not([slot]), [slot="selectedcontent"])';

function isOwnChild(node: Node) {
  return (
    node instanceof Element &&
    (OWN_SLOTS.has(node.slot) || node.matches(OWN_SELECTED_CONTENT_SELECTOR))
  );
}

function optionValue(option: UseOption) {
  return (
    option.getAttribute("value") ?? option.textContent?.replace(/[\t\n\f\r ]+/g, " ").trim() ?? ""
  );
}

function copyContent(source: Node): Node[] {
  return Array.from(source.childNodes, (node) => {
    const copy = node.cloneNode(true);

    if (copy instanceof Element) {
      copy.removeAttribute("id");
      copy.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    }

    return copy;
  });
}

function cloneNodes(nodes: Node[]) {
  return nodes.map((node) => node.cloneNode(true));
}

/**
 * A form field that opens a panel with a search box over a list of `use-option` elements, for
 * picking one record out of many, such as a person to bill. The page supplies the options, for
 * example from the server as the search changes. A pick shows a copy of the option in the field,
 * the way a customizable `<select>` shows the picked option in its `<selectedcontent>`.
 *
 * ```html
 * <label for="person">Bill to</label>
 * <use-select-panel-input id="person" name="person_id" placeholder="Choose a person">
 *   <use-option value="1">Ada Lovelace</use-option>
 *   <use-option value="2" selected>Grace Hopper</use-option>
 * </use-select-panel-input>
 * ```
 *
 * It's form-associated: it posts its value as `name` itself, with no hidden input, and a form
 * reset puts back the value and the selected content it was rendered with. Like a `<select>`, it
 * starts with the option marked `selected` (the last one, if several are), or every one with
 * `multiple`, and the browser restores the value on back and forward navigation. The `value` and
 * `values` properties read and set it from then on. A value with no option that isn't already
 * picked is left out, so setting only such a value empties it, as it would a `<select>`. Name it with a `<label for>` pointing at its `id`, which also names its trigger.
 *
 * **Trigger and selected content.** It renders its own trigger, a button with a caret that
 * `::part(trigger)` styles. Whatever fills the `selectedcontent` slot shows the value: a
 * `<use-selectedcontent>` directly inside goes there without a `slot`, and any other element can
 * take `slot="selectedcontent"`. A pick replaces that element's content with a copy of the option,
 * and with nothing picked, it holds the `placeholder`. The copy stays in light DOM, so the page's
 * styles for the option's markup still reach it. Without either, the copy goes in the trigger's
 * own `selectedcontent` part, in shadow DOM, and the select panel adds nothing to the page.
 *
 * The first `<button>` directly inside the select panel replaces the default trigger, the way a
 * customizable `<select>` takes its first `<button>`. A `<use-selectedcontent>` inside it shows the
 * value there; without one, nothing is copied, which suits an action button such as Add task or a
 * caret. The select panel opens the panel from a click on it, sets its `aria-haspopup` and
 * `aria-expanded`, returns focus to it when the panel closes, and disables it while the select
 * panel is disabled. Those attributes come back when a morph or re-render strips them, so plain
 * `<button type="button">` markup from the server is enough.
 *
 * A `<use-selectedcontent for="person">` shows the value of the select panel with that `id` from
 * anywhere in the same document or shadow root, alongside any inside it. A split button is a page
 * button showing the value beside a select panel whose trigger is a caret:
 *
 * ```html
 * <use-control-set>
 *   <button type="button" class="view-person">
 *     <use-selectedcontent for="person"></use-selectedcontent>
 *   </button>
 *   <use-select-panel-input id="person" name="person_id" placeholder="Choose a person" anchoralign="end end">
 *     <button type="button" aria-label="Choose a person"><use-caret></use-caret></button>
 *     <use-option value="1">Ada Lovelace</use-option>
 *   </use-select-panel-input>
 * </use-control-set>
 * ```
 *
 * **Clear button.** With `clearable`, a button after the trigger empties the value and moves focus
 * to the trigger, without opening the panel. It's hidden while nothing is picked and while the
 * select panel is disabled. An element with `slot="clear"`, such as an `<svg>`, replaces its icon;
 * the button names itself from the `clear` string and the label, so the icon needs no text. It
 * stays beside a `<button>` that replaces the default trigger too.
 *
 * ```html
 * <use-select-panel-input id="person" name="person_id" clearable>
 *   <use-option value="1" selected>Ada Lovelace</use-option>
 * </use-select-panel-input>
 * ```
 *
 * **Panel.** A popover anchored below the button that opened it. A click outside or Escape closes
 * it, and focus returns to that button. While it's open, focus is trapped in it, and Tab goes
 * round the search box and anything tabbable in the `tabs` slot, such as a segmented control that
 * filters the options. Changing a tab leaves focus where it is.
 *
 * **Search and options.** Focus stays in the search box while `aria-activedescendant` names the
 * option the user is on. ArrowDown and ArrowUp move through the options, wrapping at the ends, and
 * Enter or a click picks one. The first option is active whenever the panel opens or the options
 * change. Escape empties the search box when it holds text, and closes the panel when it's empty.
 * Typing on the closed trigger opens the panel with what was typed in the search box, the way a
 * `<select>` jumps to an option as you type.
 *
 * `searchplaceholder` sets the search box's placeholder and accessible name, "Search" by default,
 * and `searchInput` is the search box itself.
 *
 * Typing fires `search` on every change, with no debounce; read the text from `query`, then
 * replace, add, remove or hide options. Input and change events from the search box itself don't
 * leave the select panel, but those from controls in the `tabs` slot bubble through it as usual,
 * so check `event.target` when listening for them on the select panel.
 *
 * ```js
 * picker.addEventListener("search", async () => {
 *   const response = await fetch(`/people/search?q=${encodeURIComponent(picker.query)}`);
 *   const results = document.createElement("template");
 *   results.innerHTML = await response.text();
 *   picker.querySelectorAll("use-option").forEach((option) => option.remove());
 *   picker.append(results.content);
 * });
 * ```
 *
 * **Result count.** When the options change after the user types or uses a control in the `tabs`
 * slot, the number of options is announced to screen reader users, such as "12 results" or "No
 * results". Hidden and disabled options aren't counted. Set the `results` string to `""` to
 * announce something else yourself.
 *
 * **Empty message.** Elements with `slot="empty"` show below the search box while no option is
 * visible, such as a sentence with a link to add a record. A disabled option counts as visible. The
 * message describes the search box, so it's read when the panel opens with nothing in it, and its
 * text is announced after a search in place of "No results", unless `results` is `""`. Tab reaches
 * its links and buttons, and focus moves to the search box if options come back while it's on one.
 *
 * ```html
 * <use-select-panel-input>
 *   <p slot="empty">No tasks match. <a href="/tasks/new">Add a task</a></p>
 * </use-select-panel-input>
 * ```
 *
 * **Multiple.** With `multiple`, each pick adds the option or, when it's already picked, removes
 * it. The panel stays open, with the search text selected for the next search. It posts `name`
 * once per value and shows a copy of each picked option, each wrapped in a `<span>`. Removing
 * `multiple` keeps only the last picked option in list order, as a `<select>` does.
 *
 * **Commands.** A button anywhere on the page can drive the select panel with an invoker command:
 * `<button commandfor="person" command="--clear">Clear</button>`. `--toggle`, `--show` and
 * `--hide` open and close the panel, anchored below that button, and `--clear` calls `clear()`,
 * which empties the value and puts the placeholder back.
 *
 * @slot - `use-option` elements, optionally grouped in `[role="group"]` elements.
 * @slot selectedcontent - The element that shows the value: a copy of the picked option, or the
 * placeholder.
 * @slot tabs - Controls above the options, such as filters, reachable by Tab.
 * @slot empty - A message shown while no option is visible.
 * @slot clear - Replaces the clear button's icon.
 * @csspart trigger - The default trigger.
 * @csspart clear - The button that empties the value, with `clearable`.
 * @csspart clear-icon - The clear button's built-in icon.
 * @csspart selectedcontent - Where the default trigger shows the value when no element fills the
 * `selectedcontent` slot.
 * @csspart caret - The default trigger's built-in caret, `use-caret`'s `icon-default`.
 * @csspart panel - The popover holding the search box, the tabs and the options.
 * @csspart search - The search box.
 * @csspart listbox - The element around the options.
 * @csspart empty - The `empty` slot itself.
 * @cssstate open - The panel is showing.
 * @cssstate empty - No option is visible, whether or not there's a message in the `empty` slot.
 * @cssstate placeholder-shown - Nothing is picked, so the selected content holds the placeholder.
 * @cssstate clear-shown - The clear button is showing.
 * @cssstate disabled - The select panel is disabled, directly or by a disabled `fieldset`.
 * @fires use-pick - A `UsePickEvent` fired on the picked `use-option`, bubbling, with the modifier
 * keys held on the Enter key press or click that picked it. Cancel it to leave the value unchanged,
 * the panel open, and a link in the option unfollowed; uncanceled, a link in the option is followed
 * as in `use-search-panel`.
 * @fires input - Fired when a pick, `clear()` or the clear button changes the value.
 * @fires change - Fired after `input` when a pick, `clear()` or the clear button changes the value.
 * @fires search - Fired on every change to the search text; read it from `query`.
 * @attr anchoralign `"<block> <inline>"`, `"start" | "end"` for the block side and `"start" |
 * "center" | "end"` for the inline alignment: Aligns the panel relative to the trigger. Defaults to
 * `"end start"`, below the trigger with inline-start edges aligned.
 */
@customElement("use-select-panel-input")
export class UseSelectPanelInput extends LocalizedElement(UseLocaleElement, strings) {
  static formAssociated = true;

  static shadowRootOptions = {
    ...UseLocaleElement.shadowRootOptions,
    delegatesFocus: true,
  };

  @property()
  name?: string;

  /** What the field shows when nothing is picked. */
  @property()
  placeholder = "";

  /** The search box's placeholder and accessible name. Falls back to the `search` string. */
  @property({ attribute: "searchplaceholder" })
  searchPlaceholder = "";

  @property({ type: Boolean, reflect: true })
  multiple = false;

  @property({ type: Boolean, reflect: true })
  disabled = false;

  @property({ type: Boolean, reflect: true })
  required = false;

  /** Shows a button after the trigger that empties the value, while something is picked. */
  @property({ type: Boolean, reflect: true })
  clearable = false;

  @property({ type: String, reflect: true })
  anchoralign = "end start";

  @state()
  private open = false;

  @query('[part="panel"]', true)
  private panel!: HTMLDivElement;

  /** The search box's `<input>`, or `null` before the first render. */
  @query('[part="search"]', true)
  readonly searchInput!: HTMLInputElement | null;

  @query('[part="listbox"]', true)
  private listbox!: HTMLDivElement;

  @query('[part="trigger"]', true)
  private defaultTrigger!: HTMLButtonElement;

  @query('[part="selectedcontent"]', true)
  private selectedContentFallback!: HTMLElement;

  @query('[part="clear"]')
  private clearButton!: HTMLButtonElement | null;

  #internals: ElementInternals;
  #values: string[] = [];
  #copies = new Map<string, Node[]>();
  #defaultValues: string[] = [];
  #defaultCopies = new Map<string, Node[]>();
  #initialized = false;
  #disabledByForm = false;
  #restoredValues: string[] | null = null;
  #panelController: PanelController | null = null;
  #listboxController: ListboxController | null = null;
  #resultsAnnouncement = new ResultsAnnouncementController(this, () => this.#resultsMessage());
  #emptyMessage: EmptyMessageController;
  #mutationObserver: MutationObserver;
  #attributes = new LightDomAttributesController(this);
  #renderedSelectedContent = new WeakMap<HTMLElement, Node[]>();

  constructor() {
    super();
    this.#internals = this.attachInternals();
    this.#emptyMessage = new EmptyMessageController(this, {
      internals: this.#internals,
      getOptions: () => this.options,
      getSearch: () => this.searchInput,
    });
    this.#mutationObserver = new MutationObserver((records) => this.#handleMutations(records));
  }

  /** The picked value, or the first one with `multiple`, or `""` with nothing picked. */
  get value(): string {
    return this.#values[0] ?? "";
  }

  set value(value: string) {
    this.values = value ? [value] : [];
  }

  /** Every picked value, in the order they were picked. */
  get values(): string[] {
    return [...this.#values];
  }

  set values(values: string[]) {
    this.#setValues(this.#acceptedValues(values));
  }

  /** The text in the search box. */
  get query(): string {
    return this.searchInput?.value ?? "";
  }

  set query(text: string) {
    if (this.searchInput) {
      this.searchInput.value = text;
    }
  }

  /** Every `use-option` in the list, in order, including hidden and disabled ones. */
  get options(): UseOption[] {
    return Array.from(this.children).flatMap((child) => {
      if (child.hasAttribute("slot") || isOwnChild(child)) {
        return [];
      }

      if (child.localName === "use-option") {
        return [child as UseOption];
      }

      return Array.from(child.querySelectorAll<UseOption>("use-option"));
    });
  }

  /** The option the user is on, or `null`. */
  get activeOption(): UseOption | null {
    return (this.#listboxController?.activeOption as UseOption | null | undefined) ?? null;
  }

  set activeOption(option: UseOption | null) {
    if (this.#listboxController) {
      this.#listboxController.activeOption = option;
    }
  }

  /** The button that opens the panel: the first `<button>` inside it, or the default trigger. */
  get trigger(): HTMLElement | null {
    return this.#panelController?.trigger ?? this.defaultTrigger ?? null;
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

  /** Focuses the trigger, including a `<button>` that replaced the default one. */
  focus(options?: FocusOptions) {
    const customTrigger = this.#panelController?.customTrigger;

    if (customTrigger) {
      customTrigger.focus(options);
      return;
    }

    super.focus(options);
  }

  /** Opens the panel. */
  show() {
    this.#panelController?.show();
  }

  /** Closes the panel. */
  hide() {
    this.#panelController?.hide();
  }

  /** Empties the value and puts the placeholder back, firing `input` and `change` if it changed. */
  clear() {
    if (this.#values.length === 0) {
      return;
    }

    this.#setValues([]);
    this.#dispatchValueEvents();
  }

  get #isDisabled() {
    return this.disabled || this.#disabledByForm;
  }

  get #selectedContent(): HTMLElement | null {
    const customTrigger = this.#panelController?.customTrigger;

    if (customTrigger) {
      return customTrigger.querySelector<HTMLElement>("use-selectedcontent:not([for])");
    }

    return (
      this.querySelector<HTMLElement>(':scope > [slot="selectedcontent"]') ??
      this.querySelector<HTMLElement>(OWN_SELECTED_CONTENT_SELECTOR) ??
      this.selectedContentFallback ??
      null
    );
  }

  get #linkedSelectedContents(): HTMLElement[] {
    if (!this.id) {
      return [];
    }

    const root = this.getRootNode() as Document | ShadowRoot;
    return Array.from(
      root.querySelectorAll<HTMLElement>(`use-selectedcontent[for="${CSS.escape(this.id)}"]`),
    );
  }

  get #selectedContents(): HTMLElement[] {
    const selectedContent = this.#selectedContent;
    const linked = this.#linkedSelectedContents;
    return selectedContent ? [selectedContent, ...linked] : linked;
  }

  connectedCallback() {
    super.connectedCallback();
    this.addEventListener("command", this.#handleCommand as EventListener);
    this.addEventListener("use-selectedcontent-connect", this.#handleSelectedContentConnect);
    this.#mutationObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "disabled", "aria-disabled", "inert", "value"],
    });
  }

  disconnectedCallback() {
    this.removeEventListener("command", this.#handleCommand as EventListener);
    this.removeEventListener("use-selectedcontent-connect", this.#handleSelectedContentConnect);
    this.#mutationObserver.disconnect();
    super.disconnectedCallback();
  }

  firstUpdated() {
    this.#listboxController = new ListboxController(this, {
      listbox: this.listbox,
      focusOwner: this.searchInput!,
      getOptions: () => this.options,
      onPick: (option, click) => this.#pick(option as UseOption, click),
    });
    this.#panelController = new PanelController(this, {
      internals: this.#internals,
      anchorPrefix: "--usewc-select-panel-input",
      panel: this.panel,
      search: this.searchInput!,
      listbox: this.listbox,
      defaultTrigger: this.defaultTrigger,
      isDisabled: () => this.#isDisabled,
      onSearch: () => this.#dispatchSearch(),
      onSearchEnter: (event) => this.#pickActiveOption(event),
      onBeforeOpen: () => this.#listboxController?.optionsChanged(),
      onOpenChange: (open) => this.#handleOpenChange(open),
    });
    this.#initialize();
    this.#syncValidity();
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has("multiple") && this.#initialized && !this.multiple && this.#values.length > 1) {
      const pickedOptions = this.options.filter((option) =>
        this.#values.includes(optionValue(option)),
      );
      const lastPicked = pickedOptions.at(-1);
      this.#setValues([lastPicked ? optionValue(lastPicked) : (this.#values.at(-1) as string)]);
    }

    if (changed.has("placeholder") && this.#initialized && this.#values.length === 0) {
      this.#renderSelectedContent();
    }

    if (changed.has("name") || changed.has("multiple")) {
      this.#syncFormValue();
    }

    if (changed.has("disabled")) {
      this.#syncDisabled();
    }

    if (changed.has("clearable")) {
      this.#syncClearState();
    }

    if (changed.has("required")) {
      this.#internals.ariaRequired = String(this.required);
      this.#syncValidity();
    }

    this.#syncLabels();
  }

  #initialize() {
    this.#syncSelectedContentSlot();

    const selectedOptions = this.options.filter((option) => option.hasAttribute("selected"));
    const selectedValues = selectedOptions.map(optionValue);
    const initialValues = this.multiple ? [...new Set(selectedValues)] : selectedValues.slice(-1);

    for (const value of initialValues) {
      const option = this.#findOption(value);

      if (option) {
        this.#copies.set(value, copyContent(option));
      }
    }

    this.#values = initialValues;
    const selectedContent = this.#selectedContent;
    const keepsRenderedContent =
      !this.multiple && initialValues.length > 0 && Boolean(selectedContent?.textContent?.trim());

    if (keepsRenderedContent && selectedContent) {
      this.#copies.set(initialValues[0], cloneNodes(Array.from(selectedContent.childNodes)));
    }

    this.#renderSelectedContent();
    this.#syncOptionSelection();
    this.#syncFormValue();
    this.#defaultValues = [...this.#values];
    this.#defaultCopies = new Map(
      Array.from(this.#copies, ([value, nodes]) => [value, cloneNodes(nodes)]),
    );
    this.#initialized = true;

    if (this.#restoredValues) {
      const restoredValues = this.#restoredValues;
      this.#restoredValues = null;
      this.#setValues(this.#acceptedValues(restoredValues));
    }
  }

  #acceptedValues(values: string[]) {
    const knownValues = values.filter(
      (value) => this.#copies.has(value) || this.#findOption(value) !== null,
    );
    return this.multiple ? [...new Set(knownValues)] : knownValues.slice(0, 1);
  }

  #findOption(value: string) {
    return this.options.find((option) => optionValue(option) === value) ?? null;
  }

  #setValues(values: string[]) {
    for (const value of values) {
      const option = this.#findOption(value);

      if (option && !this.#copies.has(value)) {
        this.#copies.set(value, copyContent(option));
      }
    }

    for (const value of this.#copies.keys()) {
      if (!values.includes(value)) {
        this.#copies.delete(value);
      }
    }

    this.#values = values;
    this.#renderSelectedContent();
    this.#syncOptionSelection();
    this.#syncFormValue();
  }

  #renderSelectedContent() {
    this.#syncPlaceholderState();

    for (const selectedContent of this.#selectedContents) {
      this.#renderSelectedContentInto(selectedContent);
    }
  }

  #renderSelectedContentInto(selectedContent: HTMLElement) {
    selectedContent.replaceChildren(...this.#selectedContentNodes());
    this.#renderedSelectedContent.set(selectedContent, Array.from(selectedContent.childNodes));
  }

  #selectedContentNodes(): Node[] {
    if (this.#values.length === 0) {
      return [document.createTextNode(this.placeholder)];
    }

    if (!this.multiple) {
      return cloneNodes(this.#copies.get(this.#values[0]) ?? []);
    }

    return this.#values.map((value) => {
      const wrapper = document.createElement("span");
      wrapper.append(...cloneNodes(this.#copies.get(value) ?? []));
      return wrapper;
    });
  }

  #renderChangedSelectedContent() {
    for (const selectedContent of this.#selectedContents) {
      const rendered = this.#renderedSelectedContent.get(selectedContent) ?? [];
      const current = Array.from(selectedContent.childNodes);
      const unchanged =
        rendered.length === current.length &&
        rendered.every((node, index) => node === current[index]);

      if (!unchanged) {
        this.#renderSelectedContentInto(selectedContent);
      }
    }
  }

  #syncSelectedContentSlot() {
    const selectedContent = this.#panelController?.customTrigger
      ? null
      : this.querySelector<HTMLElement>(OWN_SELECTED_CONTENT_SELECTOR);

    this.#attributes.releaseExcept(selectedContent ? [selectedContent] : []);

    if (selectedContent) {
      this.#attributes.set(selectedContent, { slot: "selectedcontent" });
    }
  }

  #syncPlaceholderState() {
    this.#setState("placeholder-shown", this.#values.length === 0);
    this.#syncClearState();
  }

  #syncClearState() {
    this.#setState("clear-shown", this.clearable && !this.#isDisabled && this.#values.length > 0);
  }

  #syncOptionSelection() {
    for (const option of this.options) {
      const selected = this.#values.includes(optionValue(option));

      if (option.selected !== selected) {
        option.selected = selected;
      }
    }
  }

  #syncFormValue() {
    const state = JSON.stringify(this.#values);

    if (this.multiple) {
      if (!this.name) {
        this.#internals.setFormValue(null, state);
      } else {
        const formData = new FormData();
        this.#values.forEach((value) => formData.append(this.name as string, value));
        this.#internals.setFormValue(formData, state);
      }
    } else {
      this.#internals.setFormValue(this.value, state);
    }

    this.#syncValidity();
  }

  #syncValidity() {
    if (this.required && this.#values.length === 0) {
      this.#internals.setValidity(
        { valueMissing: true },
        this.string("valueMissing"),
        this.trigger ?? undefined,
      );
    } else {
      this.#internals.setValidity({});
    }
  }

  #syncDisabled() {
    const disabled = this.#isDisabled;
    this.#internals.ariaDisabled = String(disabled);
    this.#setState("disabled", disabled);
    this.#syncClearState();
    this.#panelController?.syncDisabled();
  }

  #syncLabels() {
    const labels = Array.from(this.#internals.labels ?? []) as HTMLElement[];

    if (this.panel) {
      this.panel.ariaLabelledByElements = labels.length > 0 ? labels : null;
    }

    if (this.listbox) {
      this.listbox.ariaLabelledByElements = labels.length > 0 ? labels : null;
    }

    if (this.defaultTrigger) {
      const selectedContent = this.#selectedContent;
      const names = selectedContent ? [...labels, selectedContent] : labels;
      this.defaultTrigger.ariaLabelledByElements = labels.length > 0 ? names : null;
    }

    if (this.clearButton) {
      this.clearButton.ariaLabelledByElements =
        labels.length > 0 ? [this.clearButton, ...labels] : null;
    }
  }

  #setState(name: string, enabled: boolean) {
    if (enabled) {
      this.#internals.states.add(name);
    } else {
      this.#internals.states.delete(name);
    }
  }

  #dispatchValueEvents() {
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    this.dispatchEvent(new Event("change", { bubbles: true }));
  }

  #resultsMessage() {
    const count = this.#listboxController?.availableOptions.length ?? 0;
    const results = this.string("results", { count });
    return (results && this.#emptyMessage.shown && this.#emptyMessage.text) || results;
  }

  #handleFilter = {
    handleEvent: () => this.#resultsAnnouncement.start(),
    capture: true,
  };

  #dispatchSearch() {
    this.#resultsAnnouncement.start();
    this.dispatchEvent(new Event("search", { bubbles: true, composed: true }));
  }

  #pickActiveOption(event: KeyboardEvent) {
    if (this.activeOption) {
      this.#pick(this.activeOption, event);
    }
  }

  #pick(option: UseOption, trigger: KeyboardEvent | MouseEvent) {
    this.#resultsAnnouncement.stop();
    const pick = new UsePickEvent(trigger);

    if (!option.dispatchEvent(pick)) {
      trigger.preventDefault();
      return;
    }

    const value = optionValue(option);

    if (this.multiple) {
      const nextValues = this.#values.includes(value)
        ? this.#values.filter((picked) => picked !== value)
        : [...this.#values, value];
      this.#setValues(nextValues);
      this.#dispatchValueEvents();
      this.activeOption = option;

      if (this.shadowRoot?.activeElement === this.searchInput) {
        this.searchInput?.select();
      }

      followOptionLink(option, pick, trigger);
      return;
    }

    if (this.value !== value) {
      this.#setValues([value]);
      this.#dispatchValueEvents();
    }

    this.hide();
    followOptionLink(option, pick, trigger);
  }

  #handleOpenChange(open: boolean) {
    this.open = open;

    if (!open) {
      this.#resultsAnnouncement.stop();
      this.activeOption = null;
    }
  }

  #isOptionMutation(record: MutationRecord) {
    if (record.target === this) {
      const nodes = [...record.addedNodes, ...record.removedNodes];
      return nodes.some((node) => !isOwnChild(node));
    }

    let element: Element | null =
      record.target instanceof Element ? record.target : record.target.parentElement;

    while (element && element.parentElement !== this) {
      element = element.parentElement;
    }

    return Boolean(element && !isOwnChild(element));
  }

  #handleMutations(records: MutationRecord[]) {
    if (!this.#initialized) {
      return;
    }

    if (records.some((record) => record.target === this && record.type === "childList")) {
      this.#triggersChanged();
    }

    this.#renderChangedSelectedContent();

    if (!records.some((record) => this.#isOptionMutation(record))) {
      return;
    }

    this.requestUpdate();
    this.#syncOptionSelection();
    this.#listboxController?.optionsChanged();
    this.#resultsAnnouncement.resultsChanged();
  }

  #triggersChanged() {
    this.#panelController?.triggersChanged();
    this.#syncSelectedContentSlot();
    this.#syncValidity();
  }

  #handleCommand = (event: Event & { command?: string }) => {
    if (event.command === "--clear") {
      this.clear();
    }
  };

  #handleClearClick = () => {
    this.trigger?.focus();
    this.clear();
  };

  #handleSelectedContentConnect = () => {
    if (this.#initialized) {
      this.#renderSelectedContent();
    }
  };

  #handleDefaultSlotChange = () => {
    if (!this.#initialized) {
      return;
    }

    this.requestUpdate();
    this.#syncOptionSelection();
    this.#listboxController?.optionsChanged();
  };

  #handleEmptySlotChange = () => {
    this.requestUpdate();
  };

  #handleTriggerSlotChange = () => {
    if (this.#initialized) {
      this.#triggersChanged();
    }
  };

  formDisabledCallback(disabled: boolean) {
    this.#disabledByForm = disabled;
    this.#syncDisabled();
    this.requestUpdate();
  }

  formStateRestoreCallback(state: string | File | FormData | null) {
    const values = this.#parseFormState(state);

    if (!this.#initialized) {
      this.#restoredValues = values;
      return;
    }

    this.#setValues(this.#acceptedValues(values));
  }

  #parseFormState(state: string | File | FormData | null): string[] {
    if (typeof state !== "string" || state === "") {
      return [];
    }

    if (state.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(state);

        if (Array.isArray(parsed)) {
          return parsed.map(String);
        }
      } catch {
        return [state];
      }
    }

    return [state];
  }

  formResetCallback() {
    this.#values = [...this.#defaultValues];
    this.#copies = new Map(
      Array.from(this.#defaultCopies, ([value, nodes]) => [value, cloneNodes(nodes)]),
    );
    this.#renderSelectedContent();
    this.#syncOptionSelection();
    this.#syncFormValue();
  }

  render() {
    const searchPlaceholder = this.searchPlaceholder || this.string("search");
    const showEmptyMessage = this.#emptyMessage.shown;

    return html`
      <slot name="trigger" @slotchange=${this.#handleTriggerSlotChange}>
        <button
          type="button"
          part="trigger"
          aria-haspopup="dialog"
          aria-controls="panel"
          aria-expanded=${String(this.open)}
          ?disabled=${this.#isDisabled}
        >
          <slot name="selectedcontent"><span part="selectedcontent"></span></slot>
          <use-caret variant="select" exportparts="icon-default: caret"></use-caret>
        </button>
      </slot>
      ${
        this.clearable
          ? html`<button
              type="button"
              part="clear"
              aria-label=${this.string("clear")}
              @click=${this.#handleClearClick}
            >
              <slot name="clear"><span part="clear-icon" aria-hidden="true">×</span></slot>
            </button>`
          : nothing
      }
      <div id="panel" part="panel" role="dialog" popover="auto">
        <input
          part="search"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="listbox"
          autocomplete="off"
          spellcheck="false"
          aria-label=${searchPlaceholder}
          aria-describedby=${showEmptyMessage ? "empty" : nothing}
          placeholder=${searchPlaceholder}
        />
        <slot
          name="tabs"
          @click=${this.#handleFilter}
          @input=${this.#handleFilter}
          @change=${this.#handleFilter}
        ></slot>
        <div
          id="listbox"
          part="listbox"
          role="listbox"
          aria-multiselectable=${String(this.multiple)}
        >
          <slot @slotchange=${this.#handleDefaultSlotChange}></slot>
        </div>
        <slot
          id="empty"
          part="empty"
          name="empty"
          ?hidden=${!showEmptyMessage}
          @slotchange=${this.#handleEmptySlotChange}
          @click=${this.#handleFilter}
        ></slot>
      </div>
    `;
  }

  static styles = [
    anchorPositioningStyles("", ' [part="panel"]:popover-open'),
    css`
      :host {
        display: inline-flex;
        vertical-align: middle;
      }

      :host([hidden]) {
        display: none;
      }

      [part="trigger"] {
        display: flex;
        align-items: center;
        gap: 0.5em;
        box-sizing: border-box;
        flex: 1 1 auto;
        min-inline-size: 0;
        text-align: start;
        font: inherit;
      }

      [part="clear"] {
        display: none;
        flex: none;
        align-items: center;
        justify-content: center;
        box-sizing: border-box;
        font: inherit;
      }

      :host(:state(clear-shown)) [part="clear"] {
        display: flex;
      }

      ::slotted([slot="selectedcontent"]),
      [part="selectedcontent"] {
        flex: 1 1 auto;
        min-inline-size: 0;
      }

      [part="panel"] {
        margin: 0;
        box-sizing: border-box;
      }

      [part="panel"]:popover-open {
        display: flex;
        flex-direction: column;
        gap: 0.25em;
        min-inline-size: anchor-size(inline);
      }

      [part="listbox"] {
        display: flex;
        flex-direction: column;
        overflow: auto;
      }

      [part="empty"]:not([hidden]) {
        display: block;
      }

      ::slotted([role="group"]) {
        display: contents;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "use-select-panel-input": UseSelectPanelInput;
  }
}

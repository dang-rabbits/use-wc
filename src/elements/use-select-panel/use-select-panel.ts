import { css, html } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { tabbable } from "tabbable";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { ActiveDescendantController } from "../../utils/active-descendant-controller";
import { AnchorController } from "../../utils/anchor-controller";
import { anchorPositioningStyles } from "../../utils/anchor-positioning-styles";
import type { UseOption } from "../use-option/use-option";
import "../use-caret/use-caret";
import "../use-selectedcontent/use-selectedcontent";
import strings from "./use-select-panel.strings.json";

const OWN_SLOTS = new Set(["trigger", "selectedcontent", "tabs"]);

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
 * <use-select-panel id="person" name="person_id" placeholder="Choose a person">
 *   <use-option value="1">Ada Lovelace</use-option>
 *   <use-option value="2" selected>Grace Hopper</use-option>
 * </use-select-panel>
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
 * `<use-selectedcontent>` assigns itself to it, and any other element can take
 * `slot="selectedcontent"`. A pick replaces that element's content with a copy of the option, and
 * with nothing picked, it holds the `placeholder`. Without either, the select panel adds a
 * `<use-selectedcontent>` itself. The copy stays in light DOM, so the page's styles for the
 * option's markup still reach it.
 *
 * The first `<button>` directly inside the select panel replaces the default trigger, the way a
 * customizable `<select>` takes its first `<button>`. A `<use-selectedcontent>` inside it shows the
 * value there; without one, nothing is copied, which suits an action button such as Add task or a
 * caret. The select panel opens the panel from a click on it, sets its `aria-haspopup` and
 * `aria-expanded`, returns focus to it when the panel closes, and disables it while the select
 * panel is disabled.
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
 *   <use-select-panel id="person" name="person_id" placeholder="Choose a person" anchoralign="end end">
 *     <button type="button" aria-label="Choose a person"><use-caret></use-caret></button>
 *     <use-option value="1">Ada Lovelace</use-option>
 *   </use-select-panel>
 * </use-control-set>
 * ```
 *
 * **Panel.** A popover anchored below the button that opened it. A click outside or Escape closes
 * it, and focus returns to that button. While it's open, Tab goes round the search box and
 * anything tabbable in the `tabs` slot, such as a segmented control that filters the options.
 * Changing a tab leaves focus where it is.
 *
 * **Search and options.** Focus stays in the search box while `aria-activedescendant` names the
 * option the user is on. ArrowDown and ArrowUp move through the options, wrapping at the ends, and
 * Enter or a click picks one. The first option is active whenever the panel opens or the options
 * change. Escape empties the search box when it holds text, and closes the panel when it's empty.
 * Typing on the closed trigger opens the panel with what was typed in the search box, the way a
 * `<select>` jumps to an option as you type.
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
 * @csspart trigger - The default trigger.
 * @csspart caret - The default trigger's built-in caret, `use-caret`'s `icon-default`.
 * @csspart panel - The popover holding the search box, the tabs and the options.
 * @csspart search - The search box.
 * @csspart listbox - The element around the options.
 * @cssstate open - The panel is showing.
 * @cssstate placeholder-shown - Nothing is picked, so the selected content holds the placeholder.
 * @cssstate disabled - The select panel is disabled, directly or by a disabled `fieldset`.
 * @fires use-pick - Fired on the picked `use-option` and bubbles. Cancel it to leave the value
 * unchanged and the panel open.
 * @fires input - Fired when a pick or `clear()` changes the value.
 * @fires change - Fired after `input` when a pick or `clear()` changes the value.
 * @fires search - Fired on every change to the search text; read it from `query`.
 * @attr anchoralign `"<block> <inline>"`, each `"start" | "end"`: Aligns the panel relative to the
 * trigger. Defaults to `"end start"`, below the trigger with inline-start edges aligned.
 */
@customElement("use-select-panel")
export class UseSelectPanel extends LocalizedElement(UseLocaleElement, strings) {
  static formAssociated = true;

  static shadowRootOptions = {
    ...UseLocaleElement.shadowRootOptions,
    delegatesFocus: true,
  };

  @property()
  name?: string;

  @property()
  placeholder = "";

  @property({ type: Boolean, reflect: true })
  multiple = false;

  @property({ type: Boolean, reflect: true })
  disabled = false;

  @property({ type: Boolean, reflect: true })
  required = false;

  @property({ type: String, reflect: true })
  anchoralign = "end start";

  @state()
  private open = false;

  @query('[part="panel"]', true)
  private panel!: HTMLDivElement;

  @query('[part="search"]', true)
  private search!: HTMLInputElement;

  @query('[part="listbox"]', true)
  private listbox!: HTMLDivElement;

  @query('[part="trigger"]', true)
  private defaultTrigger!: HTMLButtonElement;

  #internals: ElementInternals;
  #values: string[] = [];
  #copies = new Map<string, Node[]>();
  #defaultValues: string[] = [];
  #defaultCopies = new Map<string, Node[]>();
  #initialized = false;
  #disabledByForm = false;
  #customTrigger: HTMLElement | null = null;
  #source: HTMLElement | null = null;
  #pressedWhileOpen: EventTarget[] = [];
  #restoredValues: string[] | null = null;
  #disabledCustomTrigger = false;
  #typedWhileClosed = false;
  #navigation: ActiveDescendantController | null = null;
  #anchor: AnchorController | null = null;
  #mutationObserver: MutationObserver;

  constructor() {
    super();
    this.#internals = this.attachInternals();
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
    return this.search?.value ?? "";
  }

  set query(text: string) {
    if (this.search) {
      this.search.value = text;
    }
  }

  /** Every `use-option` in the list, in order, including hidden and disabled ones. */
  get options(): UseOption[] {
    return Array.from(this.children).flatMap((child) => {
      if (child.hasAttribute("slot")) {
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
    return (this.#navigation?.activeOption as UseOption | null | undefined) ?? null;
  }

  set activeOption(option: UseOption | null) {
    if (this.#navigation) {
      this.#navigation.activeOption = option;
    }
  }

  /** The button that opens the panel: the first `<button>` inside it, or the default trigger. */
  get trigger(): HTMLElement | null {
    return this.#customTrigger ?? this.defaultTrigger ?? null;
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
    if (this.#customTrigger) {
      this.#customTrigger.focus(options);
      return;
    }

    super.focus(options);
  }

  /** Opens the panel. */
  show() {
    this.#show(this.trigger);
  }

  /** Closes the panel. */
  hide() {
    if (!this.panel?.matches(":popover-open")) {
      return;
    }

    const focusInPanel = this.#focusInPanel();
    this.panel.hidePopover();

    if (focusInPanel) {
      this.#returnFocus();
    }
  }

  /** Empties the value and puts the placeholder back, firing `input` and `change` if it changed. */
  clear() {
    if (this.#values.length === 0) {
      return;
    }

    this.#setValues([]);
    this.#dispatchValueEvents();
  }

  #show(source: HTMLElement | null) {
    if (this.#isDisabled || !this.panel || this.panel.matches(":popover-open")) {
      return;
    }

    this.#source = source;

    if (this.#anchor) {
      this.#anchor.anchorElement = source === this.defaultTrigger ? this.defaultTrigger : null;
    }

    this.panel.showPopover({ source: source ?? undefined });
  }

  #toggleFrom(source: HTMLElement | null) {
    const pressedWhileOpen = this.#pressedWhileOpen;
    this.#pressedWhileOpen = [];

    if (this.panel.matches(":popover-open")) {
      this.hide();
    } else if (!source || !pressedWhileOpen.includes(source)) {
      this.#show(source);
    }
  }

  #returnFocus() {
    (this.#source ?? this.trigger)?.focus();
  }

  get #isDisabled() {
    return this.disabled || this.#disabledByForm;
  }

  get #selectedContent(): HTMLElement | null {
    if (this.#customTrigger) {
      return this.#customTrigger.querySelector<HTMLElement>("use-selectedcontent:not([for])");
    }

    return this.querySelector<HTMLElement>(':scope > [slot="selectedcontent"]');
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
    this.addEventListener("click", this.#handleHostClick);
    this.addEventListener("use-selectedcontent-connect", this.#handleSelectedContentConnect);
    this.#attachCustomTrigger();
    document.addEventListener("pointerdown", this.#handleDocumentPointerDown, true);
    this.#mutationObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "disabled", "aria-disabled", "inert", "value"],
    });
  }

  disconnectedCallback() {
    this.removeEventListener("command", this.#handleCommand as EventListener);
    this.removeEventListener("click", this.#handleHostClick);
    this.removeEventListener("use-selectedcontent-connect", this.#handleSelectedContentConnect);
    document.removeEventListener("pointerdown", this.#handleDocumentPointerDown, true);
    this.#mutationObserver.disconnect();
    this.#detachCustomTrigger();
    super.disconnectedCallback();
  }

  firstUpdated() {
    this.#navigation = new ActiveDescendantController(this, {
      focusOwner: this.search,
      container: this.listbox,
      getOptions: () => this.options,
      homeAndEnd: false,
    });
    this.#navigation.connect();
    this.#anchor = new AnchorController(this, this.#internals, "--usewc-select-panel", this.panel);
    this.#attachCustomTrigger();
    this.#initialize();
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

    if (changed.has("required")) {
      this.#internals.ariaRequired = String(this.required);
      this.#syncValidity();
    }

    this.#syncLabels();
  }

  #initialize() {
    if (!this.#customTrigger && !this.#selectedContent) {
      this.append(document.createElement("use-selectedcontent"));
    }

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
    if (this.#values.length === 0) {
      selectedContent.replaceChildren(this.placeholder);
      return;
    }

    if (!this.multiple) {
      selectedContent.replaceChildren(...cloneNodes(this.#copies.get(this.#values[0]) ?? []));
      return;
    }

    selectedContent.replaceChildren(
      ...this.#values.map((value) => {
        const wrapper = document.createElement("span");
        wrapper.append(...cloneNodes(this.#copies.get(value) ?? []));
        return wrapper;
      }),
    );
  }

  #syncPlaceholderState() {
    this.#setState("placeholder-shown", this.#values.length === 0);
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

    this.#syncCustomTriggerDisabled();

    if (disabled) {
      this.hide();
    }
  }

  #syncCustomTriggerDisabled() {
    const trigger = this.#customTrigger;

    if (!trigger) {
      return;
    }

    if (this.#isDisabled && !trigger.hasAttribute("disabled")) {
      trigger.setAttribute("disabled", "");
      this.#disabledCustomTrigger = true;
    } else if (!this.#isDisabled && this.#disabledCustomTrigger) {
      trigger.removeAttribute("disabled");
      this.#disabledCustomTrigger = false;
    }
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

  #pick(option: UseOption) {
    const proceed = option.dispatchEvent(
      new Event("use-pick", { bubbles: true, composed: true, cancelable: true }),
    );

    if (!proceed) {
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
      this.search.select();
      return;
    }

    if (this.value !== value) {
      this.#setValues([value]);
      this.#dispatchValueEvents();
    }

    this.hide();
  }

  #activateFirstOption() {
    this.activeOption = (this.#navigation?.availableOptions.at(0) as UseOption | undefined) ?? null;
  }

  #attachCustomTrigger() {
    const trigger = this.querySelector<HTMLElement>(
      ':scope > :is(button:not([slot]), button[slot="trigger"])',
    );

    if (trigger === this.#customTrigger) {
      return;
    }

    this.#detachCustomTrigger();
    this.#customTrigger = trigger;

    if (trigger) {
      trigger.slot = "trigger";
      trigger.setAttribute("aria-haspopup", "dialog");
      trigger.setAttribute("aria-expanded", String(this.open));
      trigger.addEventListener("click", this.#handleTriggerClick);
      trigger.addEventListener("keydown", this.#handleTriggerKeyDown);
      this.#syncCustomTriggerDisabled();
    }

    this.#syncValidity();
  }

  #detachCustomTrigger() {
    if (!this.#customTrigger) {
      return;
    }

    this.#customTrigger.removeEventListener("click", this.#handleTriggerClick);
    this.#customTrigger.removeEventListener("keydown", this.#handleTriggerKeyDown);
    this.#customTrigger.removeAttribute("aria-expanded");
    this.#customTrigger.removeAttribute("slot");

    if (this.#disabledCustomTrigger) {
      this.#customTrigger.removeAttribute("disabled");
      this.#disabledCustomTrigger = false;
    }

    this.#customTrigger = null;
  }

  #isOptionMutation(record: MutationRecord) {
    if (record.target === this) {
      const nodes = [...record.addedNodes, ...record.removedNodes];
      return nodes.some((node) => !(node instanceof Element && OWN_SLOTS.has(node.slot)));
    }

    let element: Element | null =
      record.target instanceof Element ? record.target : record.target.parentElement;

    while (element && element.parentElement !== this) {
      element = element.parentElement;
    }

    return Boolean(element && !OWN_SLOTS.has(element.slot));
  }

  #handleMutations(records: MutationRecord[]) {
    if (!this.#initialized) {
      return;
    }

    if (records.some((record) => record.target === this && record.type === "childList")) {
      this.#attachCustomTrigger();
    }

    if (!records.some((record) => this.#isOptionMutation(record))) {
      return;
    }

    this.#syncOptionSelection();
    this.#activateFirstOption();
  }

  #handleCommand = (event: Event & { command?: string; source?: Element | null }) => {
    const source = event.source instanceof HTMLElement ? event.source : this.trigger;

    switch (event.command) {
      case "--toggle":
        this.#toggleFrom(source);
        break;
      case "--show":
        this.#show(source);
        break;
      case "--hide":
        this.hide();
        break;
      case "--clear":
        this.clear();
        break;
    }
  };

  #handleSelectedContentConnect = () => {
    if (this.#initialized) {
      this.#renderSelectedContent();
    }
  };

  #handleHostClick = (event: MouseEvent) => {
    if (event.composedPath()[0] === this) {
      this.trigger?.focus();
    }
  };

  #handleDocumentPointerDown = (event: PointerEvent) => {
    this.#pressedWhileOpen = this.panel?.matches(":popover-open") ? event.composedPath() : [];
  };

  #handleTriggerClick = (event: MouseEvent) => {
    event.preventDefault();
    this.#toggleFrom(this.trigger);
  };

  #handleTriggerKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      this.show();
      return;
    }

    const typesCharacter =
      event.key.length === 1 &&
      event.key !== " " &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey;

    if (typesCharacter && !this.#isDisabled) {
      event.preventDefault();
      this.#typeahead(event.key);
    }
  };

  #typeahead(character: string) {
    if (this.panel.matches(":popover-open")) {
      this.search.value += character;
    } else {
      this.search.value = character;
      this.#typedWhileClosed = true;
      this.show();
    }

    this.dispatchEvent(new Event("search", { bubbles: true, composed: true }));
  }

  #handleBeforeToggle = (event: ToggleEvent) => {
    if (event.newState === "open") {
      this.listbox.scrollTop = 0;
      this.#activateFirstOption();
    }
  };

  #handleToggle = (event: ToggleEvent) => {
    const open = event.newState === "open";
    this.open = open;
    this.#setState("open", open);
    this.#customTrigger?.setAttribute("aria-expanded", String(open));

    if (open) {
      this.search.focus();

      if (this.#typedWhileClosed) {
        this.#typedWhileClosed = false;
        this.search.setSelectionRange(this.search.value.length, this.search.value.length);
      } else {
        this.search.select();
      }

      return;
    }

    this.activeOption = null;
    const focusLeftPage = document.activeElement === document.body || !document.activeElement;

    if (focusLeftPage || this.#focusInPanel()) {
      this.#returnFocus();
    }
  };

  #focusInPanel() {
    const focusedInShadow = this.shadowRoot?.activeElement;

    if (focusedInShadow && this.panel.contains(focusedInShadow)) {
      return true;
    }

    const focused = document.activeElement;
    return Boolean(
      focused &&
      focused !== this &&
      this.contains(focused) &&
      !this.#customTrigger?.contains(focused),
    );
  }

  #handlePanelKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Tab") {
      return;
    }

    const tabElements = (
      this.renderRoot.querySelector<HTMLSlotElement>('slot[name="tabs"]')?.assignedElements() ?? []
    ).flatMap((element) => tabbable(element, { includeContainer: true }));
    const stops: Element[] = [this.search, ...tabElements];
    const current = event.composedPath()[0];
    const first = stops[0];
    const last = stops[stops.length - 1];

    if (event.shiftKey ? current === first : current === last) {
      event.preventDefault();
      ((event.shiftKey ? last : first) as HTMLElement).focus();
    }
  };

  #handleSearchInput = (event: Event) => {
    event.stopPropagation();
    this.dispatchEvent(new Event("search", { bubbles: true, composed: true }));
  };

  #handleSearchKeyDown = (event: KeyboardEvent) => {
    switch (event.key) {
      case "Enter":
        event.preventDefault();

        if (this.activeOption) {
          this.#pick(this.activeOption);
        }
        break;
      case "Escape":
        if (this.search.value) {
          event.preventDefault();
          event.stopPropagation();
          this.search.value = "";
          this.dispatchEvent(new Event("search", { bubbles: true, composed: true }));
        }
        break;
    }
  };

  #handleListboxMouseDown = (event: MouseEvent) => {
    event.preventDefault();
  };

  #handleListboxClick = (event: MouseEvent) => {
    const path = event.composedPath();
    const option = this.#navigation?.availableOptions.find((candidate) => path.includes(candidate));

    if (option) {
      this.#pick(option as UseOption);
    }
  };

  #handleDefaultSlotChange = () => {
    if (!this.#initialized) {
      return;
    }

    this.#syncOptionSelection();
    this.#activateFirstOption();
  };

  #handleTriggerSlotChange = () => {
    if (this.#initialized) {
      this.#attachCustomTrigger();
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
    return html`
      <slot name="trigger" @slotchange=${this.#handleTriggerSlotChange}>
        <button
          type="button"
          part="trigger"
          aria-haspopup="dialog"
          aria-controls="panel"
          aria-expanded=${String(this.open)}
          ?disabled=${this.#isDisabled}
          @click=${this.#handleTriggerClick}
          @keydown=${this.#handleTriggerKeyDown}
        >
          <slot name="selectedcontent"></slot>
          <use-caret variant="select" exportparts="icon-default: caret"></use-caret>
        </button>
      </slot>
      <div
        id="panel"
        part="panel"
        role="dialog"
        popover="auto"
        @beforetoggle=${this.#handleBeforeToggle}
        @toggle=${this.#handleToggle}
        @keydown=${this.#handlePanelKeyDown}
      >
        <input
          part="search"
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls="listbox"
          autocomplete="off"
          spellcheck="false"
          aria-label=${this.string("search")}
          placeholder=${this.string("search")}
          @input=${this.#handleSearchInput}
          @keydown=${this.#handleSearchKeyDown}
        />
        <slot name="tabs"></slot>
        <div
          id="listbox"
          part="listbox"
          role="listbox"
          aria-multiselectable=${String(this.multiple)}
          @mousedown=${this.#handleListboxMouseDown}
          @click=${this.#handleListboxClick}
        >
          <slot @slotchange=${this.#handleDefaultSlotChange}></slot>
        </div>
      </div>
    `;
  }

  static styles = [
    anchorPositioningStyles("", ' [part="panel"]:popover-open'),
    css`
      :host {
        display: inline-block;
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
        inline-size: 100%;
        text-align: start;
        font: inherit;
      }

      ::slotted([slot="selectedcontent"]) {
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

      ::slotted([role="group"]) {
        display: contents;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "use-select-panel": UseSelectPanel;
  }
}

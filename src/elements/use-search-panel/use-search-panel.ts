import { css, html, nothing } from "lit";
import type { PropertyValues } from "lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { LocalizedElement, UseLocaleElement } from "../use-locale-element/use-locale-element";
import { EmptyMessageController } from "../../controllers/empty-message-controller";
import { ListboxController } from "../../controllers/listbox-controller";
import { PanelController } from "../../controllers/panel-controller";
import { ResultsAnnouncementController } from "../../controllers/results-announcement-controller";
import { UsePickEvent, followOptionLink } from "../../utils/use-pick-event";
import { anchorPositioningStyles } from "../../utils/anchor-positioning-styles";
import type { UseOption } from "../use-option/use-option";
import "../use-caret/use-caret";
import strings from "./use-search-panel.strings.json";

const OWN_SLOTS = new Set(["trigger", "tabs", "empty"]);

/**
 * A button that opens a panel with a search box over a list of `use-option` elements, where
 * choosing an option runs an action instead of setting a value, such as starting a timer on the
 * chosen task or adding a line for it to a document. The page supplies the options, for example
 * from the server as the search changes, and acts on `use-pick`.
 *
 * ```html
 * <use-search-panel>
 *   <button type="button">Start timer…</button>
 *   <use-option value="42">JPC-7 Sand the walnut top</use-option>
 *   <use-option value="43">JPC-9 Sand drawer fronts</use-option>
 * </use-search-panel>
 * <script>
 *   document.querySelector("use-search-panel").addEventListener("use-pick", (event) => {
 *     startTimer(event.target.value);
 *   });
 * </script>
 * ```
 *
 * It's the sibling of `use-select-panel-input`, without the form field: it isn't form-associated,
 * has no `name` or `value`, never marks an option selected, and shows nothing of what was chosen.
 * A searchable list of actions can't be a `use-menu`, which may only hold menu items, so the
 * options are a listbox with no selection state.
 *
 * **Trigger.** The first `<button>` directly inside it replaces the default trigger, which shows
 * `label` and a caret that `::part(trigger)` and `::part(caret)` style. Either way the trigger gets
 * `aria-haspopup="dialog"` and `aria-expanded`, a click toggles the panel, ArrowDown or ArrowUp
 * opens it, and typing a character opens it with that character in the search box. `label` also
 * names the panel and the list; without it, the trigger's own text names them.
 *
 * **Panel.** A popover anchored below the button that opened it. A click outside or Escape closes
 * it, and focus returns to that button. While it's open, focus is trapped in it, and Tab goes
 * round the search box and anything tabbable in the `tabs` slot, such as a segmented control that
 * filters the options.
 *
 * **Search and options.** Focus stays in the search box while `aria-activedescendant` names the
 * option the user is on. ArrowDown and ArrowUp move through the options, wrapping at the ends, and
 * Enter or a click chooses one. The first option is active whenever the panel opens or the options
 * change. Escape empties the search box when it holds text, and closes the panel when it's empty.
 *
 * `searchplaceholder` sets the search box's placeholder and accessible name, "Search" by default,
 * and `searchInput` is the search box itself.
 *
 * Typing fires `search` on every change, with no debounce; read the text from `query`, then
 * replace, add, remove or hide options. Input and change events from the search box itself don't
 * leave the search panel, but those from controls in the `tabs` slot bubble through it as usual.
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
 * <use-search-panel>
 *   <p slot="empty">No tasks match. <a href="/tasks/new">Add a task</a></p>
 * </use-search-panel>
 * ```
 *
 * **Choosing.** Choosing an option fires `use-pick` on it, bubbling, so `event.target` is the
 * option and `event.target.value` its value, and then closes the panel. The event is a
 * `UsePickEvent`, with the `metaKey`, `ctrlKey`, `shiftKey` and `altKey` held on the Enter key
 * press or the click that chose the option. Cancel the event to keep the panel open for choosing
 * several in a row, with the search text selected for the next search.
 *
 * **Links.** An option holding an `<a href>` follows it when chosen and `use-pick` isn't
 * canceled: Enter clicks the link with the same modifier keys, so Cmd/Ctrl+Enter opens it in a new
 * tab where the browser allows it, and a click on the link is left to the browser. Canceling
 * `use-pick` stops the link either way. Give the link `tabindex="-1"`, since focus stays in the
 * search box.
 *
 * ```html
 * <use-option value="settings"><a href="/settings" tabindex="-1">Settings</a></use-option>
 * ```
 *
 * **Commands.** A button anywhere on the page can open it with an invoker command:
 * `<button commandfor="timer" command="--toggle">Start timer</button>`. `--toggle`, `--show` and
 * `--hide` open and close the panel, anchored below that button.
 *
 * @slot - `use-option` elements, optionally grouped in `[role="group"]` elements.
 * @slot trigger - A `<button>` that replaces the default trigger; the first `<button>` child takes
 * it without a `slot`.
 * @slot tabs - Controls above the options, such as filters, reachable by Tab.
 * @slot empty - A message shown while no option is visible.
 * @csspart trigger - The default trigger.
 * @csspart caret - The default trigger's built-in caret, `use-caret`'s `icon-default`.
 * @csspart panel - The popover holding the search box, the tabs and the options.
 * @csspart search - The search box.
 * @csspart listbox - The element around the options.
 * @csspart empty - The `empty` slot itself.
 * @cssstate open - The panel is showing.
 * @cssstate empty - No option is visible, whether or not there's a message in the `empty` slot.
 * @cssstate disabled - The search panel is disabled.
 * @fires use-pick - A `UsePickEvent` fired on the chosen `use-option`, bubbling, with the modifier
 * keys held. Cancel it to keep the panel open and leave a link in the option unfollowed.
 * @fires search - Fired on every change to the search text; read it from `query`.
 * @attr anchoralign `"<block> <inline>"`, `"start" | "end"` for the block side and `"start" |
 * "center" | "end"` for the inline alignment: Aligns the panel relative to the trigger. Defaults to
 * `"end start"`, below the trigger with inline-start edges aligned.
 */
@customElement("use-search-panel")
export class UseSearchPanel extends LocalizedElement(UseLocaleElement, strings) {
  static shadowRootOptions = {
    ...UseLocaleElement.shadowRootOptions,
    delegatesFocus: true,
  };

  /** The default trigger's text, and the accessible name of the panel and the list. */
  @property()
  label = "";

  /** The search box's placeholder and accessible name. Falls back to the `search` string. */
  @property({ attribute: "searchplaceholder" })
  searchPlaceholder = "";

  @property({ type: Boolean, reflect: true })
  disabled = false;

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

  #internals: ElementInternals;
  #initialized = false;
  #panelController: PanelController | null = null;
  #listboxController: ListboxController | null = null;
  #resultsAnnouncement = new ResultsAnnouncementController(this, () => this.#resultsMessage());
  #emptyMessage: EmptyMessageController;
  #mutationObserver: MutationObserver;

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
      if (child.hasAttribute("slot") || child.localName === "button") {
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

  connectedCallback() {
    super.connectedCallback();
    this.#mutationObserver.observe(this, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "disabled", "aria-disabled", "inert"],
    });
  }

  disconnectedCallback() {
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
      anchorPrefix: "--usewc-search-panel",
      panel: this.panel,
      search: this.searchInput!,
      listbox: this.listbox,
      defaultTrigger: this.defaultTrigger,
      isDisabled: () => this.disabled,
      onSearch: () => this.#dispatchSearch(),
      onSearchEnter: (event) => this.#pickActiveOption(event),
      onBeforeOpen: () => this.#listboxController?.optionsChanged(),
      onOpenChange: (open) => this.#handleOpenChange(open),
    });
    this.#initialized = true;
    this.#syncNames();
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has("disabled")) {
      this.#internals.ariaDisabled = String(this.disabled);
      this.#setState("disabled", this.disabled);
      this.#panelController?.syncDisabled();
    }

    if (changed.has("label")) {
      this.#syncNames();
    }
  }

  #syncNames() {
    if (!this.panel || !this.listbox) {
      return;
    }

    const customTrigger = this.#panelController?.customTrigger ?? null;

    for (const element of [this.panel, this.listbox]) {
      if (this.label) {
        element.ariaLabelledByElements = null;
        element.ariaLabel = this.label;
      } else {
        element.ariaLabel = null;
        element.ariaLabelledByElements = customTrigger ? [customTrigger] : null;
      }
    }
  }

  #setState(name: string, enabled: boolean) {
    if (enabled) {
      this.#internals.states.add(name);
    } else {
      this.#internals.states.delete(name);
    }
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

    if (option.dispatchEvent(pick)) {
      this.hide();
      followOptionLink(option, pick, trigger);
      return;
    }

    trigger.preventDefault();
    this.activeOption = option;
    this.searchInput?.select();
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
      return nodes.some(
        (node) =>
          !(node instanceof Element && (OWN_SLOTS.has(node.slot) || node.localName === "button")),
      );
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
      this.#triggersChanged();
    }

    if (records.some((record) => this.#isOptionMutation(record))) {
      this.requestUpdate();
      this.#listboxController?.optionsChanged();
      this.#resultsAnnouncement.resultsChanged();
    }
  }

  #triggersChanged() {
    this.#panelController?.triggersChanged();
    this.#syncNames();
  }

  #handleDefaultSlotChange = () => {
    if (this.#initialized) {
      this.requestUpdate();
      this.#listboxController?.optionsChanged();
    }
  };

  #handleEmptySlotChange = () => {
    this.requestUpdate();
  };

  #handleTriggerSlotChange = () => {
    if (this.#initialized) {
      this.#triggersChanged();
    }
  };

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
          ?disabled=${this.disabled}
        >
          <span>${this.label}</span>
          <use-caret variant="select" exportparts="icon-default: caret"></use-caret>
        </button>
      </slot>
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
        <div id="listbox" part="listbox" role="listbox">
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
    "use-search-panel": UseSearchPanel;
  }
}
